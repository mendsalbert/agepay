# Security threat model

AgePay separates three jobs:

1. The agent runtime proposes a payment.
2. `evaluateSpendingPolicy` allows or rejects it. The model cannot set `allowed`.
3. A wallet signs only after that decision, and the node result is checked again before the payment is marked settled.

## Assets

- Concordium signing keys in `CONCORDIUM_WALLET_FILE`
- Spending permissions and their counters
- Payment authorisations and idempotency keys
- Audit receipts keyed by `AGEPAY_RECEIPT_SECRET`

## Controls in this build

| Threat | Control |
| --- | --- |
| Model invents an approval | `allowed` is true only for verdict `APPROVED` |
| Payment after revocation | Execution re-runs the policy. Revoked or expired permissions cannot broadcast or confirm |
| Replay of an authorisation | Idempotency key returns the original payment. Confirmation of an already settled hash is a no-op |
| Attaching someone else's transaction | Finalised sender, recipient, microCCD amount, and memo `agepay:<paymentId>` must all match |
| Recipient substitution in an instruction | A named agent and a stated account that disagree are rejected |
| Key in the model context | The signer reads the wallet file in the chain module. Instructions and tool traces do not include key material |
| Fake badge | `verifiedByConcordium` follows `badge_valid` from the registry. Wallet connection does not set it |
| Personal data on-chain | The memo is an AgePay payment id, not a name or identity attribute |

## Remaining risks

- Local API mutations are unauthenticated until `AGEPAY_OPERATOR_TOKEN` is set.
- The wallet export on disk is a full signing key. Compromise of the server is compromise of that account. Use a testnet account with a small balance.
- Policy counters live in the AgePay store, not in a Concordium contract. A bug or a second server process with a different data file can disagree about spent totals.
- HMAC receipts detect tampering only for someone who does not know the secret.
- Browser-wallet signing still depends on the user confirming the prompt. That is intentional for the interactive path. The unattended path is the server signer.
- This document is not a legal opinion and is not an EU AI Act compliance claim.
