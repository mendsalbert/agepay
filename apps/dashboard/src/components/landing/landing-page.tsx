"use client";

import Link from "next/link";
import {
  BadgeCheck,
  Fingerprint,
  Receipt,
  Shield,
  ShieldOff,
  type LucideIcon,
} from "lucide-react";
import { BrandLockup } from "@/components/brand-mark";
import { PaymentFlowPlayground } from "@/components/landing/payment-flow-playground";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Faq } from "@/components/ui/faq";

const FAQ_ITEMS = [
  {
    id: "what",
    question: "What is AgePay?",
    answer:
      "AgePay is a financial operating system for autonomous AI agents. Agents can request payments. You keep the keys, the limits, and the record of every action.",
  },
  {
    id: "how",
    question: "How do AI agents make payments?",
    answer:
      "An agent proposes a payment with an amount, a recipient, and a reason. AgePay checks the spending policy. If the request is inside the limits, it can settle. If it crosses a threshold, it waits for you.",
  },
  {
    id: "permission",
    question: "Can an agent spend without permission?",
    answer:
      "No. An agent only spends inside the policy you set: a maximum per transaction, a daily limit, and an approved recipient list. Anything outside that is denied or sent for approval.",
  },
  {
    id: "revoke",
    question: "Can spending limits be revoked?",
    answer:
      "Yes. You can pause an agent, pause a policy, or revoke spending permission. Revocation stops new payments. It does not require changing the model.",
  },
  {
    id: "networks",
    question: "Which networks are supported?",
    answer:
      "This demo shows Concordium as the primary rail, with Celo and Filecoin adapters represented in the workspace. Balances and payments here are simulated. Nothing is broadcast.",
  },
];

const PRODUCT = [
  {
    title: "Agent identity",
    body: "Every agent has a name, a role, and a verifiable identity before it can touch a wallet.",
    preview: <IdentityPreview />,
  },
  {
    title: "Spending permissions",
    body: "You set the ceiling, the daily limit, the approval threshold, and who the agent may pay.",
    preview: <PolicyPreview />,
  },
  {
    title: "Verifiable payments",
    body: "Each payment leaves a receipt: who asked, what was allowed, and how it was decided.",
    preview: <ReceiptPreview />,
  },
];

const TRUST: { title: string; body: string; icon: LucideIcon }[] = [
  {
    title: "Verified agent ownership",
    body: "An agent is registered to your workspace. Identity is visible before any payment is considered.",
    icon: Fingerprint,
  },
  {
    title: "Limited spending permissions",
    body: "Caps, daily limits, and recipient lists are enforced on every request. Deny is the default.",
    icon: Shield,
  },
  {
    title: "Revocable authorisation",
    body: "Pause or revoke a policy at any time. The agent keeps its task history. It loses the ability to spend.",
    icon: ShieldOff,
  },
  {
    title: "Transaction accountability",
    body: "Approvals, denials, and settled payments are written to an activity log you can inspect.",
    icon: Receipt,
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      <section id="hero" className="page-glow scroll-mt-16">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-14 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16 lg:pb-24 lg:pt-20">
          <div>
            <p className="text-[13px] font-medium uppercase tracking-[0.16em] text-muted">
              Agentic finance · accountable by design
            </p>
            <h1 className="mt-5 max-w-[14ch] font-display text-[2.75rem] font-semibold leading-[0.98] tracking-tight text-white sm:text-6xl lg:text-[4.5rem]">
              Transact with limits.
              <span className="mt-1 block text-accent">Not unlimited keys.</span>
            </h1>
            <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-muted sm:text-[17px]">
              A secure financial operating system for autonomous AI agents. Verify identities,
              delegate spending permissions, execute payments, and maintain verifiable financial records.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href="/demo">Explore the demo</Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/dashboard">Open dashboard</Link>
              </Button>
            </div>
            <p className="mt-5 text-[13px] text-faint">
              Give your AI agents the ability to pay. Never give up control of your money.
            </p>
          </div>
          <PaymentFlowPlayground />
        </div>
      </section>

      <section id="product" className="scroll-mt-16 border-t border-border px-5 py-20 sm:px-6 lg:py-24">
        <div className="mx-auto max-w-6xl">
          <p className="text-[13px] font-medium uppercase tracking-[0.16em] text-accent">Product</p>
          <h2 className="mt-3 max-w-xl font-display text-[2rem] font-semibold tracking-tight text-white sm:text-[2.5rem]">
            Autonomy, with the controls still in your hands.
          </h2>
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {PRODUCT.map((item) => (
              <article key={item.title} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
                <div className="border-b border-border bg-card-secondary p-4">{item.preview}</div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-[18px] font-semibold text-white">{item.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">{item.body}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="trust" className="scroll-mt-16 border-t border-border bg-card px-5 py-20 sm:px-6 lg:py-24">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-2xl">
            <p className="text-[13px] font-medium uppercase tracking-[0.16em] text-accent">Trust</p>
            <h2 className="mt-3 font-display text-[2rem] font-semibold tracking-tight text-white sm:text-[2.5rem]">
              Financial control stays with people.
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-muted">
              AgePay is the permission and record layer between an agent and your money. Agents can act. They cannot outrun the policy you set.
            </p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            {TRUST.map(({ title, body, icon: Icon }) => (
              <article key={title} className="rounded-2xl border border-border bg-background p-6">
                <span className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <Icon className="size-[18px]" strokeWidth={1.75} />
                </span>
                <h3 className="mt-4 text-[18px] font-semibold text-white">{title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-16 border-t border-border px-5 py-20 sm:px-6 lg:py-24">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
          <div>
            <p className="text-[13px] font-medium uppercase tracking-[0.16em] text-accent">FAQ</p>
            <h2 className="mt-3 font-display text-[2rem] font-semibold tracking-tight text-white sm:text-[2.5rem]">
              Questions, answered in the thread.
            </h2>
            <p className="mt-4 max-w-md text-[16px] leading-relaxed text-muted">
              Open a question. AgePay replies with how control, permission, and records actually work in this product.
            </p>
          </div>
          <Faq items={FAQ_ITEMS} accent="#FF6A00" className="w-full max-w-none" />
        </div>
      </section>

      <footer className="border-t border-border px-5 py-8 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <BrandLockup markSize={22} />
          <p className="text-[13px] text-faint">
            AgePay demo · Motion components from{" "}
            <a
              href="https://www.rareui.com/"
              className="text-muted underline decoration-white/20 underline-offset-4 hover:text-white"
              target="_blank"
              rel="noreferrer"
            >
              Rare UI
            </a>
            .
          </p>
        </div>
      </footer>
    </div>
  );
}

function IdentityPreview() {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[15px] font-medium text-white">Research Agent</p>
          <p className="mt-1 font-mono text-[12px] text-faint">agepay:id:research-agent-7f3a</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-400/10 px-2 py-1 text-[12px] font-medium text-success">
          <BadgeCheck className="size-3.5" />
          Verified
        </span>
      </div>
      <p className="mt-3 text-[13px] text-muted">Wallet assigned · Concordium · active</p>
    </div>
  );
}

function PolicyPreview() {
  return (
    <dl className="space-y-2.5 rounded-xl border border-border bg-card p-4 text-[14px]">
      <Row label="Maximum per transaction" value="5.00 CCD" />
      <Row label="Daily spending limit" value="20.00 CCD" />
      <Row label="Approval above" value="3.00 CCD" />
      <Row label="Approved recipients" value="4" />
    </dl>
  );
}

function ReceiptPreview() {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[13px] text-muted">AP-1842</p>
        <span className="rounded-md bg-emerald-400/10 px-2 py-1 text-[12px] font-medium text-success">Settled</span>
      </div>
      <p className="mt-3 text-[18px] font-semibold text-white">4.20 CCD</p>
      <p className="mt-1 text-[13px] text-muted">Concordium Node Services · policy check passed</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium text-white">{value}</dd>
    </div>
  );
}
