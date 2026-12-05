"use client";

import Image from "next/image";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BadgeCheck,
  Bot,
  Receipt,
  Scale,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import { StepPlayer } from "@/components/ui/step-player";
import { cn } from "@/lib/utils";

const FLOW_STEPS = [
  { label: "Propose", duration: 3200 },
  { label: "Policy", duration: 3200 },
  { label: "Pay", duration: 3200 },
  { label: "Receipt", duration: 3200 },
] as const;

const STEP_COPY: {
  title: string;
  body: string;
  icon: LucideIcon;
  highlight: string;
}[] = [
  {
    title: "Agent proposes a payment",
    body: "Your AI agent requests funds for a task — amount, recipient and category. It never signs alone.",
    icon: Bot,
    highlight: "x402 intent",
  },
  {
    title: "Policy engine decides",
    body: "AgePay checks per-tx caps, daily limits, allowlists and expiry. Deny by default.",
    icon: Scale,
    highlight: "Deterministic",
  },
  {
    title: "Settlement executes",
    body: "Authorised payments route through Concordium / x402 adapters. Sponsored txs optional.",
    icon: Zap,
    highlight: "Testnet ready",
  },
  {
    title: "Evidence on record",
    body: "Signed receipt + explorer link. Humans and other agents can verify what happened.",
    icon: Receipt,
    highlight: "Auditable",
  },
];

export function PaymentFlowPlayground() {
  const [step, setStep] = useState(0);
  const copy = STEP_COPY[step] ?? STEP_COPY[0];
  const Icon = copy.icon;

  return (
    <motion.div
      layout
      className="relative mx-auto mt-14 max-w-6xl"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.35 }}
    >
      <article className="bento-card relative overflow-hidden p-6 md:p-8">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-40 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(252, 76, 1, 0.55) 0%, transparent 70%)",
          }}
        />

        <div className="relative grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-muted">
              Live product story
            </p>
            <h2 className="mt-3 max-w-md font-display text-3xl font-semibold leading-tight text-white md:text-4xl">
              Watch money move with guardrails
            </h2>

            <div className="mt-8">
              <StepPlayer
                steps={[...FLOW_STEPS]}
                loop
                size={18}
                className="w-full max-w-md"
                onValueChange={setStep}
                defaultPlaying
              />
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="mt-8 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5"
              >
                <div className="flex items-start gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent ring-1 ring-accent/25">
                    <Icon className="size-5" strokeWidth={1.75} />
                  </span>
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-accent">
                      Step {step + 1} · {copy.highlight}
                    </p>
                    <h3 className="mt-1 font-display text-xl font-semibold text-white">
                      {copy.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{copy.body}</p>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <PaymentFlowVisual step={step} />
        </div>
      </article>
    </motion.div>
  );
}

function PaymentFlowVisual({ step }: { step: number }) {
  return (
    <div className="relative flex min-h-[320px] flex-col justify-center">
      <motion.div
        className="relative mx-auto w-full max-w-sm"
        animate={{ scale: step === 2 ? 1.02 : 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 22 }}
      >
        <div className="animate-float-soft relative rounded-[1.75rem] border border-white/12 bg-gradient-to-b from-[#1a1a1f] to-[#0a0a0c] p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
            <div className="flex items-center gap-2">
              <Image
                src="/assets/logo/logo.png"
                alt=""
                width={32}
                height={32}
                className="rounded-lg"
                aria-hidden
              />
              <div>
                <p className="text-xs font-medium text-white">AgePay Treasury</p>
                <p className="flex items-center gap-1 text-[10px] text-muted">
                  <BadgeCheck className="h-3 w-3 text-accent" />
                  Verified by Concordium
                </p>
              </div>
            </div>
            <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-medium text-accent">
              MCP
            </span>
          </div>

          <div className="mt-4 space-y-2">
            {[
              { label: "Human owner", value: "Verified ID", on: step >= 0 },
              { label: "Delegation", value: "100 CCD / 7d", on: step >= 1 },
              { label: "Payment", value: "42 CCD → agent", on: step >= 2 },
              { label: "Receipt", value: "Signed ✓", on: step >= 3 },
            ].map((row, i) => (
              <motion.div
                key={row.label}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3 py-2 text-xs transition-colors",
                  row.on
                    ? "bg-accent/10 text-white ring-1 ring-accent/20"
                    : "bg-white/[0.02] text-muted",
                )}
                animate={
                  step === i
                    ? { boxShadow: "0 0 24px rgba(252,76,1,0.25)" }
                    : { boxShadow: "0 0 0 rgba(0,0,0,0)" }
                }
              >
                <span>{row.label}</span>
                <span className="font-mono">{row.value}</span>
              </motion.div>
            ))}
          </div>

          <div className="mt-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted">Limit left today</p>
              <AnimatedCounter
                value={step >= 2 ? 58 : 100}
                className="font-display text-3xl font-semibold text-white"
              />
              <p className="text-xs text-muted">CCD</p>
            </div>
            <PulseDot active={step === 2} />
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function PulseDot({ active }: { active: boolean }) {
  return (
    <span className="relative flex size-10 items-center justify-center">
      {active ? (
        <motion.span
          className="absolute inset-0 rounded-full bg-accent/30"
          animate={{ scale: [1, 1.35, 1], opacity: [0.6, 0, 0.6] }}
          transition={{ duration: 1.2, repeat: Infinity }}
        />
      ) : null}
      <span
        className={cn(
          "relative size-3 rounded-full",
          active ? "bg-accent" : "bg-white/20",
        )}
      />
    </span>
  );
}