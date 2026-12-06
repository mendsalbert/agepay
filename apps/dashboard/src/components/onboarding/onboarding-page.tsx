"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ConsolePage, PageHeader, Panel } from "@/components/console/ui";

const STEPS = [
  { title: "Sign in", body: "Connect the Concordium browser wallet on testnet and sign the AgePay challenge.", href: "/operate", label: "Open Operate" },
  { title: "Create an agent", body: "A research agent receives a spending permission. A data provider does not spend by default.", href: "/agents/new", label: "Create agent" },
  { title: "Register on Concordium", body: "Host the Agent Card, then sign the official registry transaction. AgePay waits for finalisation.", href: "/agents", label: "View agents" },
  { title: "Pay inside the policy", body: "The agent proposes. The policy engine authorises. The wallet signs. The node confirms.", href: "/operate", label: "Run a payment" },
];

export function OnboardingPage() {
  return (
    <ConsolePage className="max-w-2xl">
      <PageHeader eyebrow="Start" title="Set up AgePay" description="The human keeps the wallet. The agent spends only inside a permission you can revoke." />
      <ol className="space-y-4">
        {STEPS.map((step, index) => (
          <li key={step.title}>
            <Panel title={`${index + 1}. ${step.title}`} description={step.body}>
              <div className="px-5 py-4">
                <Button asChild size="sm"><Link href={step.href}>{step.label}</Link></Button>
              </div>
            </Panel>
          </li>
        ))}
      </ol>
    </ConsolePage>
  );
}
