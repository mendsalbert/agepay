export function concordiumExplorerTxUrl(txHash: string, network: "testnet" | "mainnet" = "testnet") {
  const host = network === "mainnet" ? "https://ccdscan.io" : "https://testnet.ccdscan.io";
  return `${host}/?dcount=1&dentity=transaction&dhash=${encodeURIComponent(txHash)}`;
}
