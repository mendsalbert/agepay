"use client";

type ContractPayload = {
  contractIndex: number;
  contractSubindex: number;
  receiveName: string;
  energy: number;
  parameterJson: unknown;
  schemaBase64: string;
};

let walletQueue: Promise<unknown> = Promise.resolve();
let promptOpen = false;
let promptGeneration = 0;

/** Concordium only allows one extension popup at a time. Queue our calls and explain collisions. */
export function withWalletPrompt<T>(label: string, run: () => Promise<T>): Promise<T> {
  const generation = promptGeneration;
  const next = walletQueue.then(async () => {
    if (generation !== promptGeneration) {
      throw new Error("The previous wallet request was cleared. Try again.");
    }
    if (promptOpen) {
      throw new Error(busyPromptMessage(label));
    }
    promptOpen = true;
    try {
      return await run();
    } catch (cause) {
      throw rewriteWalletError(cause, label);
    } finally {
      if (generation === promptGeneration) promptOpen = false;
    }
  });
  walletQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

/** Drop AgePay's waiting wallet state. The extension popup itself still has to be rejected in Concordium. */
export function resetWalletPrompts() {
  promptGeneration += 1;
  promptOpen = false;
  walletQueue = Promise.resolve();
  return {
    cleared: true as const,
    note: "AgePay cleared its waiting wallet state. If Concordium still shows a popup, open the extension and reject it, then try again.",
  };
}

export function walletPromptPending() {
  return promptOpen;
}

/** Clear stuck AgePay wallet state and end the signed session. */
export async function disconnectWallet() {
  const cleared = resetWalletPrompts();
  await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
  return cleared;
}

export function rewriteWalletError(cause: unknown, label = "wallet request"): Error {
  const raw = cause instanceof Error ? cause.message : String(cause ?? "Wallet request failed");
  const lower = raw.toLowerCase();
  if (isPromptBusyError(raw)) {
    return new Error(busyPromptMessage(label));
  }
  if (lower.includes("user rejected") || lower.includes("rejected by user") || lower.includes("cancelled")) {
    return new Error("You closed the Concordium wallet prompt. Open it again when you are ready to sign.");
  }
  return cause instanceof Error ? cause : new Error(raw);
}

/** The extension rejects a new prompt while the previous popup is still closing, even after it was approved. */
export async function retryWhilePromptCloses<T>(run: () => Promise<T>, attempts = 12, delayMs = 500): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await run();
    } catch (cause) {
      const raw = cause instanceof Error ? cause.message : String(cause ?? "");
      if (attempt >= attempts || !isPromptBusyError(raw)) throw cause;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

export function isPromptBusyError(message: string) {
  const lower = message.toLowerCase();
  return (
    lower.includes("another prompt is already open") ||
    lower.includes("prompt is already open") ||
    lower.includes("already has a prompt open") ||
    lower.includes("one of its windows is still open")
  );
}

function busyPromptMessage(label: string) {
  return `The Concordium wallet refused “${label}” because one of its windows is still open. Close every Concordium wallet window and tab (the toolbar popup, the fullscreen wallet tab, and any separate prompt window), then click the button again without reopening the wallet. It will open its own prompt.`;
}

export function walletHash(value: unknown): string {
  const text = String(value);
  if (/^[0-9a-fA-F]{64}$/.test(text)) return text;
  throw new Error("The wallet did not return a transaction hash.");
}

export async function signContractUpdate(account: string, payload: ContractPayload): Promise<string> {
  return withWalletPrompt("registry update", async () => {
    const { detectConcordiumProvider, SchemaType } = await import("@concordium/browser-wallet-api-helpers");
    const { AccountAddress, AccountTransactionType, CcdAmount, ContractAddress, Energy, ReceiveName } = await import("@concordium/web-sdk");
    const provider = await detectConcordiumProvider(5000);
    const submitted = await provider.sendTransaction(
      AccountAddress.fromBase58(account),
      AccountTransactionType.Update,
      {
        amount: CcdAmount.fromMicroCcd(BigInt(0)),
        address: ContractAddress.create(payload.contractIndex, payload.contractSubindex),
        receiveName: ReceiveName.fromString(payload.receiveName),
        maxContractExecutionEnergy: Energy.create(payload.energy),
      },
      payload.parameterJson as never,
      { type: SchemaType.Parameter, value: payload.schemaBase64 },
    );
    return walletHash(submitted);
  });
}

export async function signTransferWithMemo(input: {
  account: string;
  amount: number;
  recipient: string;
  memo: string;
}): Promise<string> {
  return withWalletPrompt("CCD transfer", async () => {
    const { detectConcordiumProvider } = await import("@concordium/browser-wallet-api-helpers");
    const { AccountAddress, AccountTransactionType, CcdAmount, DataBlob } = await import("@concordium/web-sdk");
    const provider = await detectConcordiumProvider(5000);
    const bytes = new TextEncoder().encode(input.memo);
    const submitted = await provider.sendTransaction(
      AccountAddress.fromBase58(input.account),
      AccountTransactionType.TransferWithMemo,
      {
        amount: CcdAmount.fromMicroCcd(ccdMicro(input.amount)),
        toAddress: AccountAddress.fromBase58(input.recipient),
        memo: new DataBlob(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)),
      },
    );
    return walletHash(submitted);
  });
}

function ccdMicro(amount: number): bigint {
  const [whole, frac = ""] = amount.toString().split(".");
  return BigInt(whole) * BigInt(1_000_000) + BigInt((frac + "000000").slice(0, 6));
}
