import { getNodeClient } from "./chain";

export const DEFAULT_REGISTRY_MCP_URL = "https://agent-registry-mcp.concordium.com";
export const DEFAULT_REGISTRY_INDEXER_URL = "https://agent-registry-indexer.concordium.com";

export type RegistryNetwork = "testnet" | "mainnet" | "devnet";

export type RegistryNetworkSnapshot = {
  network: RegistryNetwork;
  agents: number;
  agentEvents: number;
  syncHeight: number;
  chainHeight: number;
  lagBlocks: number;
  lastSyncedAt: string;
  source: "concordium-indexer";
};

export type IndexedAgent = {
  network: string;
  tokenId: number;
  ownerAccount: string;
  agentUri?: string;
  metadataHashHex?: string;
  agentWallet?: string;
  status: string;
  registeredAt?: string;
};

type IndexerStatus = {
  networks?: Record<
    string,
    {
      sync_height?: number;
      chain_height?: number;
      lag_blocks?: number;
      last_synced_at?: string;
      agents?: number;
      agent_events?: number;
    }
  >;
};

type IndexerAgent = {
  network?: string;
  token_id?: number;
  owner_account?: string;
  agent_uri?: string;
  metadata_hash_hex?: string;
  agent_wallet?: string;
  status?: string;
  registered_at?: string;
};

function mcpBase() {
  return (process.env.CONCORDIUM_REGISTRY_MCP_URL ?? DEFAULT_REGISTRY_MCP_URL).replace(/\/$/, "");
}

function indexerBase() {
  return (process.env.CONCORDIUM_REGISTRY_INDEXER_URL ?? DEFAULT_REGISTRY_INDEXER_URL).replace(
    /\/$/,
    "",
  );
}

async function readJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Concordium registry ${response.status}: ${body.slice(0, 240)}`);
  }
  return (await response.json()) as T;
}

export async function getRegistryNetworkStatus(
  network: RegistryNetwork = "testnet",
): Promise<RegistryNetworkSnapshot> {
  const status = await readJson<IndexerStatus>(`${indexerBase()}/status`);
  const row = status.networks?.[network];
  if (!row) {
    throw new Error(`Indexer has no status for ${network}`);
  }
  return {
    network,
    agents: row.agents ?? 0,
    agentEvents: row.agent_events ?? 0,
    syncHeight: row.sync_height ?? 0,
    chainHeight: row.chain_height ?? 0,
    lagBlocks: row.lag_blocks ?? 0,
    lastSyncedAt: row.last_synced_at ?? "",
    source: "concordium-indexer",
  };
}

export async function listIndexedAgents(options: {
  network?: RegistryNetwork;
  limit?: number;
  owner?: string;
  q?: string;
}): Promise<IndexedAgent[]> {
  const params = new URLSearchParams();
  params.set("network", options.network ?? "testnet");
  params.set("limit", String(options.limit ?? 10));
  if (options.owner) params.set("owner", options.owner);
  if (options.q) params.set("q", options.q);
  const payload = await readJson<{ agents?: IndexerAgent[] }>(
    `${indexerBase()}/agents?${params.toString()}`,
  );
  return (payload.agents ?? []).map(mapAgent);
}

export async function checkBadge(id: string, network?: RegistryNetwork) {
  const params = network ? `?network=${encodeURIComponent(network)}` : "";
  return readJson<Record<string, unknown>>(
    `${mcpBase()}/v1/check-badge/${encodeURIComponent(id)}${params}`,
  );
}

export async function verifyAgentCard(badge: string, network?: RegistryNetwork) {
  const params = network ? `?network=${encodeURIComponent(network)}` : "";
  return readJson<Record<string, unknown>>(
    `${mcpBase()}/v1/verify-agent-card/${encodeURIComponent(badge)}${params}`,
  );
}

export type RegistryToolResult = Record<string, unknown>;

export async function callRegistryTool(
  name: string,
  args: Record<string, unknown>,
): Promise<RegistryToolResult> {
  const response = await fetch(`${mcpBase()}/mcp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const raw = await response.text();
  if (!response.ok) {
    throw new Error(`Concordium registry MCP ${response.status}: ${raw.slice(0, 240)}`);
  }
  const dataLine = raw
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trim())
    .at(-1);
  const parsed = JSON.parse(dataLine ?? raw) as {
    error?: { message?: string };
    result?: { isError?: boolean; content?: Array<{ text?: string }> };
  };
  if (parsed.error) throw new Error(parsed.error.message ?? "Registry MCP call failed.");
  const result = parsed.result;
  if (result?.isError) {
    const text = result.content?.[0]?.text ?? "Registry MCP tool failed.";
    throw new Error(text.slice(0, 400));
  }
  const text = result?.content?.[0]?.text;
  if (!text) throw new Error(`Registry tool ${name} returned no payload.`);
  return JSON.parse(text) as RegistryToolResult;
}

export type RegisterPayload = {
  network: string;
  contractIndex: number;
  contractSubindex: number;
  receiveName: string;
  parameterJson: Record<string, unknown>;
  parameterHex: string;
  energy: number;
  schemaBase64?: string;
  sender: string;
  agentUri: string;
  metadataHashHex: string;
};

const schemaCache = new Map<string, string>();

export async function registerParameterSchema(moduleRef: string): Promise<string | undefined> {
  return registryParameterSchema(moduleRef, "register");
}

export async function registryParameterSchema(moduleRef: string, entrypoint: string): Promise<string | undefined> {
  const cacheKey = `${moduleRef}:${entrypoint}`;
  const cached = schemaCache.get(cacheKey);
  if (cached) return cached;
  const {
    ContractName,
    EntrypointName,
    ModuleReference,
    getEmbeddedModuleSchema,
    getUpdateContractParameterSchema,
  } = await import("@concordium/web-sdk");
  const source = await getNodeClient().getModuleSource(ModuleReference.fromHexString(moduleRef));
  const embedded = await getEmbeddedModuleSchema(source);
  if (!embedded) return undefined;
  const version = embedded.type === "unversioned" ? embedded.version : undefined;
  const parameterSchema = getUpdateContractParameterSchema(
    embedded.buffer,
    ContractName.fromString("CIS-8004"),
    EntrypointName.fromString(entrypoint),
    version,
  );
  const encoded = Buffer.from(parameterSchema).toString("base64");
  schemaCache.set(cacheKey, encoded);
  return encoded;
}

function mapAgent(agent: IndexerAgent): IndexedAgent {
  return {
    network: agent.network ?? "testnet",
    tokenId: agent.token_id ?? 0,
    ownerAccount: agent.owner_account ?? "",
    agentUri: agent.agent_uri,
    metadataHashHex: agent.metadata_hash_hex,
    agentWallet: agent.agent_wallet,
    status: agent.status ?? "unknown",
    registeredAt: agent.registered_at,
  };
}
