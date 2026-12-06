"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConsolePage, Field, PageHeader, fieldClass } from "@/components/console/ui";

export function CreateAgentPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "research",
    purpose: "Purchase research from a verified provider.",
    maxPerTransaction: "5",
    maxPerDay: "20",
    maxPerMonth: "100",
    humanApprovalAbove: "3",
    recipient: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function patch(partial: Partial<typeof form>) {
    setForm((current) => ({ ...current, ...partial }));
    setError(null);
  }

  async function submit() {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/agents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        description: form.description,
        category: form.category,
        purpose: form.purpose,
        capabilities: form.category === "data-provider" ? ["research-data", "market-report"] : ["research", "agent-payments"],
        maxPerTransaction: Number(form.maxPerTransaction),
        maxPerDay: Number(form.maxPerDay),
        maxPerMonth: Number(form.maxPerMonth),
        humanApprovalAbove: Number(form.humanApprovalAbove),
        allowedRecipients: form.recipient.trim() ? [form.recipient.trim()] : [],
        allowedCategories: ["research-data"],
      }),
    });
    const json = await response.json();
    setBusy(false);
    if (!response.ok || !json.ok) {
      setError(json.error ?? "The agent could not be created.");
      return;
    }
    toast.success("Agent created. It is not on the Concordium registry until you sign registration.");
    router.push(`/agents/${json.agent.id}`);
  }

  return (
    <ConsolePage className="max-w-xl">
      <PageHeader
        eyebrow="Agents"
        title="Create an agent"
        description="This creates the AgePay record and, for a spending agent, a revocable CCD permission. Chain registration is a separate wallet signature."
      />
      <div className="space-y-5">
        <Field label="Name"><input className={fieldClass} value={form.name} onChange={(event) => patch({ name: event.target.value })} /></Field>
        <Field label="Description"><textarea className={`${fieldClass} h-24 py-3`} value={form.description} onChange={(event) => patch({ description: event.target.value })} /></Field>
        <Field label="Category">
          <select className={fieldClass} value={form.category} onChange={(event) => patch({ category: event.target.value })}>
            <option value="research">Research agent</option>
            <option value="data-provider">Data provider</option>
          </select>
        </Field>
        <Field label="Purpose"><input className={fieldClass} value={form.purpose} onChange={(event) => patch({ purpose: event.target.value })} /></Field>
        {form.category !== "data-provider" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Max per payment (CCD)"><input className={fieldClass} value={form.maxPerTransaction} onChange={(event) => patch({ maxPerTransaction: event.target.value })} /></Field>
              <Field label="Daily limit (CCD)"><input className={fieldClass} value={form.maxPerDay} onChange={(event) => patch({ maxPerDay: event.target.value })} /></Field>
              <Field label="Monthly limit (CCD)"><input className={fieldClass} value={form.maxPerMonth} onChange={(event) => patch({ maxPerMonth: event.target.value })} /></Field>
              <Field label="Human approval above (CCD)"><input className={fieldClass} value={form.humanApprovalAbove} onChange={(event) => patch({ humanApprovalAbove: event.target.value })} /></Field>
            </div>
            <Field label="Approved recipient" hint="An existing agent id or a Concordium account. Leave blank and add it later.">
              <input className={fieldClass} value={form.recipient} onChange={(event) => patch({ recipient: event.target.value })} placeholder="agent_data" />
            </Field>
          </>
        ) : null}
        {error ? <p className="text-[14px] text-danger">{error}</p> : null}
        <Button type="button" disabled={busy} onClick={() => void submit()}>{busy ? "Creating…" : "Create agent"}</Button>
      </div>
    </ConsolePage>
  );
}
