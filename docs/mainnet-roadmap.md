# Mainnet roadmap

Testnet operation is the current target. Mainnet is not enabled by configuration alone.

## Before any mainnet CCD moves

- Separate production keys from the hackathon wallet. Prefer a custody design where the hot key can only spend inside a reviewed limit, with a cold recovery path.
- Independent review of the policy engine, confirmation checks, and any future smart contract.
- Move the store from the local JSON file to a database with a single writer so spending counters cannot fork.
- Require `AGEPAY_OPERATOR_TOKEN` or a real session, TLS, and secret storage outside the repo.
- Decide who custodies agent funds. AgePay currently asks a Concordium account to sign. It is not a licensed custodian.
- Re-run identity. A mainnet badge and a Concordium ID proof are different checks, and both have to be repeated against mainnet contracts.
- Price sponsored transactions only after a facilitator relationship exists. Direct transfers spend the sender's CCD on fees.
- Write an incident path: pause permissions, revoke, monitor finalisation lag, and alert on rejected transactions.
- Publish a privacy note. Do not put names, emails, or identity attributes in memos or contract state.

## Already true on testnet

- Policy decisions are deterministic and tested.
- Settlement waits for finality and checks amount, parties, and memo.
- Badge status comes from the official registry response.
- Missing integrations are documented instead of simulated.

## Still required for a production financial product

- Smart-contract or protocol-level enforcement of limits, so a stolen API process cannot raise them.
- Key ceremony, backups, and rotation.
- Monitoring, rate limits, and an audit export an operator can hand to a reviewer.
- A legal review of the payment and custody model. An audit log is not compliance.
