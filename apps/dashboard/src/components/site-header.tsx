"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandLockup } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { GooeyNav } from "@/components/ui/gooey-nav";
import { cn } from "@/lib/utils";

const MARKETING_NAV = [
  { label: "Home", href: "/#hero" },
  { label: "Product", href: "/#how-it-works" },
  { label: "Trust", href: "/#trust" },
  { label: "FAQ", href: "/#faq" },
];

const APP_NAV = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Demo", href: "/demo" },
  { label: "Docs", href: "/#how-it-works" },
];

export function SiteHeader({
  floating = true,
}: {
  floating?: boolean;
}) {
  const pathname = usePathname();
  const onMarketing = pathname === "/";
  const items = onMarketing ? MARKETING_NAV : APP_NAV;

  return (
    <div
      className={cn(
        "z-50 flex justify-center",
        floating ? "pointer-events-none fixed inset-x-0 top-4" : "sticky top-0 py-4",
      )}
    >
      <div className="pointer-events-auto grid w-full max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="glass-panel inline-flex h-12 items-center justify-self-start rounded-full px-3.5 pr-4"
        >
          <BrandLockup markSize={26} textClassName="text-sm" />
        </Link>

        <div className="glass-panel hidden h-12 items-center rounded-full px-2 md:flex">
          <GooeyNav
            items={items}
            size="sm"
            activeColor="#FC4C01"
            activeLabelColor="#ffffff"
            className="justify-center"
          />
        </div>

        <div className="glass-panel col-start-3 flex h-12 items-center gap-1.5 justify-self-end rounded-full px-2">
          {onMarketing ? (
            <>
              <Button asChild size="sm" variant="ghost" className="hidden sm:inline-flex">
                <Link href="/dashboard">Dashboard</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/demo">Run demo</Link>
              </Button>
            </>
          ) : (
            <Button asChild size="sm" variant="secondary">
              <Link href="/demo">Hackathon demo</Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}