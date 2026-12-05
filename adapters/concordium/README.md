# Concordium adapter

Wire real Concordium testnet credentials here:

- `CONCORDIUM_NODE_URL` — GRPC endpoint
- `CONCORDIUM_WALLET_ACCOUNT` — payer account index / address
- `CONCORDIUM_IDENTITY_REF` — verified human identity reference

The dashboard uses `packages/core/src/payments/router.ts` with adapter `concordium` to produce
explorer links compatible with [CCDExplorer testnet](https://testnet.ccdscan.io/).

**Note:** Protocol-Level Locks are not claimed in this MVP. Spending limits are enforced in
`packages/core/src/policy/engine.ts`.