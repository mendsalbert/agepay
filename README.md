# AgePay

**A financial operating system for autonomous AI agents, built on Concordium.**

AgePay lets an AI agent spend money without giving it unlimited control. The human owner proves they control a Concordium account. The agent is registered on the Concordium Agent Registry (CIS-8004) and carries a valid **Verified by Concordium** badge. Every payment the agent proposes goes through a deterministic spending policy. Only approved payments reach a wallet for signing. A payment counts as settled only after AgePay reads the finalised transaction back from a Concordium node and checks that the sender, recipient, amount, and memo match what was authorised. Every step leaves a signed audit record.

> The language model proposes. The policy engine decides. The chain confirms. The audit trail remembers.

| | |
| --- | --- |
| **Live app** | [agepay.vercel.app](https://agepay.vercel.app) |
| **Network** | Concordium testnet (genesis `4221332d34e1694168c2a0c0b3fd0f27`) |
| **Verified agent** | Agent Registry token **#1794**, address `JyP9TvctaeMrsjaNvMtDf`: [live badge check](https://agent-registry-mcp.concordium.com/v1/check-badge/JyP9TvctaeMrsjaNvMtDf?network=testnet) returns `badge_valid: true` |
| **Registration transaction** | [`58019412…8fd3f45` on CCDExplorer](https://ccdexplorer.io/testnet/transaction/5801941225910622baf36ed0a443da85ac2f9ad686ac603f5ccf8451b8fd3f45) |
| **Owner account** | [`4PaYSPERpTeYjQ1yQ6fZCakVoxv8YTKhp7cSVo2mtEGgcG3fR2`](https://ccdexplorer.io/testnet/account/4PaYSPERpTeYjQ1yQ6fZCakVoxv8YTKhp7cSVo2mtEGgcG3fR2) |
| **Agent Registry contract** | [CIS-8004 instance `12802,0`](https://ccdexplorer.io/testnet/instance/12802/0) |
| **Hackathon** | Encode Club × Concordium, *Trusted Agents Hackathon*, December 2026 |

---

## Contents

1. [The problem](#the-problem)
2. [What AgePay does](#what-agepay-does)
3. [Proof on Concordium testnet](#proof-on-concordium-testnet)
4. [Concordium components used](#concordium-components-used)
5. [Architecture](#architecture)
6. [How a payment works](#how-a-payment-works)
7. [How an agent gets its Verified by Concordium badge](#how-an-agent-gets-its-verified-by-concordium-badge)
8. [Wallet sign-in: proof of account control](#wallet-sign-in-proof-of-account-control)
9. [The spending policy engine](#the-spending-policy-engine)
10. [Settlement: why a wallet hash is not success](#settlement-why-a-wallet-hash-is-not-success)
11. [Audit trail and accountability](#audit-trail-and-accountability)
12. [Security model](#security-model)
13. [The product: screens](#the-product-screens)
14. [Demo walkthrough](#demo-walkthrough)
15. [Run it locally](#run-it-locally)
16. [Configuration](#configuration)
17. [HTTP API](#http-api)
18. [Repository layout](#repository-layout)
19. [Tests and CI](#tests-and-ci)
20. [Path to mainnet](#path-to-mainnet)
21. [What is not built yet](#what-is-not-built-yet)
22. [Hackathon submission checklist](#hackathon-submission-checklist)

---

## The problem

AI agents are starting to buy things: API calls, datasets, compute, work from other agents. Today that usually means one of two bad options:

- **Give the agent a funded key.** It can then spend everything, on anything, for any reason, including a reason a prompt injection invented.
- **Approve every payment by hand.** The agent is no longer autonomous.

A counterparty receiving a payment from an agent has the opposite problem. It cannot tell whether a real, accountable person stands behind that agent, or whether the agent is allowed to make the payment at all. Afterwards, nobody can reconstruct who authorised what. That record is exactly what regulators, including the EU AI Act's record-keeping article (Article 12), increasingly expect.

## What AgePay does

AgePay sits between an agent and its money and answers three questions for every payment.

| Question | How AgePay answers it | Concordium piece |
| --- | --- | --- |
| **Who is behind this agent?** | The owner signs a challenge with their Concordium wallet, and the agent is registered on the CIS-8004 Agent Registry with a valid Verified by Concordium badge. | Browser wallet `signMessage`, CIS-8004 Agent Registry, Agent Registry MCP server |
| **Is this payment allowed?** | A deterministic policy engine checks per-transaction, daily, weekly, and monthly limits, allowed recipients, categories, expiry, revocation, and a human-approval threshold. The model can never set "allowed". | Runs before any Concordium transaction exists |
| **Did it really happen?** | AgePay reads the transaction back from a Concordium node and settles the payment only when the finalised sender, recipient, microCCD amount, and memo `agepay:<paymentId>` all match. | Concordium gRPC node, `TransferWithMemo` |

Every decision, including rejections, produces an audit event and a signed receipt that ties the agent, its human owner, the policy snapshot, and the on-chain evidence together.

## Proof on Concordium testnet

These transactions were sent by AgePay's owner wallet through the product's own registration and publish flows. Each one was re-checked against `grpc.testnet.concordium.com:20000` on 8 December 2026 and is **finalised**.

| What | Transaction | Entrypoint |
| --- | --- | --- |
| Register the Research Assistant agent (token #1794) | [`5801941225910622baf36ed0a443da85ac2f9ad686ac603f5ccf8451b8fd3f45`](https://ccdexplorer.io/testnet/transaction/5801941225910622baf36ed0a443da85ac2f9ad686ac603f5ccf8451b8fd3f45) | `CIS-8004.register` |
| Register the Data Intelligence Agent (token #1809) | [`8b4b65098200e943896c51b0b3e831043194dc52c7482cee0672cb7412787d3c`](https://ccdexplorer.io/testnet/transaction/8b4b65098200e943896c51b0b3e831043194dc52c7482cee0672cb7412787d3c) | `CIS-8004.register` |
| Register an agent from the in-app flow | [`1a4d9775aeeda431be8c36c8ab2fc560d19b3110fe6aa55847e75d7854ee78f2`](https://ccdexplorer.io/testnet/transaction/1a4d9775aeeda431be8c36c8ab2fc560d19b3110fe6aa55847e75d7854ee78f2) | `CIS-8004.register` |
| Anchor a hosted Agent Card (URI + SHA-256) | [`dc110b0b36dd40bc38a0ed0e12bc6e95bdf04e902655bb0dec56541969b5bb0d`](https://ccdexplorer.io/testnet/transaction/dc110b0b36dd40bc38a0ed0e12bc6e95bdf04e902655bb0dec56541969b5bb0d) | `CIS-8004.setAgentURI` |
| Anchor a hosted Agent Card | [`7c7b72820a9d06b35eb2a2e0b7ba926df03f0f457528d67c211d2c5079be782a`](https://ccdexplorer.io/testnet/transaction/7c7b72820a9d06b35eb2a2e0b7ba926df03f0f457528d67c211d2c5079be782a) | `CIS-8004.setAgentURI` |
| Anchor a hosted Agent Card | [`7b614eb070dd3a627b96728e88f667870a010df6587176c2af2ede8ffc8677f4`](https://ccdexplorer.io/testnet/transaction/7b614eb070dd3a627b96728e88f667870a010df6587176c2af2ede8ffc8677f4) | `CIS-8004.setAgentURI` |
| Anchor a hosted Agent Card | [`7bce0c259b528619a33da5dd92859e04c3808fd802a88f89778292b7e5fc74f9`](https://ccdexplorer.io/testnet/transaction/7bce0c259b528619a33da5dd92859e04c3808fd802a88f89778292b7e5fc74f9) | `CIS-8004.setAgentURI` |
| Anchor a hosted Agent Card | [`fb3828e6981fe25b175d0f2ec42109d5296b7818f507dd24ff868c60428779f6`](https://ccdexplorer.io/testnet/transaction/fb3828e6981fe25b175d0f2ec42109d5296b7818f507dd24ff868c60428779f6) | `CIS-8004.setAgentURI` |

The Research Assistant's badge passes **every** check on the official Concordium Agent Registry MCP server:

```bash
curl "https://agent-registry-mcp.concordium.com/v1/check-badge/JyP9TvctaeMrsjaNvMtDf?network=testnet"
```

```json
{
  "token_id": 1794,
  "token_address": "JyP9TvctaeMrsjaNvMtDf",
  "agent_uri": "https://agepay.vercel.app/api/agents/agent_79799f2e5d12/card",
  "card_sha256": "26ea176bd775db3355bbbc4089ce7589e64708db1b9a669f04f20e9638fe199b",
  "on_chain": { "owner_account": "4PaYSPERpTeYjQ1yQ6fZCakVoxv8YTKhp7cSVo2mtEGgcG3fR2", "status": "Active" },
  "checks": {
    "on_chain_agent_found": true, "status_active": true, "has_agent_uri": true,
    "card_fetched": true, "hash_matches_on_chain": true, "badge_present": true,
    "badge_well_formed": true, "token_address_matches": true, "owner_matches": true,
    "contracts_match": true, "extension_conformant": true, "verify_url_matches": true
  },
  "badge_valid": true,
  "issues": []
}
```

The card the registry fetches is served live by AgePay at [`/api/agents/agent_79799f2e5d12/card`](https://agepay.vercel.app/api/agents/agent_79799f2e5d12/card). Its SHA-256 matches the `metadata_hash_hex` anchored on chain byte for byte.

## Concordium components used

| Component | Used | How AgePay uses it | Code |
| --- | --- | --- | --- |
| **Agent Registry (CIS-8004)** | Yes, write and read | Builds the `register` and `setAgentURI` parameters, has the owner's wallet sign the contract update, then confirms the finalised `Updated` event on contract `12802` from the same sender | `apps/dashboard/src/lib/agepay-server.ts`, `packages/core/src/concordium/registry.ts` |
| **Verified by Concordium badge** | Yes | `verifiedByConcordium` turns true only when the registry returns `badge_valid: true` **and** `checks.status_active: true`. Connecting a wallet never sets it. Policies can require a verified recipient. | `verifyAgentBadge`, `policy/engine.ts` (`requireRegisteredRecipient`) |
| **Agent Registry MCP server** | Yes | Calls the hosted MCP over JSON-RPC (`tools/call`) for `build_agent_card`, `build_register`, `build_set_agent_uri`, `contract_info`, and `token_address`, plus the REST `check-badge` and `verify-agent-card` endpoints | `callRegistryTool`, `checkBadge` |
| **Agent Registry indexer** | Yes | Network status, agent counts, and resolving which token id belongs to an AgePay agent after registration | `getRegistryNetworkStatus`, `listIndexedAgents` |
| **Agent Card (A2A)** | Yes | Hosts the exact card bytes the registry hashed and refuses to serve or anchor a card whose SHA-256 does not match | `/api/agents/[id]/card`, `data/published-cards.ts` |
| **Concordium browser wallet** | Yes | `requestAccounts` to connect, `signMessage` for sign-in, `sendTransaction(Update)` for registry writes, `sendTransaction(TransferWithMemo)` for payments | `apps/dashboard/src/lib/wallet/*` |
| **Concordium Web SDK + gRPC node** | Yes | `verifyMessageSignature` against on-chain account keys, `getBlockItemStatus` and `waitForTransactionFinalization` for settlement and registration checks, module schema extraction from the deployed CIS-8004 module | `packages/core/src/concordium/chain.ts` |
| **CCD transfers with memo** | Yes | Every payment carries the memo `agepay:<paymentId>`, so an unrelated transfer cannot be attached to a payment | `payments/money.ts`, `chain.ts` |
| x402 | Not yet | The resource gate returns real HTTP 402 but labels itself `agepay-resource-gate` with `x402.integrated: false`. See [What is not built yet](#what-is-not-built-yet). | `/api/resources/market-report` |
| Sponsored transactions | Not yet | Needs a facilitator fee payer | |
| Protocol-Level Tokens | Not yet | The payment asset is CCD | |
| Concordium ID / Verify and Access | Not yet | Wallet sign-in proves account control, which is not an identity attribute proof. AgePay does not claim otherwise. | |

## Architecture

```mermaid
flowchart LR
    subgraph Owner["Human owner"]
      W["Concordium<br/>browser wallet"]
    end

    subgraph AgePay["AgePay (Next.js on Vercel)"]
      UI["Console UI<br/>/operate /agents /approvals ..."]
      API["API routes<br/>/api/*"]
      subgraph Core["@agepay/core"]
        INT["Instruction parser<br/>(proposes)"]
        POL["Policy engine<br/>(decides)"]
        FLOW["Payment flow<br/>(authorise, execute, confirm)"]
        AUD["Audit events +<br/>signed receipts"]
        CH["Concordium chain client"]
        REG["Registry client"]
      end
      STORE[("Workspace store<br/>Vercel Blob / SQLite")]
    end

    subgraph Concordium["Concordium testnet"]
      NODE["gRPC node<br/>grpc.testnet.concordium.com"]
      C8004["CIS-8004 Agent Registry<br/>contract 12802"]
      MCP["Agent Registry MCP<br/>agent-registry-mcp.concordium.com"]
      IDX["Registry indexer"]
    end

    Agent["AI agent / SDK client"] -->|instruction or payment request| API
    UI --> API
    W <-->|connect, signMessage, sendTransaction| UI
    API --> INT --> POL --> FLOW
    FLOW --> AUD
    FLOW --> CH
    API --> REG
    FLOW <--> STORE
    AUD --> STORE
    CH -->|read finalised tx, account keys| NODE
    W -->|signed transfer / contract update| NODE
    NODE --- C8004
    REG -->|build_register, check-badge ...| MCP
    REG --> IDX
    MCP -->|fetches Agent Card, verifies hash| API
```

**Design choices:**

- **AgePay never holds the owner's keys.** In the interactive path every transaction is signed in the owner's Concordium browser wallet. An optional unattended server signer reads a wallet export from disk, and only after the policy engine returns `APPROVED`.
- **The chain is the source of truth for settlement.** The server ignores whatever the wallet extension returns, except the hash it uses to look the transaction up.
- **Missing integrations are labelled, not simulated.** No fake transaction hashes, no fake badges, no x402 label on something that is not x402.

## How a payment works

```mermaid
sequenceDiagram
    autonumber
    participant A as Agent (or owner in /operate)
    participant P as Instruction parser
    participant E as Policy engine
    participant S as AgePay store
    participant W as Concordium wallet
    participant N as Concordium node

    A->>P: "Pay the data provider 3 CCD for the latest market report"
    P->>P: Extract amount, resolve recipient agent and account,<br/>reject ambiguous or mismatched recipients
    P->>E: PaymentIntent (agent, permission, recipient, amount, category, idempotency key)
    E->>E: revoked? expired? per-tx / daily / weekly / monthly limits?<br/>allowed recipient and category? verified recipient? human approval?
    alt REJECTED / REVOKED / EXPIRED
        E-->>S: payment.rejected event + signed receipt (no transaction created)
    else REQUIRES_HUMAN_APPROVAL
        E-->>S: payment waits in /approvals
    else APPROVED
        E-->>S: payment authorised for 15 minutes, memo = agepay:<paymentId>
        S->>W: sendTransaction(TransferWithMemo, amount, recipient, memo)
        W->>N: signed transfer
        W-->>S: transaction hash
        S->>E: re-run the policy (revoked since? expired since?)
        S->>N: getBlockItemStatus(hash)
        N-->>S: finalised summary
        S->>S: sender, recipient, microCCD amount, memo, type all match?
        S-->>A: settled + receipt with explorer link, spend counters updated
    end
```

**Key properties:**

- **Idempotency.** Re-sending the same idempotency key returns the original payment. It is never paid twice.
- **Revocation wins.** Revoking a permission immediately voids every authorised payment that has not been broadcast. Execution and confirmation both re-run the policy, so a revoked or expired permission cannot broadcast or settle.
- **Human approval does not bypass limits.** An approved payment still has to pass revocation, expiry, and every spending limit.
- **Authorisations expire.** An approved payment that is not executed within 15 minutes fails and has to be requested again.

## How an agent gets its Verified by Concordium badge

AgePay runs the full CIS-8004 flow from the agent page, with the owner signing in their own wallet:

```mermaid
sequenceDiagram
    autonumber
    participant O as Owner (browser wallet)
    participant AP as AgePay
    participant M as Registry MCP
    participant N as Concordium node
    participant I as Registry indexer

    O->>AP: Register agent
    AP->>M: build_agent_card(name, skills, agent_uri, owner, wallet)
    M-->>AP: agent_card_json + metadata_hash_hex
    AP->>AP: SHA-256(card bytes) == metadata_hash? (refuse otherwise)
    AP->>M: build_register(sender, agent_uri, metadata_hash)
    M-->>AP: parameter_json, receive_name, energy, contract 12802
    AP->>N: load CIS-8004 module, extract parameter schema
    AP->>O: sendTransaction(Update, CIS-8004.register, params, schema)
    O->>N: signed contract update
    AP->>N: wait for finalisation, check Updated event,<br/>contract 12802, entrypoint, sender
    AP->>I: find the new token id for this owner and card URI
    Note over AP: Publish: rebuild the card with the token id,<br/>host it publicly, sign CIS-8004.setAgentURI
    AP->>M: check-badge(token address)
    M->>AP: fetch the hosted card, compare its hash with the on-chain value
    M-->>AP: badge_valid: true, status_active: true
    AP->>AP: verifiedByConcordium = true
```

The badge embedded in the card is the official A2A extension `https://docs.concordium.com/a2a-extensions/concordium-badge/v1`. It carries the CIS-2 token address, the owner account, the agent wallet, and the CIS-8004 and CIS-8 contract addresses.

## Wallet sign-in: proof of account control

The console does not open on an address alone. To sign in:

1. The browser wallet connects with `requestAccounts`, or reuses an existing connection through `getMostRecentlySelectedAccount`.
2. The server issues a challenge (account, random nonce, 5-minute expiry), sealed with an HMAC so it cannot be altered or reused for another account.
3. The wallet signs the challenge with `signMessage`.
4. The server fetches that account's **on-chain credential keys** from the node and checks the signature with `verifyMessageSignature`.
5. A sealed 7-day session cookie is issued. Payment confirmations are bound to the session's account, so a hash cannot be confirmed for a payment authorised for someone else.

## The spending policy engine

`packages/core/src/policy/engine.ts` is a pure, deterministic function. The model's output is only an input to it.

| Check | Verdict when it fails |
| --- | --- |
| Permission revoked or agent suspended | `REVOKED` |
| Permission belongs to another agent, or the wrong permission is used | `REJECTED` |
| Permission expired | `EXPIRED` |
| Idempotency key already used | `REJECTED` (the original payment is returned) |
| Amount not positive or not finite | `REJECTED` |
| Token not on the allowlist, or a currency mismatch | `REJECTED` |
| Amount above the per-transaction limit | `REJECTED` |
| Daily, weekly, or monthly total would be exceeded | `REJECTED` |
| Recipient not on the allowed list | `REJECTED` |
| Recipient must be a verified Concordium agent but is not | `REJECTED` |
| Category not permitted | `REJECTED` |
| Agent-to-agent rail disabled | `REJECTED` |
| Amount above the unattended threshold, with no human approval | `REQUIRES_HUMAN_APPROVAL` |
| Otherwise | `APPROVED` |

`allowed` is true only for `APPROVED`. The demo Research Assistant has these limits: **10 CCD per transaction, 50 CCD per day, 200 CCD per month, human approval above 5 CCD, category `research-data`**. Newly created agents default to 5 per transaction, 20 per day, 100 per month, and approval above 3 CCD, all editable at creation.

The instruction parser (`agent/interpret.ts`) also refuses to guess:

- If the instruction names two agents, it is rejected.
- If the instruction names an agent and also states a different account than that agent's wallet, it is rejected. This is AgePay's defence against prompt-injected recipient substitution.
- If no CCD amount is found, AgePay asks for clarification instead of making one up.

## Settlement: why a wallet hash is not success

A wallet returning a hash means only that something was submitted. `verifyFinalizedTransfer` in `packages/core/src/concordium/chain.ts` marks a payment `settled` only when the node reports a **finalised** account transaction and all of the following hold:

- The transaction type is `transferWithMemo` and it was not rejected.
- The sender equals the agent wallet the payment was authorised for.
- The recipient equals the authorised account.
- The microCCD amount equals the authorised amount exactly.
- The memo equals `agepay:<paymentId>`.

Otherwise the payment stays `submitted` (not yet final) or becomes `failed`, with the reason recorded. Agent registration follows the same rule: an agent is `registered` only after a finalised `Updated` event on the expected contract and entrypoint from the expected sender.

The paid resource at `/api/resources/market-report` uses this too. It returns **HTTP 402** with the price and payee until AgePay has a settled payment for it, then releases the content together with the transaction hash and explorer link.

## Audit trail and accountability

Every meaningful action is an event in an append-only log: agent creation, wallet binding, card hosting and anchoring, registration, badge verification and rejection, payment authorisation, rejection, human approval or refusal, revocation, chain submission, and settlement. Each event records the agent, the human owner, the permission, the policy verdict, and the transaction hash where there is one.

Each payment decision also produces an **audit receipt**:

```ts
{
  paymentId, agentId, humanOwnerId, amount, currency, recipient,
  policySnapshot: { permissionId, maxPerTransaction, maxPerDay, spentAfter },
  chainEvidence:  { adapter: "concordium", txHash, explorerUrl },
  createdAt,
  signature // keyed SHA-256 over the payload; verifyReceipt() detects tampering
}
```

This chain of evidence (agent → owner account → registry token → policy decision → finalised transaction) is what the hackathon brief calls a *lawful route from an agent back to an accountable owner*. It supports EU AI Act Article 12 style record keeping. It is not a legal compliance claim.

## Security model

AgePay splits three jobs so that no single component can move money on its own:

1. **The agent runtime proposes** a payment.
2. **`evaluateSpendingPolicy` decides.** The model cannot set `allowed`.
3. **A wallet signs** only after that decision, and the node result is checked again before anything is marked settled.

| Threat | Control |
| --- | --- |
| The model invents an approval | `allowed` is derived only from the `APPROVED` verdict |
| Payment after revocation | Execution and confirmation re-run the policy. Revocation voids unbroadcast authorisations. |
| Replaying an authorisation | Idempotency keys. Confirming an already settled hash is a no-op. |
| Attaching someone else's transaction | Finalised sender, recipient, amount, and memo must all match |
| Prompt-injected recipient swap | A named agent and a stated account that disagree are rejected |
| Keys in the model context | Keys stay in the wallet. The optional server signer reads its file inside the chain module only, after `APPROVED`. |
| Fake badge | `verifiedByConcordium` follows `badge_valid` and `status_active` from the official registry only |
| Tampered Agent Card | AgePay refuses to host or anchor card bytes whose SHA-256 differs from the registry hash |
| Personal data on chain | The memo is an opaque payment id, never a name or identity attribute |
| Session forgery | Challenges and sessions are sealed with HMAC-SHA256 and compared in constant time |

The full threat model, including remaining risks, is in [`docs/security-threat-model.md`](docs/security-threat-model.md).

## The product: screens

| Route | What it is for |
| --- | --- |
| `/` | Landing page with an interactive payment-flow playground |
| `/dashboard` | Overview: agents, spend against limits, recent payments, chain status |
| `/agents`, `/agents/new`, `/agents/[id]` | Create agents with spending limits. Register on CIS-8004, publish the Agent Card, check the badge. |
| `/operate` | Live path: connect the wallet, give the agent an instruction, watch the tool trace, sign, and watch finalisation |
| `/approvals` | Payments above the unattended threshold, waiting for a human |
| `/policies` | Spending permissions, with one-click revocation |
| `/transactions`, `/transactions/[id]` | Every payment with its verdict, chain status, receipt, and explorer link |
| `/wallets` | Agent wallets and live testnet balances |
| `/activity` | The full audit event log |
| `/discover` | Live Concordium Agent Registry: network status and indexed agents |
| `/settings` | Wallet session, disconnect, and clearing a stuck wallet prompt |
| `/demo` | A guided walkthrough of the policy, using the same authoriser and never inventing a hash |

## Demo walkthrough

This is the core flow, about three minutes end to end:

1. **Sign in.** Open [agepay.vercel.app](https://agepay.vercel.app) and connect the Concordium wallet (testnet). Sign the AgePay challenge. The server verifies the signature against the account's on-chain keys.
2. **Show the verified agent.** Open the Research Assistant. It is registered as CIS-8004 token **#1794**, and the [badge check](https://agent-registry-mcp.concordium.com/v1/check-badge/JyP9TvctaeMrsjaNvMtDf?network=testnet) returns `badge_valid: true`.
3. **Pay inside the rules.** In `/operate`, run `Pay the data provider 3 CCD for the latest market intelligence report.` The tool trace shows identity, then recipient, then permission, then proposal, then `APPROVED`. Sign the `TransferWithMemo` in the wallet. AgePay waits for finalisation, verifies sender, recipient, amount, and memo, and marks the payment settled with a receipt and an explorer link.
4. **Release the paid resource.** `/api/resources/market-report` returns HTTP 402 before payment and the report after settlement.
5. **Break the rules.** Ask for `15 CCD`. The policy returns `REJECTED`: over the 10 CCD per-transaction limit, and no transaction is created. Ask for `7 CCD`. It lands in `/approvals` because it is above the 5 CCD unattended threshold.
6. **Revoke.** Revoke the permission in `/policies` and retry. The verdict is `REVOKED`, with no transaction.
7. **Show the record.** `/activity` and `/transactions` show every decision with its receipt, owner, and on-chain evidence.

## Run it locally

**Requirements:** Node.js 20 or later (22 recommended), and the [Concordium Wallet for Web](https://chromewebstore.google.com/detail/concordium-wallet/mnnkpffndmickbiakofclnpoiajlegmg) switched to **testnet**, with an account funded from the testnet faucet.

```bash
git clone https://github.com/mendsalbert/agepay.git
cd agepay
cp .env.example .env        # set AGEPAY_RECEIPT_SECRET at minimum
npm install
npm run dev                 # http://localhost:3010
```

Optional local MCP lookup service for agent identity:

```bash
npm run mcp                 # http://127.0.0.1:3847
```

**Registering an agent from localhost.** The Concordium registry has to fetch your Agent Card over the public internet. Run `ngrok http 3010` (AgePay detects the tunnel automatically) or set `AGEPAY_PUBLIC_ORIGIN` to your deployed URL.

**Unattended payments.** To let a backend agent pay without a browser prompt, export a testnet wallet from the Concordium wallet and set `CONCORDIUM_WALLET_FILE` to its path. That account must be the agent's wallet, and it is used only after `APPROVED`. Use a low-balance testnet account.

**Docker:**

```bash
docker build -t agepay .
docker run -p 3010:3010 --env-file .env agepay
```

**Vercel:** `vercel.json` is included. Link a Vercel Blob store so `BLOB_READ_WRITE_TOKEN` is set. The workspace is then stored durably, with conditional (ETag) writes so concurrent requests cannot silently overwrite each other.

## Configuration

| Variable | Purpose | Default |
| --- | --- | --- |
| `AGEPAY_RECEIPT_SECRET` | Key for receipts, sign-in challenges, and session cookies. **Change before any shared deployment.** | dev placeholder |
| `AGEPAY_OPERATOR_TOKEN` | When set, mutating API routes require the header `x-agepay-token` | unset |
| `AGEPAY_PUBLIC_ORIGIN` | Public URL used in Agent Card URIs | ngrok tunnel, then the request origin |
| `BLOB_READ_WRITE_TOKEN` | Durable workspace on Vercel Blob | falls back to local SQLite |
| `AGEPAY_DATA_FILE` | Local store override | `apps/dashboard/.data/agepay.sqlite` |
| `CONCORDIUM_NETWORK` | `testnet` or `mainnet` (explorer links and the network label) | `testnet` |
| `CONCORDIUM_NODE_HOST` / `_PORT` / `_TLS` | gRPC node | `grpc.testnet.concordium.com` / `20000` / `true` |
| `CONCORDIUM_WALLET_FILE` | Wallet export for the optional unattended signer | unset |
| `CONCORDIUM_REGISTRY_MCP_URL` | Agent Registry MCP | `https://agent-registry-mcp.concordium.com` |
| `CONCORDIUM_REGISTRY_INDEXER_URL` | Agent Registry indexer | `https://agent-registry-indexer.concordium.com` |
| `AGEPAY_MCP_URL` / `AGEPAY_MCP_PORT` | Local AgePay MCP lookup service | `http://127.0.0.1:3847` / `3847` |

## HTTP API

**Auth**

| Method | Route | Description |
| --- | --- | --- |
| `POST` | `/api/auth/challenge` | Issue a sign-in challenge for an account |
| `POST` | `/api/auth/verify` | Verify the wallet signature against on-chain keys and set the session |
| `GET` | `/api/auth/session` | Current session |
| `POST` | `/api/auth/logout` | End the session |

**Agents and registry**

| Method | Route | Description |
| --- | --- | --- |
| `GET` / `POST` | `/api/agents` | List or create agents, with spending permissions |
| `POST` | `/api/agents/instruct` | Natural-language payment instruction, returning a tool trace and policy decision |
| `POST` | `/api/agents/[id]/wallet` | Bind an agent's Concordium account |
| `POST` | `/api/agents/[id]/register` | Prepare a CIS-8004 `register` transaction for the owner's wallet |
| `POST` | `/api/agents/[id]/registration` | Confirm a finalised registration by hash |
| `POST` | `/api/agents/[id]/publish` | Prepare and confirm `setAgentURI` to anchor the public card |
| `POST` | `/api/agents/[id]/sync` | Link the agent to its indexed registry token |
| `GET` | `/api/agents/[id]/card` | The hosted Agent Card, with exact anchored bytes |
| `GET` / `POST` | `/api/agents/[id]/badge` | Check the Verified by Concordium badge |
| `GET` | `/api/registry/status`, `/api/registry/agents`, `/api/registry/badge` | Live Concordium registry data |
| `POST` | `/api/mcp/lookup` | Agent identity lookup through MCP, with a local fallback |

**Payments**

| Method | Route | Description |
| --- | --- | --- |
| `POST` | `/api/payments/request` | Structured payment request, run through the policy engine |
| `POST` | `/api/payments/[id]/approve` | Human approval or refusal |
| `POST` | `/api/payments/[id]/execute` | Execute with the server signer, if configured |
| `POST` | `/api/payments/[id]/confirm` | Confirm a wallet-submitted hash against the finalised chain state |
| `POST` | `/api/permissions/[id]/revoke` | Revoke a spending permission |
| `GET` | `/api/resources/market-report` | Paid resource: HTTP 402 until settlement |

**Chain and workspace**

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/chain/status`, `/api/chain/account` | Testnet consensus and account balance |
| `GET` | `/api/overview` | Workspace snapshot: agents, permissions, payments, receipts, events |

**TypeScript SDK** (`packages/sdk`):

```ts
import { AgePay } from "@agepay/sdk";

const agepay = new AgePay({ baseUrl: "https://agepay.vercel.app", apiKey: process.env.AGEPAY_TOKEN });

const card = await agepay.agents.get("agent_research");
const result = await agepay.payments.request({
  agentId: "agent_research",
  recipient: "agent_data",
  amount: "3",
  purpose: "Latest market intelligence report",
  idempotencyKey: crypto.randomUUID(),
});
// result.decision.verdict → "APPROVED" | "REJECTED" | "REQUIRES_HUMAN_APPROVAL" | ...
```

## Repository layout

```
agepay/
├── apps/dashboard/            Next.js 16 console + API routes (deployed to Vercel)
│   └── src/
│       ├── app/(console)/     Dashboard, agents, operate, approvals, policies, ...
│       ├── app/api/           HTTP API (see above)
│       ├── lib/agepay-server.ts   Registry flows, sign-in, sessions, card hosting
│       └── lib/wallet/        Concordium browser wallet: sign-in, transfers, contract updates
├── packages/core/             Framework-free domain logic
│   ├── src/policy/engine.ts   Deterministic spending policy
│   ├── src/payments/          Authorise → execute → confirm, idempotency, memos
│   ├── src/agent/interpret.ts Instruction parser (proposes, never authorises)
│   ├── src/concordium/        gRPC node client, finalisation checks, registry + MCP client
│   ├── src/audit/receipts.ts  Signed audit receipts
│   ├── src/store/             Workspace store: Vercel Blob (ETag-guarded) or SQLite
│   └── test/                  Policy, payment flow, and auth tests
├── packages/mcp-server/       Local MCP-style lookup service (lookup_agent, verify_agent_badge)
├── packages/sdk/              TypeScript client
├── adapters/concordium/       Adapter notes
└── docs/                      Integration notes, threat model, mainnet roadmap
```

**Stack:** TypeScript, Next.js 16, React 19, Tailwind CSS 4, `@concordium/web-sdk` 12, `@concordium/browser-wallet-api-helpers` 3, `@grpc/grpc-js`, Vercel Blob, Node SQLite, Vitest.

## Tests and CI

```bash
npm test          # 18 tests: policy engine, payment flow, auth
npm run typecheck
npm run build
```

The tests cover per-transaction, daily, and monthly limit rejections, distinct `EXPIRED` and `REVOKED` verdicts, revocation after a proposal, human approval that still cannot exceed hard caps, unregistered recipients, disallowed tokens, replayed idempotency keys, CCD-to-microCCD conversion and memo matching, recipient-substitution refusal, and reused or expired sign-in challenges. GitHub Actions (`.github/workflows/ci.yml`) runs typecheck, tests, and build on every push and pull request.

## Path to mainnet

AgePay already talks to Concordium the way a production system would: the official registry contract, the official MCP server, real wallet signatures, and finality checks against a node. Going live is mostly about custody, enforcement, and operations, not a rewrite.

**Phase 1: Harden (0–2 months)**
- Switch `CONCORDIUM_NETWORK=mainnet`, point at a mainnet node, and re-run registration and badge issuance against the mainnet CIS-8004 contract. Badges and registry tokens are per network.
- Require `AGEPAY_OPERATOR_TOKEN` or a wallet session on every mutating route. Add rate limits and keep secrets in a managed secret store.
- Move the workspace to Postgres with a single writer, so spend counters cannot fork across instances.
- Independent review of the policy engine and the settlement checks.

**Phase 2: Remove fees and trust (2–4 months)**
- **Sponsored transactions**, so end users and agents never hold CCD for fees. AgePay or the agent operator acts as sponsor.
- **x402 on Concordium** (`@x402/concordium`, exact scheme) with a facilitator fee payer, replacing the AgePay resource gate with standard x402 so any x402 client can pay an AgePay agent and the reverse.
- **Protocol-Level Tokens**, so agents can pay in a stablecoin PLT and not only CCD. The policy engine already supports token allowlists.

**Phase 3: Enforce on chain and verify humans (4–6 months)**
- **Concordium ID / Verify and Access**: require a zero-knowledge proof of a real attribute (for example, over 18, or a resident of an allowed jurisdiction) from the owner before an agent can be granted a spending permission, without storing personal data.
- **On-chain spending limits** (Protocol-Level Locks or a delegation contract), so a compromised AgePay server cannot raise limits or spend beyond them.
- Key ceremony, backups, and rotation for the optional server signer.

**Phase 4: Go to market**
- Ship the SDK and an MCP server so existing agent frameworks (MCP clients, A2A agents, agents on other chains) can route payments through AgePay with a few lines of code.
- Audit export for regulated customers, aligned with EU AI Act Article 12 record keeping.
- Target users: teams running research, procurement, and data-buying agents that need spend control and a defensible audit trail. Revenue from a per-transaction fee and an enterprise plan.

The detailed engineering checklist is in [`docs/mainnet-roadmap.md`](docs/mainnet-roadmap.md).

## What is not built yet

AgePay deliberately does not simulate what it has not integrated.

| Item | Status |
| --- | --- |
| x402 exact scheme | The resource gate returns real HTTP 402 and settles on a finalised CCD transfer. It is explicitly not labelled x402, because the Concordium exact scheme needs a facilitator `feePayer` and a sender-signed sponsored transaction. |
| Sponsored transactions | Not yet. Direct transfers pay their own fee from the sender. |
| Protocol-Level Tokens | Not yet. Payments are in CCD. |
| Concordium ID attribute proofs | Not yet. Sign-in proves account control, not an identity attribute. |
| On-chain limit enforcement | Limits are enforced by AgePay before signing, not by a contract or Protocol-Level Locks |
| Local MCP server | A small HTTP service over AgePay's own store, not a full MCP transport. Concordium registry calls go to the official hosted MCP. |

## Hackathon submission checklist

| Requirement | Where |
| --- | --- |
| Description of what was built, how it works, and which Concordium components it uses | This README: [What AgePay does](#what-agepay-does), [Concordium components used](#concordium-components-used) |
| Public code repository | [github.com/mendsalbert/agepay](https://github.com/mendsalbert/agepay) |
| Demo video (3 minutes or less) | *Link to be added* |
| CCDExplorer link | [Agent registration transaction](https://ccdexplorer.io/testnet/transaction/5801941225910622baf36ed0a443da85ac2f9ad686ac603f5ccf8451b8fd3f45), [owner account](https://ccdexplorer.io/testnet/account/4PaYSPERpTeYjQ1yQ6fZCakVoxv8YTKhp7cSVo2mtEGgcG3fR2) |
| Path to production | [Path to mainnet](#path-to-mainnet) |
| Runs on Concordium testnet | Yes: registry contract `12802`, node `grpc.testnet.concordium.com` |
| Meaningful use of at least one Concordium component | Agent Registry (CIS-8004), Verified by Concordium badge, Agent Registry MCP server, browser wallet, gRPC finality checks |

---

Built by [Mends Albert](https://github.com/mendsalbert) for the Encode Club × Concordium Trusted Agents Hackathon.
