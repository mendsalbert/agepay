# AgePay

Agentic finance — give AI agents the ability to transact without unlimited control.

This repository started as an agent chat prototype (`chat-bot`, September 2025) and is now the AgePay product: identity, delegated spending, x402 payments, and audit receipts.

## Monorepo layout

| Path | Purpose |
| --- | --- |
| `apps/dashboard` | Next.js UI (Kyne8-style) + API routes |
| `packages/core` | Policy engine, payments, audit receipts, in-memory store |
| `packages/mcp-server` | Agent registry MCP-style HTTP tools |
| `adapters/*` | Per-chain integration notes and future SDK wiring |

## Quick start

```bash
npm install
npm run dev
```

Repository: [github.com/mendsalbert/agepay](https://github.com/mendsalbert/agepay)

Dashboard (local): [http://localhost:3010](http://localhost:3010)

Public preview: connect this repo to [Vercel](https://vercel.com/new) (root = monorepo, app = `apps/dashboard`). `vercel.json` is already configured.

Optional MCP registry (separate terminal):

```bash
npm run mcp
```

Set `AGEPAY_MCP_URL=http://127.0.0.1:3847` if the demo should prefer live MCP responses.

## Live Concordium payments

Open [http://localhost:3010/operate](http://localhost:3010/operate).

1. Connect the Concordium browser wallet on testnet and sign the AgePay challenge, or set `CONCORDIUM_WALLET_FILE` to a wallet export for the unattended signer.
2. Save that account as the research agent's wallet and save the data provider's Concordium account.
3. Run an instruction such as `Pay the data provider 3 CCD for the latest market intelligence report.`
4. The policy engine authorises or rejects the proposal. Signing happens only after `APPROVED`.
5. AgePay marks the payment settled only after the testnet node finalises a matching transfer, including the memo `agepay:<paymentId>`.

Agents, permissions, approvals, transactions, and the audit trail read the same store as Operate. A payment is settled only after testnet finalisation. An agent is registered only after a finalised registry update.

Integration notes: `docs/concordium-integration.md`. Status: `docs/BUILD_STATUS.md`.

## Hackathon demo

1. Open `/operate` for the live path.
2. Open `/demo` for the policy walkthrough. It uses the same authoriser and does not invent a transaction hash.
3. Publish a CCDExplorer link only after Operate shows a finalised hash.

## Environment

| Variable | Default |
| --- | --- |
| `AGEPAY_RECEIPT_SECRET` | dev placeholder — change in production |
| `AGEPAY_MCP_URL` | `http://127.0.0.1:3847` |
| `AGEPAY_MCP_PORT` | `3847` |

## Security model

- AI proposes payments; **policy engine** authorises.
- Delegations: per-tx cap, daily cap, recipient allowlist, category, expiry, revocation.
- Signed audit receipts (HMAC-SHA256) for verifiable evidence.