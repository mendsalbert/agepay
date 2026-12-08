"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  Bell,
  Bot,
  CheckCheck,
  Cpu,
  Globe,
  LayoutDashboard,
  Menu,
  ScrollText,
  Settings,
  Shield,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { BrandLockup } from "@/components/brand-mark";
import { PageSkeleton } from "@/components/console/ui";
import { useLiveWorkspace } from "@/lib/live/use-workspace";
import { disconnectWallet } from "@/lib/wallet/concordium";
import { cn, shortAddress } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Workspace",
    items: [
      { href: "/operate", label: "Operate", icon: Cpu },
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/agents", label: "Agents", icon: Bot },
      { href: "/discover", label: "Discovery", icon: Globe },
      { href: "/wallets", label: "Accounts", icon: Wallet },
    ],
  },
  {
    label: "Financial control",
    items: [
      { href: "/policies", label: "Spending policies", icon: Shield },
      { href: "/approvals", label: "Approvals", icon: CheckCheck },
      { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
    ],
  },
  {
    label: "Transparency",
    items: [{ href: "/activity", label: "Activity logs", icon: ScrollText }],
  },
  {
    label: "Preferences",
    items: [{ href: "/settings", label: "Settings", icon: Settings }],
  },
];

function active(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { data } = useLiveWorkspace();
  const account = data?.humans.find((human) => human.concordiumAccount)?.concordiumAccount;

  useEffect(() => {
    setOpen(false);
    setNotesOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    setReady(true);
  }, []);

  const pending = data?.payments.filter((item) => item.status === "awaiting_approval").length ?? 0;
  const events = data?.events.slice(0, 6) ?? [];
  const [disconnecting, setDisconnecting] = useState(false);

  const title = pageTitle(pathname);

  async function disconnect() {
    if (disconnecting) return;
    setDisconnecting(true);
    setProfileOpen(false);
    try {
      const result = await disconnectWallet();
      toast.success(result.note);
      window.location.assign("/");
    } catch (cause) {
      setDisconnecting(false);
      toast.error(cause instanceof Error ? cause.message : "Could not disconnect.");
    }
  }

  return (
    <div className="min-h-screen bg-background text-white">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-border bg-card lg:flex">
        <Sidebar pending={pending} pathname={pathname} />
      </aside>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" className="absolute inset-0 bg-black/70" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[min(100%,292px)] flex-col border-r border-border bg-card">
            <div className="flex justify-end px-3 pt-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white"
                aria-label="Close menu"
              >
                <X className="size-5" />
              </button>
            </div>
            <Sidebar pending={pending} pathname={pathname} />
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <button
            type="button"
            className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>

          <p className="min-w-0 flex-1 truncate text-[15px] font-medium text-white lg:flex-none">{title}</p>

          <p className="min-w-0 lg:ml-auto truncate text-[13px] text-muted">{account ? shortAddress(account) : "Not signed in"}</p>

          <div className="flex items-center gap-2">
            <span
              className="hidden items-center gap-2 rounded-lg border border-white/10 px-3 py-1.5 text-[13px] text-muted md:inline-flex"
              title="Concordium testnet"
            >
              <span className="size-2 rounded-full bg-success" />
              Testnet
            </span>

            <div className="relative">
              <button
                type="button"
                className="relative rounded-lg p-2.5 text-muted hover:bg-white/5 hover:text-white"
                aria-label="Notifications"
                aria-expanded={notesOpen}
                onClick={() => {
                  setNotesOpen((value) => !value);
                  setProfileOpen(false);
                }}
              >
                <Bell className="size-[18px]" />
                {events.length > 0 ? <span className="absolute right-2 top-2 size-2 rounded-full bg-accent" /> : null}
              </button>
              {notesOpen ? (
                <div className="absolute right-0 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card-elevated p-2 shadow-xl">
                  <div className="flex items-center justify-between px-2 py-2">
                    <p className="text-[14px] font-medium text-white">Notifications</p>
                    <Link href="/activity" className="text-[13px] text-muted hover:text-white">Audit trail</Link>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {events.length === 0 ? (
                      <p className="px-2 py-8 text-center text-[14px] text-muted">No events yet.</p>
                    ) : (
                      events.map((event) => (
                        <Link key={event.id} href="/activity" className="block rounded-lg px-3 py-2.5 hover:bg-white/5">
                          <p className="text-[15px] text-white">{event.type}</p>
                          <p className="mt-1 text-[13px] text-muted">{event.at}</p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="relative">
              <button
                type="button"
                className="flex items-center gap-2.5 rounded-lg border border-white/10 py-1 pl-1 pr-3 hover:bg-white/5"
                aria-expanded={profileOpen}
                onClick={() => {
                  setProfileOpen((value) => !value);
                  setNotesOpen(false);
                }}
              >
                  <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-[12px] font-semibold text-white">
                  A
                </span>
                <span className="hidden text-[14px] text-white sm:inline">Owner</span>
              </button>
              {profileOpen ? (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-border bg-card-elevated p-2 text-[15px] shadow-xl">
                  <p className="px-3 py-2 text-[13px] text-muted">{account ? shortAddress(account) : "Wallet not signed in"}</p>
                  <Link href="/settings" className="block rounded-lg px-3 py-2.5 hover:bg-white/5">
                    Settings
                  </Link>
                  <Link href="/" className="block rounded-lg px-3 py-2.5 hover:bg-white/5">
                    Marketing site
                  </Link>
                  <Link href="/demo" className="block rounded-lg px-3 py-2.5 hover:bg-white/5">
                    Hackathon demo
                  </Link>
                  <button
                    type="button"
                    disabled={disconnecting}
                    onClick={() => void disconnect()}
                    className="block w-full rounded-lg px-3 py-2.5 text-left text-danger hover:bg-white/5 disabled:opacity-60"
                  >
                    {disconnecting ? "Disconnecting…" : "Disconnect wallet"}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="console-main px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-10">
          {ready ? children : <PageSkeleton />}
        </main>
      </div>
    </div>
  );
}

function pageTitle(pathname: string) {
  const routes: [string, string][] = [
    ["/operate", "Operate"],
    ["/agents/new", "Register agent"],
    ["/onboarding", "New workspace"],
    ["/dashboard", "Overview"],
    ["/discover", "Discovery"],
    ["/agents", "Agents"],
    ["/wallets", "Accounts"],
    ["/policies", "Spending policies"],
    ["/approvals", "Approvals"],
    ["/transactions", "Transactions"],
    ["/activity", "Activity logs"],
    ["/settings", "Settings"],
  ];
  return routes.find(([href]) => pathname === href || pathname.startsWith(`${href}/`))?.[1] ?? "AgePay";
}

function Sidebar({ pathname, pending }: { pathname: string; pending: number }) {
  return (
    <>
      <div className="px-5 py-5">
        <Link href="/dashboard" className="inline-flex">
          <BrandLockup markSize={24} />
        </Link>
      </div>
      <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 pb-4" aria-label="Product">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted/80">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const on = active(pathname, item.href);
                const badge = item.href === "/approvals" && pending > 0 ? pending : null;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={on ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-[15px] transition-colors",
                        on
                          ? "bg-white/[0.06] font-medium text-white"
                          : "text-muted hover:bg-white/[0.04] hover:text-white",
                      )}
                    >
                      <Icon
                        className={cn("size-[18px] shrink-0", on && "text-accent")}
                        strokeWidth={on ? 2 : 1.75}
                      />
                      <span className="flex-1">{item.label}</span>
                      {badge !== null ? (
                        <span className="rounded-md bg-accent px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                          {badge}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="space-y-2 border-t border-white/[0.06] p-4">
        <Link
          href="/onboarding"
          className="block rounded-lg px-2.5 py-2.5 text-[15px] text-muted hover:bg-white/[0.04] hover:text-white"
        >
          New workspace
        </Link>
        <p className="px-2.5 text-[12px] leading-relaxed text-muted">Payments settle only after Concordium testnet finalises them.</p>
      </div>
    </>
  );
}