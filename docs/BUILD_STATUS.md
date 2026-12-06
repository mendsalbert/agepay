# Build status

Updated 5 December 2026.

## Completed

- Deterministic spending policy: per-transaction, daily, weekly, monthly, recipient, category, expiry, revocation, human approval, idempotency.
- Policy tests and payment-flow tests, including revocation after a proposal and duplicate idempotency keys.
- Concordium node client for testnet consensus, account balance, transfer submission, and finalisation checks.
- Transfer memo binding so an unrelated transaction cannot be attached to a payment.
- Server signer path that reads a wallet export only after `APPROVED`.
- Browser wallet connect, signed challenge-response session, and `TransferWithMemo` signing on `/operate`.
- Console screens read the live workspace store: agents, permissions, approvals, transactions, and the audit trail.
- Agent instruction tool trace: identity, recipient, permissions, proposal, authorisation.
- Agent Card JSON that does not claim an on-chain anchor.
- Badge check that trusts `badge_valid` from the official registry MCP.
- Audit events and HMAC receipts.
- Resource gate that stays HTTP 402 until a finalised payment exists, and states that x402 is not integrated.
- Developer client in `packages/sdk`.

## In progress

- Two-agent commerce can run when both Concordium accounts are set and one of them can sign. It has not yet been broadcast from this workspace because no wallet export or browser-wallet session was available here.
- CIS-8004 registration can be prepared from an agent page. `build_agent_card` bytes match the returned SHA-256, and the testnet module schema for `CIS-8004.register` loads (contract index 12802). A wallet still has to sign and the node still has to finalise before an agent is marked registered.

## Blocked

- x402 exact settlement: no facilitator fee payer is configured, and AgePay will not fake one.
- Sponsored transactions and PLTs: same gap.
- CIS-8004 mint: requires a signed `build_register` from the owner's wallet.
- Concordium ID verification: not the same thing as connecting a wallet.
- No testnet transaction hash is recorded yet. Do not publish an explorer link until `/operate` shows `finalized`.

## Tests executed

- `npm run test -w @agepay/core` — policy and flow tests passed.
- `getConsensusStatus` against `grpc.testnet.concordium.com:20000` succeeded.
- Registry indexer `/status` and a mainnet `check-badge` call succeeded.

## Security notes

- Private keys are not stored in the database, prompts, or receipts.
- The language model is not the authoriser. The instruction parser proposes. `evaluateSpendingPolicy` decides.
- Without `AGEPAY_OPERATOR_TOKEN`, local mutating routes are open. Set the token before exposing the app.

## Next

1. Fund a testnet account, set it as the research-agent wallet, and finalise one CCD transfer.
2. Revoke the permission and show the next attempt rejected with no new transaction.
3. Sign a CIS-8004 `build_register` payload for the hosted Agent Card.
4. Add `@x402/concordium` only when a facilitator fee payer is available.
