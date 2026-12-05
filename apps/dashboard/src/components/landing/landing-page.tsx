"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  CircleDollarSign,
  Fingerprint,
  Receipt,
  Shield,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { BrandLockup, BrandWordmark } from "@/components/brand-mark";
import { PaymentFlowPlayground } from "@/components/landing/payment-flow-playground";
import { SiteHeader } from "@/components/site-header";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import { Button } from "@/components/ui/button";
import { Faq } from "@/components/ui/faq";
import { Folder } from "@/components/ui/folder-component";
import { GridReveal } from "@/components/ui/grid-reveal";
import { ScrollProgress } from "@/components/ui/scroll-progress";
import { StepPlayer } from "@/components/ui/step-player";

const FluidOrb = dynamic(() => import("@/components/ui/fluid-orb"), {
  ssr: false,
  loading: () => (
    <div className="size-[240px] rounded-full bg-accent/20" aria-hidden />
  ),
});

const SCROLL_SECTIONS = [
  { id: "hero", label: "Overview" },
  { id: "how-it-works", label: "Flow" },
  { id: "trust", label: "Platform" },
  { id: "faq", label: "FAQ" },
];

const PILLARS: { title: string; body: string; icon: LucideIcon }[] = [
  {
    title: "Agent wallets",
    body: "Controlled accounts for autonomous agents — separate from human custody.",
    icon: Wallet,
  },
  {
    title: "Controlled spending",
    body: "Deterministic policy engine approves or denies every payment request.",
    icon: Shield,
  },
  {
    title: "Trust engine",
    body: "Identity, permissions and verification badges before money moves.",
    icon: Fingerprint,
  },
  {
    title: "Agent payments",
    body: "Pay and get paid over x402 and chain adapters without unlimited authority.",
    icon: CircleDollarSign,
  },
  {
    title: "Audit engine",
    body: "Verifiable receipts and explorer links for accountable autonomous finance.",
    icon: Receipt,
  },
  {
    title: "Agent runtime",
    body: "AI proposes transactions — AgePay authorises and executes them.",
    icon: Bot,
  },
];

const FAQ_ITEMS = [
  {
    id: "keys",
    question: "Does the AI agent hold the private keys?",
    answer:
      "No. AgePay separates reasoning from authorisation. Agents propose; the policy engine and custody layer execute.",
  },
  {
    id: "concordium",
    question: "What is Verified by Concordium?",
    answer:
      "A registered agent linked to a verified human identity — core to the Trusted Agents hackathon and accountable payments.",
  },
  {
    id: "locks",
    question: "Are limits on-chain Protocol-Level Locks?",
    answer:
      "Not in this MVP. Spending ceilings are enforced in AgePay's policy engine until Concordium ships protocol-level locks.",
  },
  {
    id: "grants",
    question: "Is this one product or five prototypes?",
    answer:
      "One AgePay spine — policy, payments, receipts — with adapters for Concordium, Filecoin UCAN, Celo, Circle, and more.",
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <SiteHeader />
      <ScrollProgress sections={SCROLL_SECTIONS} className="fixed bottom-6 right-6 z-50" />

      <section id="hero" className="page-glow relative px-6 pb-16 pt-28 md:pt-36">
        <div className="watermark-mark">
          <Image
            src="/assets/logo/logo.png"
            alt=""
            width={420}
            height={420}
            className="opacity-90"
            aria-hidden
            priority
          />
        </div>

        <div className="relative mx-auto flex max-w-4xl flex-col items-center text-center">
          <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-muted backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Agentic finance · accountable by design
          </div>

          <div className="animate-fade-up-delay mt-8">
            <BrandWordmark height={56} className="mx-auto md:h-[72px]" />
          </div>

          <h1 className="animate-fade-up-delay mt-6 font-display text-4xl font-semibold leading-[1.02] tracking-tight text-white sm:text-5xl md:text-6xl">
            Transact with limits.
            <span className="block text-accent">Not unlimited keys.</span>
          </h1>

          <p className="animate-fade-up-delay-2 mt-6 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            A secure financial OS for autonomous AI agents — verify humans, delegate
            spending, execute x402 payments, and produce verifiable receipts on Concordium
            testnet and beyond.
          </p>

          <div className="animate-fade-up-delay-2 mt-9 flex w-full flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/demo">
                Run Concordium demo
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/dashboard">Open dashboard</Link>
            </Button>
          </div>
        </div>

        <PaymentFlowPlayground />

        <div className="relative mx-auto mt-10 grid max-w-6xl gap-4 md:grid-cols-[1.1fr_0.9fr]">
          <BentoSeparationCard />
          <div className="grid gap-4">
            <div className="bento-card-light flex items-center justify-between p-5">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[#868593]">
                  Core subsystems
                </p>
                <AnimatedCounter
                  value={6}
                  className="mt-1 font-display text-5xl font-semibold text-[#111113]"
                />
              </div>
              <Folder color="black" size="sm" />
            </div>
            <div className="bento-card p-5">
              <p className="text-xs uppercase tracking-[0.16em] text-muted">
                Hackathon path
              </p>
              <div className="mt-4">
                <StepPlayer
                  steps={[
                    { label: "ID", duration: 1600 },
                    { label: "MCP", duration: 1600 },
                    { label: "x402", duration: 1600 },
                  ]}
                  loop
                  size={14}
                  className="w-full"
                  defaultPlaying
                />
              </div>
              <p className="mt-4 text-sm text-muted">
                Concordium Trusted Agents — demo ready for Dec 9 submission.
              </p>
            </div>
            <a
              href="#trust"
              className="bento-card flex items-center justify-between bg-accent p-5 text-white transition-transform hover:-translate-y-0.5"
            >
              <div>
                <p className="text-sm font-medium">Explore the platform</p>
                <p className="mt-1 text-sm text-white/80">Six pillars of agentic finance</p>
              </div>
              <ArrowUpRight className="h-5 w-5" />
            </a>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="px-6 py-24">
        <SignalSection />
      </section>

      <section id="trust" className="page-glow-soft border-y border-white/[0.06] px-6 py-24">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-accent">
                Brand
              </p>
              <h2 className="mt-4 font-display text-4xl font-semibold text-white md:text-5xl">
                One infrastructure layer for every grant track.
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted">
                The same policy engine powers Concordium accountability, Filecoin UCAN
                receipts, Celo on-chain guards, and Circle Arc settlement — without five
                separate wallet products.
              </p>
            </div>
            <GridReveal
              src="/assets/logo/logo.png"
              alt="AgePay mark"
              aspect={1}
              caption="AgePay · secure agent payments"
              className="w-full max-w-md justify-self-center lg:justify-self-end"
            />
          </div>

          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PILLARS.map(({ title, body, icon: Icon }) => (
              <PillarCard key={title} title={title} body={body} icon={Icon} />
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="px-6 py-24">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-accent">
              FAQ
            </p>
            <h2 className="mt-4 font-display text-4xl font-semibold text-white md:text-5xl">
              Questions, answered like a thread.
            </h2>
          </div>
          <Faq items={FAQ_ITEMS} accent="#FC4C01" className="w-full" />
        </div>
      </section>

      <footer className="border-t border-white/8 px-6 py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 text-sm text-muted md:flex-row md:items-center md:justify-between">
          <BrandLockup markSize={24} textClassName="text-sm" />
          <p>
            AgePay MVP · Motion components from{" "}
            <a
              href="https://www.rareui.com/"
              className="text-white underline decoration-white/20 underline-offset-4 hover:decoration-accent"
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

function SignalSection() {
  return (
      <div className="mx-auto max-w-6xl">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-accent">
          Signal chain
        </p>
        <h2 className="mt-4 max-w-2xl font-display text-4xl font-semibold text-white md:text-5xl">
          AI proposes. Policy authorises. Chain records.
        </h2>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {[
            {
              step: "01",
              title: "Verify & register",
              body: "Concordium identity, agent registry, MCP discovery for counterparty trust.",
            },
            {
              step: "02",
              title: "Delegate authority",
              body: "Ceilings, recipients, categories, expiry — revocable without touching model weights.",
            },
            {
              step: "03",
              title: "Pay with proof",
              body: "x402 execution, explorer evidence, signed receipts for auditors and other agents.",
            },
          ].map((item) => (
            <div key={item.step} className="bento-card p-6">
              <p className="text-sm text-accent">{item.step}</p>
              <h3 className="mt-3 font-display text-2xl font-semibold text-white">{item.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted">{item.body}</p>
            </div>
          ))}
        </div>
      </div>
  );
}

function BentoSeparationCard() {
  return (
    <div className="bento-card relative overflow-hidden p-6 md:min-h-[360px]">
      <div className="absolute -right-10 top-8 opacity-80">
        <FluidOrb size={240} color="#FC4C01" />
      </div>
      <div className="relative z-10 flex h-full flex-col justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted">Separation of powers</p>
          <h2 className="mt-3 max-w-sm font-display text-3xl font-semibold text-white">
            The model never becomes the bank.
          </h2>
          <p className="mt-4 max-w-md text-sm text-muted">
            AgePay keeps reasoning and settlement in separate lanes — the same architecture
            grant reviewers expect for accountable autonomous finance.
          </p>
        </div>
        <Button asChild variant="secondary" className="mt-8 w-fit">
          <Link href="/demo">
            See the flow live
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

function PillarCard({
  title,
  body,
  icon: Icon,
}: {
  title: string;
  body: string;
  icon: LucideIcon;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 transition-colors hover:border-white/15 hover:bg-white/[0.04]">
      <span className="flex size-10 items-center justify-center rounded-xl bg-white/[0.04] text-accent ring-1 ring-white/10">
        <Icon className="size-[18px]" strokeWidth={1.75} />
      </span>
      <h3 className="mt-4 font-display text-lg font-semibold text-white">{title}</h3>
      <p className="mt-2 text-sm text-muted">{body}</p>
    </div>
  );
}
