"use client";

export async function signInWithConcordium(onStatus: (message: string) => void) {
  onStatus("Looking for the Concordium wallet extension…");
  let provider: Awaited<ReturnType<typeof import("@concordium/browser-wallet-api-helpers").detectConcordiumProvider>>;
  try {
    const { detectConcordiumProvider } = await import("@concordium/browser-wallet-api-helpers");
    provider = await detectConcordiumProvider(4000);
  } catch {
    throw new Error(
      "Concordium Wallet was not found. Install the browser extension, unlock it, switch it to testnet, then try again.",
    );
  }

  onStatus("Approve the connection in the Concordium wallet. If no window appears, open the extension from the browser toolbar.");
  const accounts = await provider.requestAccounts();
  const connected = accounts[0];
  if (!connected) throw new Error("No Concordium account was selected.");

  onStatus("Sign the AgePay challenge in your wallet. This proves you control the account.");
  const { AccountAddress } = await import("@concordium/web-sdk");
  const challengeResponse = await fetch("/api/auth/challenge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address: connected }),
  });
  const challenge = await challengeResponse.json();
  if (!challengeResponse.ok) throw new Error(challenge.error ?? "Could not start sign-in.");
  const signature = await provider.signMessage(AccountAddress.fromBase58(connected), challenge.message);
  const verifyResponse = await fetch("/api/auth/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challengeId: challenge.challengeId, address: connected, signature }),
  });
  const verified = await verifyResponse.json();
  if (!verifyResponse.ok) throw new Error(verified.error ?? "The account signature was rejected.");
  return connected;
}
