"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { BrandLockup } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LINKS = [
  { label: "Home", href: "/#hero" },
  { label: "Product", href: "/#product" },
  { label: "Trust", href: "/#trust" },
  { label: "FAQ", href: "/#faq" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-[#080808]/88 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-5 sm:px-6">
        <Link href="/" className="shrink-0" onClick={() => setOpen(false)}>
          <BrandLockup markSize={26} />
        </Link>

        <nav className="hidden flex-1 items-center justify-center gap-1 lg:flex" aria-label="Marketing">
          {LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-lg px-3.5 py-2 text-[15px] text-muted transition-colors hover:bg-white/[0.04] hover:text-white"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Button asChild size="sm">
            <Link href="/dashboard">Connect wallet</Link>
          </Button>
          <button
            type="button"
            className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white lg:hidden"
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      <div className={cn("border-t border-border px-5 py-3 lg:hidden", open ? "block" : "hidden")}>
        <nav className="flex flex-col" aria-label="Marketing">
          {LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="rounded-lg px-2 py-3 text-[16px] text-white"
            >
              {item.label}
            </a>
          ))}
          <Link href="/dashboard" onClick={() => setOpen(false)} className="rounded-lg px-2 py-3 text-[16px] text-white">
            Connect wallet
          </Link>
        </nav>
      </div>
    </header>
  );
}
