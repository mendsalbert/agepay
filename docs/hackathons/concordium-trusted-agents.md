# Concordium Trusted Agents — submission checklist

**Deadline:** 9 December 2026, 23:59 UTC

## Demo flow (implemented)

1. Verified human (demo Concordium identity ref on seed owner)
2. AgePay agent registered with **Verified by Concordium** badge
3. Counterparty agent lookup via MCP (`npm run mcp` + `/demo`)
4. Policy engine authorises payment (limits enforced off-chain — not Protocol-Level Locks)
5. x402 settlement via Concordium adapter (testnet explorer URL; wire real SDK in `adapters/concordium/`)
6. Audit receipt with verifiable signature

## Deliverables

- [ ] Public GitHub repository (this repo)
- [ ] Project description (README + architecture)
- [ ] Demo video (≤ 3 minutes) — record `/demo` + `/dashboard`
- [ ] CCDExplorer link from a **real** testnet transaction after wallet setup
- [ ] Mainnet production plan (milestones in grant master doc)

## Recording tips

- Show policy denial at **80 CCD** (over per-tx limit of 75)
- Show MCP JSON on demo page
- Show receipt + explorer link after successful 42 CCD payment