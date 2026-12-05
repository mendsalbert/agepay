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

## Hackathon demo

1. Open `/demo` and run the full Concordium Trusted Agents flow.
2. Open `/dashboard` for agents, delegations, payments and receipts.
3. Publish this repository and link CCDExplorer URLs from real testnet txs when keys are configured.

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