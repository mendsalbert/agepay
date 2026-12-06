# Concordium adapter

Wire real Concordium testnet credentials here:

- `CONCORDIUM_NODE_URL` — GRPC endpoint
- `CONCORDIUM_WALLET_ACCOUNT` — payer account index / address
- `CONCORDIUM_IDENTITY_REF` — verified human identity reference

The node client, wallet-export signer, and finalisation check live in `packages/core/src/concordium/chain.ts`.
See `docs/concordium-integration.md` for the SDK version and the checks that must pass before a payment is settled.

**Note:** Protocol-Level Locks are not claimed in this MVP. Spending limits are enforced in
`packages/core/src/policy/engine.ts`.