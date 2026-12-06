# Concordium integration

Verified against official documentation and a live testnet call on 5 December 2026. SDK methods below were checked against `@concordium/web-sdk` 12.1.0 installed in this repo.

## Packages

| Package | Version | Role |
| --- | --- | --- |
| `@concordium/web-sdk` | 12.1.0 | Account addresses, CCD amounts, transfer construction, signatures, transaction hashes |
| `@grpc/grpc-js` | 1.14.x | Transport for `ConcordiumGRPCNodeClient` from `@concordium/web-sdk/nodejs` |
| `@concordium/browser-wallet-api-helpers` | dashboard dependency | `detectConcordiumProvider`, `connect`, `sendTransaction` |

Node client used: `ConcordiumGRPCNodeClient` with `credentials.createSsl()` against `grpc.testnet.concordium.com:20000`.

Transfer construction follows the current SDK guide, not the older `AccountTransaction` object form:

```ts
Transaction.transfer(payload, memo)
  .addMetadata({ sender, nonce, expiry: TransactionExpiry.futureMinutes(10) })
  .build();
const signed = await Transaction.signAndFinalize(transaction, buildAccountSigner(wallet));
const hash = await client.sendTransaction(signed);
```

Signing keys come from a Concordium wallet export via `parseWallet` and `buildAccountSigner`. The file path is `CONCORDIUM_WALLET_FILE`. The export is read only inside `submitCcdTransfer`, after the policy engine has returned `APPROVED`.

## What was verified live

`getConsensusStatus` on the public testnet node returned a last-finalised height above 51,714,000 and genesis block `4221332d34e1694168c2a0c0b3fd0f273809612cb13d000d5c2e00e85f50f796`.

That genesis prefix matches the testnet CAIP-2 id `ccd:4221332d34e1694168c2a0c0b3fd0f27` in the Concordium x402 exact-scheme spec.

The Agent Registry indexer at `https://agent-registry-indexer.concordium.com/status` reported the testnet network in sync (about 1,783 agents at the time of the call).

`GET https://agent-registry-mcp.concordium.com/v1/check-badge/Mf22soLh1NuZYFgBK8iSs` returned `badge_valid: true` for a mainnet agent. AgePay sets `verifiedByConcordium` only when that field is true and `checks.status_active` is true. A connected wallet is not treated as a badge.

## Settlement rule

A payment becomes `settled` only when `getBlockItemStatus` or `waitForTransactionFinalization` shows a finalised account transaction where all of the following match the authorisation:

- sender equals the agent wallet
- recipient equals the authorised account
- microCCD amount matches
- memo equals `agepay:<paymentId>`
- the transaction type is `transferWithMemo` and it was not rejected

A wallet hash alone is not success. Rejected, mismatched, or not-yet-finalised transactions stay `failed` or `submitted`.

## Browser wallet

`provider.sendTransaction(account, AccountTransactionType.TransferWithMemo, payload)` asks the Concordium Wallet for Web to sign. The server then re-reads the transaction from the node. The wallet builds the nonce and expiry. The server does not trust the extension's return value beyond the hash used for lookup.

## Agent registry

Read path: indexer `/status` and `/agents`, plus MCP REST `check-badge` and `verify-agent-card`.

Write path, checked against the hosted MCP on 5 December 2026:

1. `tools/call` `build_agent_card` returns `agent_card_json` and `metadata_hash_hex`. AgePay hosts that string unchanged at `/api/agents/:id/card`. A local SHA-256 of those bytes matched the tool's hash.
2. `tools/call` `build_register` with `sender`, `network: "testnet"`, `agent_uri`, and `metadata_hash_hex` returns `parameter_json`, `receive_name` (`CIS-8004.register`), `suggested_energy`, and `contract_address`. On testnet that address is index `12802`, subindex `0`.
3. The parameter schema is the embedded schema of module `0e57473715d1c2a364fa626b8783688db32b7fac9d0e2fc97043da91e1a7d3eb`, extracted with `getEmbeddedModuleSchema` and `getUpdateContractParameterSchema`.
4. The Concordium browser wallet signs `AccountTransactionType.Update` with that parameter JSON and schema. AgePay marks the agent registered only after `getBlockItemStatus` shows a finalised update to that contract and entrypoint from the same sender.

The service holds no keys. A connected wallet is not a badge. `verifiedByConcordium` stays false until `check-badge` returns `badge_valid: true` and `checks.status_active` is true.

The pre-mint card has no token id. After the indexer shows the new token, the card should be rebuilt and pinned with `setAgentURI`. Badge verification also needs a publicly reachable card URL. `localhost` is not enough for that fetch.

## Not integrated

| Component | Blocker |
| --- | --- |
| x402 exact scheme | Requires a facilitator `feePayer`, a sender-signed V1 sponsored transaction, and `@x402/concordium` verify/settle. AgePay does not label its resource gate as x402. The gate is `protocol: "agepay-resource-gate"` and returns HTTP 402 until a finalised AgePay payment exists. |
| Sponsored transactions | Same facilitator requirement. Direct CCD transfers pay their own fee from the sender account. |
| Protocol-level tokens | Not used. The payment asset is CCD. |
| CIS-8004 registration transaction | Needs the owner's wallet to sign `build_register`. The badge check is live. Minting is not automatic. |
| Concordium ID proof | Wallet connection is account control. ID issuance and zero-knowledge attribute proofs are a separate flow and are not claimed. |
| On-chain spending limits | Limits are enforced by the AgePay policy engine before signing. They are not Protocol-Level Locks. |

## Explorer

Testnet hashes link to `https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=<hash>`. CCDScan has no `/transactions/<hash>` page. Mainnet links are selected only when `CONCORDIUM_NETWORK=mainnet`. This repository is not mainnet-ready.
