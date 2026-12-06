import type { AgentRecord } from "../types";

export type InstructionUnderstanding =
  | {
      ok: true;
      amount: number;
      amountText: string;
      recipientAgentId: string;
      recipientAddress: string;
      recipientName: string;
      category: string;
      purpose: string;
    }
  | { ok: false; reason: string };

const AMOUNT = /(\d+(?:\.\d{1,6})?)\s*ccd\b/i;
const ACCOUNT = /\b([1-9A-HJ-NP-Za-km-z]{48,60})\b/;

export function interpretPaymentInstruction(
  text: string,
  agents: readonly AgentRecord[],
): InstructionUnderstanding {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return { ok: false, reason: "Instruction is empty." };
  }
  const amountMatch = trimmed.match(AMOUNT);
  if (!amountMatch?.[1]) {
    return {
      ok: false,
      reason: "No CCD amount found. Example: Pay the data provider 5 CCD for the market report.",
    };
  }
  const amountText = amountMatch[1];
  const amount = Number(amountText);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, reason: "Amount must be greater than zero." };
  }

  const haystack = trimmed.toLowerCase();
  const addressMatch = trimmed.match(ACCOUNT);
  const named = agents.filter((agent) => {
    const labels = [agent.name, agent.id, ...(agent.aliases ?? [])]
      .map((label) => label.toLowerCase())
      .filter((label) => label.length > 2);
    return labels.some((label) => haystack.includes(label));
  });
  if (named.length > 1) {
    return { ok: false, reason: "The instruction matches more than one agent. Name one recipient." };
  }
  const recipient = named[0];
  const statedAddress = addressMatch?.[1];
  if (statedAddress && recipient?.walletAddress && recipient.walletAddress !== statedAddress) {
    return {
      ok: false,
      reason: "The account in the instruction does not match the named agent's wallet.",
    };
  }
  if (!recipient && !statedAddress) {
    return {
      ok: false,
      reason: "No recipient agent or Concordium account was found in the instruction.",
    };
  }

  const recipientAddress = statedAddress ?? recipient?.walletAddress ?? "";
  const category = /research|report|intelligence|data/i.test(trimmed) ? "research-data" : "services";
  return {
    ok: true,
    amount,
    amountText,
    recipientAgentId: recipient?.id ?? "external",
    recipientAddress,
    recipientName: recipient?.name ?? statedAddress ?? "recipient",
    category,
    purpose: trimmed,
  };
}
