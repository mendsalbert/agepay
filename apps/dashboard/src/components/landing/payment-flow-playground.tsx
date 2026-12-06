"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BadgeCheck, Receipt } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { StepPlayer } from "@/components/ui/step-player";
import { cn } from "@/lib/utils";

const FLOW_STEPS = [
  { label: "Request", duration: 2800 },
  { label: "Policy", duration: 2800 },
  { label: "Approve", duration: 2800 },
  { label: "Receipt", duration: 2800 },
] as const;

const STEPS = [
  {
    kicker: "Payment request",
    title: "Research Agent asks to pay",
    body: "4.20 CCD to Concordium Node Services for a dataset query. The agent proposes the payment. It does not hold the keys.",
    status: "Awaiting policy",
    tone: "warn" as const,
  },
  {
    kicker: "Spending policy",
    title: "AgePay checks the limits",
    body: "Maximum 5.00 CCD per transaction. Daily limit 20.00 CCD. Approval is required above 3.00 CCD. The request is inside the cap, and it still needs a person.",
    status: "Approval required",
    tone: "warn" as const,
  },
  {
    kicker: "Human decision",
    title: "The payment is approved",
    body: "You approve this one request. The agent can finish the task. The daily allowance and recipient list stay in place.",
    status: "Approved",
    tone: "ok" as const,
  },
  {
    kicker: "Verifiable record",
    title: "A receipt is written",
    body: "Demo receipt AP-2041 records the agent, the amount, the policy check, and your approval. Nothing was broadcast to a network.",
    status: "Recorded",
    tone: "ok" as const,
  },
];

export function PaymentFlowPlayground() {
  const [step, setStep] = useState(0);
  const reduced = useReducedMotion();
  const copy = STEPS[step] ?? STEPS[0];

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_24px_80px_-32px_rgba(0,0,0,0.8)]">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex items-center gap-3">
          <BrandMark size={28} />
          <div>
            <p className="text-[15px] font-medium text-white">Research Agent</p>
            <p className="text-[13px] text-muted">Northwind Labs · demo</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-400/10 px-2.5 py-1 text-[12px] font-medium text-success">
          <BadgeCheck className="size-3.5" />
          Verified
        </span>
      </div>

      <div className="grid gap-px bg-border sm:grid-cols-3">
        <Stat label="Amount" value="4.20 CCD" />
        <Stat label="Recipient" value="Node Services" />
        <Stat label="Policy" value="5 / 20 CCD" />
      </div>

      <div className="px-5 py-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
          >
            <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-accent">{copy.kicker}</p>
            <h3 className="mt-2 text-[19px] font-semibold tracking-tight text-white">{copy.title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">{copy.body}</p>
          </motion.div>
        </AnimatePresence>

        <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-border bg-card-secondary px-4 py-3">
          <div className="flex items-center gap-2 text-[14px] text-white">
            <Receipt className="size-4 text-muted" />
            {step === 3 ? "Receipt AP-2041" : "No receipt yet"}
          </div>
          <span
            className={cn(
              "rounded-md px-2.5 py-1 text-[12px] font-medium",
              copy.tone === "ok" ? "bg-emerald-400/10 text-success" : "bg-amber-400/10 text-warning",
            )}
          >
            {copy.status}
          </span>
        </div>

        <p className="mt-3 text-[12px] text-faint">Simulated demo activity. No funds move.</p>

        <div className="mt-5">
          <StepPlayer
            steps={[...FLOW_STEPS]}
            loop
            size={15}
            className="w-full"
            onValueChange={setStep}
            defaultPlaying
          />
        </div>
      </div>
    </article>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card px-5 py-4">
      <p className="text-[12px] uppercase tracking-[0.12em] text-faint">{label}</p>
      <p className="mt-1 text-[15px] font-medium text-white">{value}</p>
    </div>
  );
}
