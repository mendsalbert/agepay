import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import {
  approvePayment,
  authorisePayment,
  callRegistryTool,
  checkBadge,
  confirmObservedPayment,
  createOwnedAgent,
  describeSigner,
  executeAuthorisedPayment,
  getRegistryNetworkStatus,
  getStore,
  listIndexedAgents,
  withWorkspace,
  readAccountBalance,
  readConsensus,
  readSession,
  registerParameterSchema,
  registryParameterSchema,
  revokePermission,
  revokeSession,
  runFinancialInstruction,
  verifyAccountMessage,
  verifyFinalizedContractUpdate,
  type AccountTransactionSignature,
  type AgentRecord,
} from "@agepay/core";

const RECEIPT_SECRET = process.env.AGEPAY_RECEIPT_SECRET ?? "dev-receipt-secret-change-me";

export function receiptSecret() {
  return RECEIPT_SECRET;
}

export function getOverview() {
  return withWorkspace(() => {
  const store = getStore();
  const signer = describeSigner();
  return {
    agents: [...store.agents.values()],
    permissions: [...store.permissions.values()],
    payments: [...store.payments.values()].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    ),
    receipts: [...store.receipts.values()].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    ),
    events: store.events,
    humans: [...store.humans.values()],
    signer: { configured: signer.configured, address: signer.address ?? null, error: signer.error ?? null },
  };
  });
}

export async function runHackathonDemo(amount = 3, idempotencyKey?: string) {
  return withWorkspace(async () => {
  const store = getStore();
  const payee = store.agents.get("agent_data");
  if (!payee) throw new Error("Data provider agent is missing");
  const result = runFinancialInstruction(
    store,
    {
      agentId: "agent_research",
      instruction: `Pay the data provider ${amount} CCD for the latest market intelligence report.`,
      idempotencyKey,
    },
    RECEIPT_SECRET,
  );
  const payment = result.payment;
  if (result.decision?.verdict === "APPROVED" && payment) {
    const executed = await executeAuthorisedPayment(store, payment.id, RECEIPT_SECRET);
    const settled = executed.payment ?? payment;
    return {
      ...result,
      ok: settled.policyVerdict === "APPROVED" || executed.ok,
      stage: settled.chainStatus === "finalized" ? "finalized" : result.stage,
      payment: settled,
      receipt: settled.receiptId ? store.receipts.get(settled.receiptId) : undefined,
      payee: publicAgent(payee),
    };
  }
  return {
    ...result,
    receipt: payment?.receiptId ? store.receipts.get(payment.receiptId) : undefined,
    payee: publicAgent(payee),
  };
  });
}

function publicAgent(agent: AgentRecord) {
  return {
    id: agent.id,
    name: agent.name,
    verifiedByConcordium: agent.verifiedByConcordium,
    verificationSource: agent.verificationSource,
  };
}

export function sessionFrom(req: Request) {
  return currentSession(readCookie(req.headers.get("cookie"), "agepay_session"));
}

function readCookie(header: string | null, name: string) {
  const parts = header?.split(";").map((part) => part.trim()) ?? [];
  const match = parts.find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

export function instructAgent(agentId: string, instruction: string, idempotencyKey?: string, sender?: string) {
  return withWorkspace(async () => {
  const store = getStore();
  const payer = store.agents.get(agentId);
  if (sender && payer) {
    if (payer.walletAddress && payer.walletAddress !== sender) {
      return {
        ok: false,
        stage: "rejected",
        replayed: false,
        trace: [],
        error: "The connected wallet does not match this agent's account.",
      };
    }
    if (!payer.walletAddress) await setAgentWallet(agentId, sender);
  }
  if (payer && !payer.walletAddress && !sender) {
    return {
      ok: false,
      stage: "rejected",
      replayed: false,
      trace: [],
      error: "Connect the Concordium wallet before running the agent. That account pays the data provider.",
    };
  }
  return runFinancialInstruction(getStore(), { agentId, instruction, idempotencyKey }, RECEIPT_SECRET);
  });
}

export function requestPayment(input: {
  agentId: string;
  recipient: string;
  amount: number;
  asset?: string;
  purpose: string;
  recipientAgentId?: string;
  idempotencyKey?: string;
}) {
  return withWorkspace(() => {
  const store = getStore();
  const match = [...store.agents.values()].find(
    (agent) => agent.id === input.recipientAgentId || agent.walletAddress === input.recipient || agent.id === input.recipient,
  );
  return authorisePayment(
    store,
    {
      agentId: input.agentId,
      recipientAgentId: match?.id ?? input.recipientAgentId ?? "external",
      recipientAddress: match?.walletAddress && input.recipient === match.id ? match.walletAddress : input.recipient,
      amount: input.amount,
      currency: input.asset ?? "CCD",
      category: /research|report|intelligence|data/i.test(input.purpose) ? "research-data" : "services",
      purpose: input.purpose,
      idempotencyKey: input.idempotencyKey,
      rail: "direct",
    },
    RECEIPT_SECRET,
  );
  });
}

export function setAgentWallet(agentId: string, address: string) {
  return withWorkspace(() => {
  const store = getStore();
  const agent = store.agents.get(agentId);
  if (!agent) return undefined;
  agent.walletAddress = address;
  agent.updatedAt = new Date().toISOString();
  store.agents.set(agent.id, agent);
  store.recordEvent({
    type: "agent.wallet_set",
    agentId: agent.id,
    ownerRef: agent.ownerHumanId,
    detail: { address },
  });
  store.persist();
  return agent;
  });
}

export function bindOwnerAccount(address: string) {
  return withWorkspace(() => {
  const store = getStore();
  const human = store.humans.get("human_demo_owner") ?? [...store.humans.values()][0];
  if (!human) return undefined;
  human.concordiumAccount = address;
  store.humans.set(human.id, human);
  store.recordEvent({
    type: "owner.account_connected",
    ownerRef: human.id,
    detail: { address, identityProof: false },
  });
  store.persist();
  return human;
  });
}

export async function verifyAgentBadge(agentId: string, tokenAddress: string) {
  return withWorkspace(async () => {
  const store = getStore();
  const agent = store.agents.get(agentId);
  if (!agent) return undefined;
  const result = await checkBadge(tokenAddress);
  const checks = result.checks as { status_active?: boolean } | undefined;
  const valid = result.badge_valid === true && checks?.status_active === true;
  agent.verifiedByConcordium = valid;
  agent.verificationSource = valid ? "concordium-badge" : "none";
  agent.registryRef = tokenAddress;
  agent.registryNetwork = typeof result.network === "string" ? result.network : undefined;
  agent.status = valid ? "verified" : agent.status === "verified" ? "registered" : agent.status;
  agent.updatedAt = new Date().toISOString();
  store.agents.set(agent.id, agent);
  store.recordEvent({
    type: valid ? "agent.badge_verified" : "agent.badge_rejected",
    agentId: agent.id,
    detail: { tokenAddress, badgeValid: valid, network: agent.registryNetwork ?? "" },
  });
  store.persist();
  return { agent, badgeValid: valid, network: agent.registryNetwork ?? null };
  });
}

export function createAgent(input: Parameters<typeof createOwnedAgent>[1]) {
  return withWorkspace(() => createOwnedAgent(getStore(), input));
}

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const CHALLENGE_MS = 5 * 60 * 1000;

function authSecret() {
  return process.env.AGEPAY_RECEIPT_SECRET ?? "dev-receipt-secret-change-me";
}

function seal(payload: Record<string, string>) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = createHmac("sha256", authSecret()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

function unseal(token: string): Record<string, string> | undefined {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return undefined;
  const body = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  const expected = createHmac("sha256", authSecret()).update(body).digest("base64url");
  const actualBuffer = Buffer.from(mac);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) return undefined;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString()) as Record<string, string>;
    return parsed && typeof parsed === "object" ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function beginSignIn(address: string) {
  const expiresAt = new Date(Date.now() + CHALLENGE_MS).toISOString();
  const message = [
    "AgePay sign-in",
    `Account: ${address}`,
    `Nonce: ${randomBytes(16).toString("hex")}`,
    `Expires: ${expiresAt}`,
  ].join("\n");
  return {
    id: seal({ kind: "challenge", address, message, expiresAt }),
    address,
    message,
    expiresAt,
    used: false,
  };
}

export async function finishSignIn(challengeId: string, address: string, signature: AccountTransactionSignature) {
  const challenge = unseal(challengeId);
  if (!challenge || challenge.kind !== "challenge" || challenge.address !== address || !challenge.message || !challenge.expiresAt) {
    return { ok: false as const, error: "Sign-in challenge is missing, reused, or for a different account." };
  }
  if (new Date(challenge.expiresAt).getTime() <= Date.now()) {
    return { ok: false as const, error: "This sign-in challenge has expired." };
  }
  const valid = await verifyAccountMessage(address, challenge.message, signature);
  if (!valid) return { ok: false as const, error: "The wallet signature does not match this account." };
  try {
    await bindOwnerAccount(address);
  } catch {
    // The hosted app has no durable disk. The signed session cookie still proves the account.
  }
  const expiresAt = new Date(Date.now() + SESSION_MS).toISOString();
  return {
    ok: true as const,
    session: { token: seal({ kind: "session", address, expiresAt }), address, expiresAt },
  };
}

export function currentSession(token: string | undefined) {
  if (!token) return Promise.resolve(undefined);
  const sealed = unseal(token);
  if (sealed?.kind === "session" && sealed.address && sealed.expiresAt) {
    if (new Date(sealed.expiresAt).getTime() <= Date.now()) return Promise.resolve(undefined);
    return Promise.resolve({ token, address: sealed.address, expiresAt: sealed.expiresAt });
  }
  return withWorkspace(() => readSession(getStore(), token));
}

export function endSession(token: string | undefined) {
  return withWorkspace(() => {
    revokeSession(getStore(), token);
  });
}

export async function prepareAgentRegistration(agentId: string, origin: string, sender: string) {
  return withWorkspace(async () => {
  const store = getStore();
  const agent = store.agents.get(agentId);
  if (!agent) return undefined;
  const agentUri = `${origin.replace(/\/$/, "")}/api/agents/${agent.id}/card`;
  const card = await callRegistryTool("build_agent_card", {
    name: agent.name,
    description: agent.description,
    agent_uri: agentUri,
    owner_account: sender,
    agent_wallet: agent.walletAddress ?? null,
    network: "testnet",
    version: "1.0.0",
    skills: (agent.capabilities?.length ? agent.capabilities : ["payments"]).map((skill) => ({
      id: skill,
      name: skill,
      description: agent.purpose || agent.description,
    })),
    provider: { organization: "AgePay", url: origin },
  });
  const cardJson = card.agent_card_json;
  const metadataHash = card.metadata_hash_hex;
  if (typeof cardJson !== "string" || typeof metadataHash !== "string") {
    throw new Error("Concordium did not return an Agent Card and content hash.");
  }
  const actual = createHash("sha256").update(cardJson).digest("hex");
  if (actual !== metadataHash.toLowerCase()) {
    throw new Error("Refusing to host an Agent Card whose bytes do not match the registry hash.");
  }
  const built = await callRegistryTool("build_register", {
    sender,
    network: "testnet",
    agent_uri: agentUri,
    metadata_hash_hex: metadataHash,
  });
  const address = built.contract_address as { index?: number; subindex?: number } | undefined;
  const info = await callRegistryTool("contract_info", { network: "testnet" });
  const moduleRef = info.cis8004_module_ref;
  let schemaBase64: string | undefined;
  if (typeof moduleRef === "string") {
    schemaBase64 = await registerParameterSchema(moduleRef);
  }
  agent.cardJson = cardJson;
  agent.cardHash = metadataHash;
  agent.cardUri = agentUri;
  agent.registrationContractIndex = address?.index;
  agent.registrationReceiveName = typeof built.receive_name === "string" ? built.receive_name : undefined;
  agent.updatedAt = new Date().toISOString();
  store.agents.set(agent.id, agent);
  store.recordEvent({
    type: "agent.card_hosted",
    agentId: agent.id,
    ownerRef: agent.ownerHumanId,
    detail: { agentUri, cardHash: metadataHash, anchored: false },
  });
  store.persist();
  return {
    agentId: agent.id,
    agentUri,
    metadataHashHex: metadataHash,
    contractIndex: address?.index ?? 0,
    contractSubindex: address?.subindex ?? 0,
    receiveName: agent.registrationReceiveName ?? "",
    parameterJson: built.parameter_json,
    energy: Number(built.suggested_energy ?? 30000),
    schemaBase64: schemaBase64 ?? null,
    sender,
  };
  });
}

export async function confirmAgentRegistration(agentId: string, txHash: string, sender: string) {
  return withWorkspace(async () => {
  const store = getStore();
  const agent = store.agents.get(agentId);
  if (!agent) return undefined;
  if (!agent.cardHash || agent.registrationContractIndex == null || !agent.registrationReceiveName) {
    throw new Error("Prepare registration before submitting a transaction hash.");
  }
  agent.registrationTxHash = txHash;
  agent.updatedAt = new Date().toISOString();
  store.agents.set(agent.id, agent);
  store.persist();
  const check = await verifyFinalizedContractUpdate({
    txHash,
    sender,
    contractIndex: agent.registrationContractIndex,
    receiveName: agent.registrationReceiveName,
  });
  if (!check.ok) {
    store.recordEvent({
      type: "agent.registration_unconfirmed",
      agentId: agent.id,
      detail: { txHash, status: check.status, detail: check.detail },
    });
    store.persist();
    return { agent, check };
  }
  agent.registrationTxHash = txHash;
  agent.status = "registered";
  agent.updatedAt = new Date().toISOString();
  await linkRegistryToken(agent, sender);
  store.agents.set(agent.id, agent);
  store.recordEvent({
    type: "agent.registered",
    agentId: agent.id,
    detail: { txHash, registryRef: agent.registryRef ?? "", verified: false },
  });
  store.persist();
  return { agent, check };
  });
}

const REGISTRY_CONTRACT_INDEX = 12802;

async function linkRegistryToken(agent: AgentRecord, owner: string) {
  const indexed = await listIndexedAgents({ network: "testnet", owner, limit: 100 }).catch(() => []);
  const suffix = `/api/agents/${agent.id}/card`;
  const match = indexed
    .filter((item) => item.agentUri === agent.cardUri || item.agentUri?.endsWith(suffix))
    .sort((a, b) => b.tokenId - a.tokenId)[0];
  if (!match) return false;
  agent.registryTokenId = match.tokenId;
  if (agent.status === "pending") agent.status = "registered";
  const token = await callRegistryTool("token_address", {
    contract_index: agent.registrationContractIndex ?? REGISTRY_CONTRACT_INDEX,
    contract_subindex: 0,
    token_id: match.tokenId,
  }).catch(() => undefined);
  if (typeof token?.token_address === "string") agent.registryRef = token.token_address;
  return true;
}

function ownerAccount(agent: AgentRecord): string | undefined {
  const store = getStore();
  const owner = agent.ownerHumanId ? store.humans.get(agent.ownerHumanId) : undefined;
  return owner?.concordiumAccount ?? [...store.humans.values()].find((human) => human.concordiumAccount)?.concordiumAccount;
}

export async function syncAgentRegistry(agentId: string) {
  return withWorkspace(async () => {
  const store = getStore();
  const agent = store.agents.get(agentId);
  if (!agent) return undefined;
  const owner = ownerAccount(agent);
  if (!owner) return { agent, linked: false };
  const linked = await linkRegistryToken(agent, owner);
  if (linked) {
    agent.updatedAt = new Date().toISOString();
    store.agents.set(agent.id, agent);
    store.persist();
  }
  return { agent, linked };
  });
}

/**
 * Card URLs on-chain must be reachable by the registry. Prefer an explicit origin,
 * then a running ngrok tunnel, then the request origin.
 */
export async function publicOrigin(requestOrigin: string): Promise<string> {
  if (process.env.AGEPAY_PUBLIC_ORIGIN) return process.env.AGEPAY_PUBLIC_ORIGIN.replace(/\/$/, "");
  try {
    const response = await fetch("http://127.0.0.1:4040/api/tunnels", { signal: AbortSignal.timeout(800) });
    const json = (await response.json()) as { tunnels?: Array<{ public_url?: string }> };
    const url = json.tunnels?.map((tunnel) => tunnel.public_url).find((value) => value?.startsWith("https://"));
    if (url) return url.replace(/\/$/, "");
  } catch {
    /* no local tunnel */
  }
  return requestOrigin.replace(/\/$/, "");
}

export function isPublicOrigin(origin: string) {
  try {
    const host = new URL(origin).hostname;
    return !["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(host) && !host.endsWith(".local");
  } catch {
    return false;
  }
}

export async function prepareCardPublish(agentId: string, origin: string, sender: string) {
  return withWorkspace(async () => {
  const store = getStore();
  const agent = store.agents.get(agentId);
  if (!agent) return undefined;
  if (!isPublicOrigin(origin)) {
    throw new Error("No public URL is available. Start a tunnel (ngrok http 3010) or set AGEPAY_PUBLIC_ORIGIN.");
  }
  if (agent.registryTokenId == null) await linkRegistryToken(agent, sender);
  if (agent.registryTokenId == null) {
    throw new Error("The registry indexer has no token for this agent yet. Sign registration first, or wait for the indexer.");
  }
  const agentUri = `${origin}/api/agents/${agent.id}/card`;
  const card = await callRegistryTool("build_agent_card", {
    name: agent.name,
    description: agent.description,
    agent_uri: agentUri,
    owner_account: sender,
    agent_wallet: agent.walletAddress ?? sender,
    token_id: agent.registryTokenId,
    network: "testnet",
    version: "1.0.0",
    skills: (agent.capabilities?.length ? agent.capabilities : ["payments"]).map((skill) => ({
      id: skill,
      name: skill,
      description: agent.purpose || agent.description,
    })),
    provider: { organization: "AgePay", url: origin },
  });
  const cardJson = card.agent_card_json;
  const metadataHash = card.metadata_hash_hex;
  if (typeof cardJson !== "string" || typeof metadataHash !== "string") {
    throw new Error("Concordium did not return an Agent Card and content hash.");
  }
  if (createHash("sha256").update(cardJson).digest("hex") !== metadataHash.toLowerCase()) {
    throw new Error("Refusing to host an Agent Card whose bytes do not match the registry hash.");
  }
  const built = await callRegistryTool("build_set_agent_uri", {
    token_id: agent.registryTokenId,
    agent_uri: agentUri,
    metadata_hash_hex: metadataHash,
    sender,
    network: "testnet",
  });
  const info = await callRegistryTool("contract_info", { network: "testnet" });
  const receiveName = typeof built.receive_name === "string" ? built.receive_name : "CIS-8004.setAgentURI";
  const entrypoint = receiveName.split(".").at(-1) ?? "setAgentURI";
  const schemaBase64 =
    typeof info.cis8004_module_ref === "string"
      ? await registryParameterSchema(info.cis8004_module_ref, entrypoint)
      : undefined;
  if (!schemaBase64) throw new Error("The Agent Registry schema for setAgentURI could not be loaded.");
  agent.cardJson = cardJson;
  agent.cardHash = metadataHash;
  agent.cardUri = agentUri;
  agent.updatedAt = new Date().toISOString();
  store.agents.set(agent.id, agent);
  store.recordEvent({
    type: "agent.card_hosted",
    agentId: agent.id,
    ownerRef: agent.ownerHumanId,
    detail: { agentUri, cardHash: metadataHash, tokenId: agent.registryTokenId, anchored: false },
  });
  store.persist();
  const address = built.contract_address as { index?: number; subindex?: number } | undefined;
  return {
    agentId: agent.id,
    agentUri,
    tokenId: agent.registryTokenId,
    contractIndex: address?.index ?? REGISTRY_CONTRACT_INDEX,
    contractSubindex: address?.subindex ?? 0,
    receiveName,
    parameterJson: built.parameter_json,
    energy: Number(built.suggested_energy ?? 30000),
    schemaBase64,
  };
  });
}

export async function confirmCardPublish(agentId: string, txHash: string, sender: string) {
  return withWorkspace(async () => {
  const store = getStore();
  const agent = store.agents.get(agentId);
  if (!agent) return undefined;
  const check = await verifyFinalizedContractUpdate({
    txHash,
    sender,
    contractIndex: agent.registrationContractIndex ?? REGISTRY_CONTRACT_INDEX,
    receiveName: "CIS-8004.setAgentURI",
  });
  store.recordEvent({
    type: check.ok ? "agent.card_anchored" : "agent.card_unconfirmed",
    agentId: agent.id,
    detail: { txHash, status: check.status, detail: check.detail },
  });
  store.persist();
  if (!check.ok) return { agent, check, badge: undefined };
  if (!agent.registryRef) await linkRegistryToken(agent, sender);
  const badge = agent.registryRef ? await verifyAgentBadge(agent.id, agent.registryRef) : undefined;
  return { agent: store.agents.get(agent.id) ?? agent, check, badge };
  });
}

export function agentCardDocument(agent: AgentRecord, origin: string) {
  return {
    type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
    name: agent.name,
    description: agent.description,
    version: "0.1.0",
    x402Support: false,
    active: agent.status !== "suspended",
    services: [
      { name: "AgePay", endpoint: `${origin}/api/payments/request`, version: "0.1.0" },
      { name: "A2A", endpoint: `${origin}/api/agents/${agent.id}/card`, version: "0.1.0" },
    ],
    provider: { organization: "AgePay", url: origin },
    capabilities: {
      streaming: false,
      pushNotifications: false,
      skills: agent.capabilities ?? [],
    },
    concordium: {
      anchored: false,
      registryRef: agent.registryRef ?? null,
      registryNetwork: agent.registryNetwork ?? null,
      verifiedByConcordium: agent.verifiedByConcordium,
      wallet: agent.walletAddress ?? null,
      note: "This card is hosted by AgePay. It is a CIS-8004 registration only after the official registry transaction is signed and the card hash is anchored.",
    },
  };
}

export async function chainStatus() {
  return readConsensus();
}

export async function accountBalance(address: string) {
  return readAccountBalance(address);
}

export async function executePayment(paymentId: string) {
  return withWorkspace(() => executeAuthorisedPayment(getStore(), paymentId, RECEIPT_SECRET));
}

export async function confirmPayment(paymentId: string, txHash: string, signer?: string) {
  return withWorkspace(() => confirmObservedPayment(getStore(), paymentId, txHash, RECEIPT_SECRET, signer));
}

export function decidePayment(paymentId: string, accept: boolean) {
  return withWorkspace(() => approvePayment(getStore(), paymentId, RECEIPT_SECRET, accept));
}

export function revokeSpending(permissionId: string) {
  return withWorkspace(() => revokePermission(getStore(), permissionId));
}

export async function getConcordiumRegistryStatus() {
  const network = await getRegistryNetworkStatus("testnet");
  const agents = await listIndexedAgents({ network: "testnet", limit: 3 });
  return { network, sampleAgents: agents };
}

export async function checkConcordiumBadge(id: string) {
  return checkBadge(id, "testnet");
}

export async function lookupAgentMcp(agentId: string) {
  const mcpBase = process.env.AGEPAY_MCP_URL ?? "http://127.0.0.1:3847";
  try {
    const res = await fetch(`${mcpBase}/mcp/tools/lookup_agent`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agentId }),
      signal: AbortSignal.timeout(1500),
    });
    if (res.ok) {
      return { source: "mcp" as const, data: await res.json() };
    }
  } catch {
    /* fall through */
  }

  return withWorkspace(() => {
  const store = getStore();
  const agent = store.agents.get(agentId);
  if (!agent) return { source: "local" as const, error: "Agent not found" };
  return {
    source: "local" as const,
    data: {
      agent: {
        id: agent.id,
        name: agent.name,
        status: agent.status,
        verifiedByConcordium: agent.verifiedByConcordium,
        verificationSource: agent.verificationSource,
        registryRef: agent.registryRef ?? null,
        walletAddress: agent.walletAddress ?? null,
        note: "Local AgePay record. Concordium registration is reported only by /api/registry/status.",
      },
    },
  };
  });
}