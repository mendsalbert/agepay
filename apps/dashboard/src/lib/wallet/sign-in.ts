"use client";

import { retryWhilePromptCloses, rewriteWalletError, withWalletPrompt } from "@/lib/wallet/concordium";

export async function signInWithConcordium(onStatus: (message: string) => void) {
  return withWalletPrompt("sign-in", async () => {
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

    onStatus("Checking for an existing Concordium connection…");
    let connected: string | undefined;
    try {
      connected = await provider.getMostRecentlySelectedAccount();
    } catch {
      connected = undefined;
    }

    if (!connected) {
      onStatus(
        "Approve the connection in the Concordium wallet window that opens. Keep the toolbar popup closed while you wait.",
      );
      let accounts: string[];
      try {
        accounts = await retryWhilePromptCloses(() => provider.requestAccounts());
      } catch (cause) {
        throw rewriteWalletError(cause, "wallet connection");
      }
      connected = accounts[0];
    }
    if (!connected) throw new Error("No Concordium account was selected.");

    onStatus("Sign the AgePay challenge in your wallet. This proves you control the account.");
    const { AccountAddress } = await import("@concordium/web-sdk");
    const challengeResponse = await fetch("/api/auth/challenge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: connected }),
    });
    const challenge = await readJson(challengeResponse);
    if (!challengeResponse.ok) throw new Error(challenge.error ?? "Could not start sign-in.");
    if (!challenge.challengeId || !challenge.message) throw new Error("Sign-in challenge was incomplete.");
    const challengeMessage = challenge.message;
    let signature: unknown;
    try {
      signature = await retryWhilePromptCloses(() =>
        provider.signMessage(AccountAddress.fromBase58(connected), challengeMessage),
      );
    } catch (cause) {
      throw rewriteWalletError(cause, "sign-in");
    }
    const verifyResponse = await fetch("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ challengeId: challenge.challengeId, address: connected, signature }),
    });
    const verified = await readJson(verifyResponse);
    if (!verifyResponse.ok) throw new Error(verified.error ?? "The account signature was rejected.");
    return connected;
  });
}

async function readJson(response: Response): Promise<Record<string, string | undefined>> {
  const text = await response.text();
  if (!text) {
    throw new Error(
      response.ok
        ? "The sign-in server returned an empty response."
        : `Sign-in failed with HTTP ${response.status}.`,
    );
  }
  try {
    return JSON.parse(text) as Record<string, string | undefined>;
  } catch {
    throw new Error(
      response.ok
        ? "The sign-in server returned a non-JSON response."
        : `Sign-in failed with HTTP ${response.status}.`,
    );
  }
}
