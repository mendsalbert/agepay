import { readFileSync } from "node:fs";
import { credentials } from "@grpc/grpc-js";
import {
  AccountAddress,
  buildAccountSigner,
  CcdAmount,
  DataBlob,
  isKnown,
  parseWallet,
  Transaction,
  TransactionExpiry,
  TransactionHash,
  TransactionKindString,
  TransactionStatusEnum,
  TransactionSummaryType,
  verifyMessageSignature,
  type AccountTransactionSignature,
  type BlockItemSummary,
} from "@concordium/web-sdk";

export type { AccountTransactionSignature };
import { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";
import { memoMatches } from "../payments/money";
import { concordiumExplorerTxUrl } from "./explorer";

export type ChainNetwork = "testnet" | "mainnet";

export type TransferCheck = {
  ok: boolean;
  status: "not_broadcast" | "submitted" | "finalized" | "failed";
  detail: string;
  sender?: string;
  recipient?: string;
  microCcd?: string;
  blockHash?: string;
};

let client: ConcordiumGRPCNodeClient | undefined;

export function concordiumNetwork(): ChainNetwork {
  return process.env.CONCORDIUM_NETWORK === "mainnet" ? "mainnet" : "testnet";
}

export function explorerUrlForHash(txHash: string, network: ChainNetwork = concordiumNetwork()): string {
  return concordiumExplorerTxUrl(txHash, network);
}

export function getNodeClient(): ConcordiumGRPCNodeClient {
  if (!client) {
    const host = process.env.CONCORDIUM_NODE_HOST ?? "grpc.testnet.concordium.com";
    const port = Number(process.env.CONCORDIUM_NODE_PORT ?? 20000);
    const useTls = process.env.CONCORDIUM_NODE_TLS !== "false";
    client = new ConcordiumGRPCNodeClient(
      host,
      port,
      useTls ? credentials.createSsl() : credentials.createInsecure(),
      { timeout: 20_000 },
    );
  }
  return client;
}

export function describeSigner(): { configured: boolean; address?: string; error?: string } {
  const file = process.env.CONCORDIUM_WALLET_FILE;
  if (!file) return { configured: false };
  try {
    const wallet = parseWallet(readFileSync(file, "utf8"));
    const address = wallet.value.address;
    if (!address) return { configured: false, error: "Wallet export has no account address." };
    return { configured: true, address };
  } catch {
    return { configured: false, error: "Concordium wallet export could not be read." };
  }
}

export async function readConsensus() {
  const status = await getNodeClient().getConsensusStatus();
  return {
    network: concordiumNetwork(),
    node: `${process.env.CONCORDIUM_NODE_HOST ?? "grpc.testnet.concordium.com"}:${process.env.CONCORDIUM_NODE_PORT ?? "20000"}`,
    genesisBlock: String(status.genesisBlock),
    lastFinalizedBlock: String(status.lastFinalizedBlock),
    lastFinalizedBlockHeight: status.lastFinalizedBlockHeight.toString(),
    bestBlockHeight: status.bestBlockHeight.toString(),
  };
}

export async function verifyAccountMessage(
  address: string,
  message: string,
  signature: AccountTransactionSignature,
) {
  const info = await getNodeClient().getAccountInfo(AccountAddress.fromBase58(address));
  return verifyMessageSignature(message, signature, info);
}

export async function verifyFinalizedContractUpdate(expected: {
  txHash: string;
  sender: string;
  contractIndex: number;
  receiveName: string;
}): Promise<TransferCheck> {
  let status;
  try {
    status = await getNodeClient().getBlockItemStatus(TransactionHash.fromHexString(expected.txHash));
  } catch (error) {
    return {
      ok: false,
      status: "failed",
      detail: error instanceof Error ? error.message : "Node rejected the transaction lookup.",
    };
  }
  if (status.status === TransactionStatusEnum.Received || status.status === TransactionStatusEnum.Committed) {
    try {
      const finalized = await getNodeClient().waitForTransactionFinalization(
        TransactionHash.fromHexString(expected.txHash),
        60_000,
      );
      return matchContractUpdate(finalized.summary, finalized.blockHash, expected);
    } catch {
      return {
        ok: false,
        status: "submitted",
        detail: "The wallet submitted the registration. Concordium has not finalised it yet.",
      };
    }
  }
  return matchContractUpdate(status.outcome.summary, status.outcome.blockHash, expected);
}

function matchContractUpdate(
  summary: BlockItemSummary | null,
  blockHash: unknown,
  expected: { sender: string; contractIndex: number; receiveName: string },
): TransferCheck {
  if (!isKnown(summary) || summary == null) {
    return { ok: false, status: "failed", detail: "The node returned a transaction summary this SDK cannot read." };
  }
  if (summary.type !== TransactionSummaryType.AccountTransaction) {
    return { ok: false, status: "failed", detail: "The block item is not an account transaction." };
  }
  if (summary.transactionType === TransactionKindString.Failed) {
    return { ok: false, status: "failed", detail: "Concordium finalised the registration transaction as rejected." };
  }
  if (summary.transactionType !== TransactionKindString.Update) {
    return { ok: false, status: "failed", detail: `Unexpected transaction type: ${summary.transactionType}.` };
  }
  const sender = AccountAddress.toBase58(summary.sender);
  if (!AccountAddress.equals(summary.sender, AccountAddress.fromBase58(expected.sender))) {
    return { ok: false, status: "failed", detail: "Finalised sender does not match the account that prepared registration.", sender };
  }
  const updated = summary.events.find(
    (event) =>
      isKnown(event) &&
      event != null &&
      event.tag === "Updated" &&
      Number(event.address.index) === expected.contractIndex &&
      String(event.receiveName) === expected.receiveName,
  );
  if (!updated) {
    return {
      ok: false,
      status: "failed",
      detail: "Finalised update did not call the expected Agent Registry entrypoint.",
      sender,
    };
  }
  return {
    ok: true,
    status: "finalized",
    detail: "Concordium finalised the Agent Registry update from the expected account.",
    sender,
    blockHash: String(blockHash),
  };
}

export async function readAccountBalance(address: string) {
  const account = AccountAddress.fromBase58(address);
  const info = await getNodeClient().getAccountInfo(account);
  return {
    address: AccountAddress.toBase58(info.accountAddress),
    microCcd: info.accountAmount.microCcdAmount.toString(),
  };
}

export type ExpectedTransfer = {
  txHash: string;
  recipient: string;
  microCcd: bigint;
  sender: string;
  memo: string;
};

export async function verifyFinalizedTransfer(expected: ExpectedTransfer): Promise<TransferCheck> {
  let status;
  try {
    status = await getNodeClient().getBlockItemStatus(TransactionHash.fromHexString(expected.txHash));
  } catch (error) {
    return {
      ok: false,
      status: "failed",
      detail: error instanceof Error ? error.message : "Node rejected the transaction lookup.",
    };
  }
  if (status.status === TransactionStatusEnum.Received || status.status === TransactionStatusEnum.Committed) {
    try {
      const finalized = await getNodeClient().waitForTransactionFinalization(
        TransactionHash.fromHexString(expected.txHash),
        90_000,
      );
      return matchSummary(finalized.summary, finalized.blockHash, expected);
    } catch {
      return {
        ok: false,
        status: "submitted",
        detail:
          status.status === TransactionStatusEnum.Committed
            ? "Transaction is committed and is not finalised yet. Wait a few seconds, then confirm again."
            : "Transaction is in the mempool and is not finalised yet. Wait a few seconds, then confirm again.",
      };
    }
  }
  return matchSummary(status.outcome.summary, status.outcome.blockHash, expected);
}

export async function submitCcdTransfer(input: {
  recipient: string;
  microCcd: bigint;
  memo: string;
}): Promise<{ txHash: string; check: TransferCheck }> {
  const signerInfo = describeSigner();
  if (!signerInfo.configured || !signerInfo.address || !process.env.CONCORDIUM_WALLET_FILE) {
    throw new Error(signerInfo.error ?? "No Concordium wallet export is configured.");
  }
  const wallet = parseWallet(readFileSync(process.env.CONCORDIUM_WALLET_FILE, "utf8"));
  const sender = AccountAddress.fromBase58(wallet.value.address);
  const toAddress = AccountAddress.fromBase58(input.recipient);
  const nextNonce = await getNodeClient().getNextAccountNonce(sender);
  const transaction = Transaction.transfer(
    { amount: CcdAmount.fromMicroCcd(input.microCcd), toAddress },
    new DataBlob(Uint8Array.from(Buffer.from(input.memo, "utf8")).buffer),
  )
    .addMetadata({
      sender,
      nonce: nextNonce.nonce,
      expiry: TransactionExpiry.futureMinutes(10),
    })
    .build();
  const signed = await Transaction.signAndFinalize(transaction, buildAccountSigner(wallet));
  const submitted = await getNodeClient().sendTransaction(signed);
  const txHash = TransactionHash.toHexString(submitted);
  try {
    const finalized = await getNodeClient().waitForTransactionFinalization(
      TransactionHash.fromHexString(txHash),
      90_000,
    );
    const check = matchSummary(finalized.summary, finalized.blockHash, {
      txHash,
      recipient: input.recipient,
      microCcd: input.microCcd,
      sender: signerInfo.address,
      memo: input.memo,
    });
    return { txHash, check };
  } catch (error) {
    return {
      txHash,
      check: {
        ok: false,
        status: "submitted",
        detail:
          error instanceof Error
            ? `Submitted ${txHash}. Finalisation was not observed yet: ${error.message}`
            : `Submitted ${txHash}. Finalisation was not observed yet.`,
      },
    };
  }
}

function matchSummary(
  summary: BlockItemSummary | null,
  blockHash: unknown,
  expected: ExpectedTransfer,
): TransferCheck {
  if (!isKnown(summary) || summary == null) {
    return { ok: false, status: "failed", detail: "The node returned a transaction summary this SDK cannot read." };
  }
  if (summary.type !== TransactionSummaryType.AccountTransaction) {
    return { ok: false, status: "failed", detail: "The block item is not an account transaction." };
  }
  if (summary.transactionType === TransactionKindString.Failed) {
    return { ok: false, status: "failed", detail: "Concordium finalised the transaction as rejected." };
  }
  if (
    summary.transactionType !== TransactionKindString.Transfer &&
    summary.transactionType !== TransactionKindString.TransferWithMemo
  ) {
    return { ok: false, status: "failed", detail: `Unexpected transaction type: ${summary.transactionType}.` };
  }
  const sender = AccountAddress.toBase58(summary.sender);
  const recipient = AccountAddress.toBase58(summary.transfer.to);
  const micro = summary.transfer.amount.microCcdAmount;
  if (!AccountAddress.equals(summary.sender, AccountAddress.fromBase58(expected.sender))) {
    return {
      ok: false,
      status: "failed",
      detail: "Finalised sender does not match the agent wallet authorised for this payment.",
      sender,
      recipient,
      microCcd: micro.toString(),
    };
  }
  if (!AccountAddress.equals(summary.transfer.to, AccountAddress.fromBase58(expected.recipient))) {
    return {
      ok: false,
      status: "failed",
      detail: "Finalised recipient does not match the authorised payment.",
      sender,
      recipient,
      microCcd: micro.toString(),
    };
  }
  if (micro !== expected.microCcd) {
    return {
      ok: false,
      status: "failed",
      detail: `Finalised amount ${micro.toString()} microCCD does not match the authorised amount.`,
      sender,
      recipient,
      microCcd: micro.toString(),
    };
  }
  if (summary.transactionType !== TransactionKindString.TransferWithMemo) {
    return { ok: false, status: "failed", detail: "The transfer has no memo, so it cannot be bound to this payment." };
  }
  if (!memoMatches(summary.memo.memo, expected.memo)) {
    return { ok: false, status: "failed", detail: "Transfer memo does not match this AgePay payment." };
  }
  return {
    ok: true,
    status: "finalized",
    detail: "Concordium finalised the transfer and the amount, parties, and memo match the authorisation.",
    sender,
    recipient,
    microCcd: micro.toString(),
    blockHash: String(blockHash),
  };
}
