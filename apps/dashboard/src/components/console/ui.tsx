"use client";

import Link from "next/link";
import { Search, Info } from "lucide-react";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import { cn } from "@/lib/utils";
import { statusLabel, statusTone } from "@/lib/demo/labels";

export const fieldClass =
  "h-11 w-full rounded-lg border border-white/10 bg-white/[0.03] px-3.5 text-[15px] text-white outline-none placeholder:text-muted focus:border-accent/50 focus:ring-1 focus:ring-accent/20";

export function ConsolePage({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn("console-main mx-auto max-w-[var(--console-page-max)] space-y-8", className)}>{children}</div>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-6 pb-1">
      <div className="max-w-2xl space-y-2">
        <p className="text-[13px] font-medium uppercase tracking-[0.12em] text-muted">{eyebrow}</p>
        <h1 className="font-display text-[2rem] font-semibold leading-tight tracking-tight text-white sm:text-[2.125rem]">
          {title}
        </h1>
        {description ? (
          <p className="max-w-xl text-[15px] leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </div>
  );
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const tone = statusTone(status);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2.5 py-1 text-[12px] font-medium leading-none",
        tone === "ok" && "bg-emerald-400/10 text-success",
        tone === "warn" && "bg-amber-400/10 text-warning",
        tone === "danger" && "bg-red-400/10 text-danger",
        tone === "neutral" && "bg-white/5 text-muted",
        className,
      )}
    >
      {statusLabel(status)}
    </span>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-white/10 px-6 py-12 text-center">
      <p className="text-[16px] font-medium text-white">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">{body}</p>
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function Hint({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex">
      <button type="button" className="text-muted hover:text-white" aria-label={text}>
        <Info className="size-4" />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden w-60 -translate-x-1/2 rounded-lg border border-white/10 bg-[#1c1c20] px-3 py-2 text-left text-[13px] font-normal leading-relaxed text-white shadow-lg group-hover:block group-focus-within:block"
      >
        {text}
      </span>
    </span>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="flex items-center gap-1.5 text-[14px] font-medium text-white/90">
        {label}
        {hint ? <Hint text={hint} /> : null}
      </span>
      <div className="mt-2">{children}</div>
    </label>
  );
}

export function Metric({
  label,
  value,
  numeric,
  decimals = 0,
  suffix,
  hint,
  highlight,
}: {
  label: string;
  value?: string;
  numeric?: number;
  decimals?: number;
  suffix?: string;
  hint?: string;
  highlight?: boolean;
}) {
  return (
    <article className="rounded-xl border border-border bg-card px-5 py-5">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p
        className={cn(
          "mt-3 flex items-baseline gap-1.5 font-display text-[2rem] font-semibold leading-none tracking-tight",
          highlight ? "text-accent" : "text-white",
        )}
      >
        {numeric !== undefined ? (
          <AnimatedCounter value={numeric} decimals={decimals} duration={0.7} />
        ) : (
          value
        )}
        {suffix ? <span className="text-[15px] font-medium text-muted">{suffix.trim()}</span> : null}
      </p>
      {hint ? <p className="mt-3 text-[13px] leading-snug text-faint">{hint}</p> : null}
    </article>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("overflow-hidden rounded-xl border border-border bg-card", className)}>
      {title ? (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
          <div>
            <h2 className="text-[17px] font-semibold text-white">{title}</h2>
            {description ? <p className="mt-1 text-[14px] text-muted">{description}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function PanelLinkAction({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-[13px] font-medium text-muted transition-colors hover:text-white">
      {children}
    </Link>
  );
}

export function DataTable({
  children,
  className,
  minWidth = "640px",
}: {
  children: React.ReactNode;
  className?: string;
  minWidth?: string;
}) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full text-left" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

export function DataTableHead({ children }: { children: React.ReactNode }) {
  return (
    <thead className="border-b border-white/[0.06] bg-white/[0.02] text-[12px] font-medium uppercase tracking-wider text-muted">
      {children}
    </thead>
  );
}

export function DataTableTh({
  children,
  className,
  align,
}: {
  children?: React.ReactNode;
  className?: string;
  align?: "left" | "right";
}) {
  return (
    <th className={cn("px-5 py-3.5 font-medium", align === "right" && "text-right", className)}>
      {children}
    </th>
  );
}

export function DataTableRow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <tr className={cn("border-t border-white/[0.06] transition-colors hover:bg-white/[0.02]", className)}>
      {children}
    </tr>
  );
}

export function DataTableTd({
  children,
  className,
  align,
}: {
  children: React.ReactNode;
  className?: string;
  align?: "left" | "right";
}) {
  return (
    <td className={cn("px-5 py-4 text-[15px]", align === "right" && "text-right tabular-nums", className)}>
      {children}
    </td>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder,
  "aria-label": ariaLabel,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  "aria-label": string;
  className?: string;
}) {
  return (
    <div className={cn("relative max-w-md", className)}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={cn(fieldClass, "pl-10")}
      />
    </div>
  );
}

export function LimitBar({ spent, limit }: { spent: number; limit: number }) {
  const pct = limit <= 0 ? 0 : Math.min(100, (spent / limit) * 100);
  return (
    <div className="h-2 overflow-hidden rounded-full bg-white/10">
      <div
        className={cn("h-full rounded-full transition-all", pct > 85 ? "bg-warning" : "bg-accent")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="mx-auto max-w-[72rem] space-y-8">
      <div className="space-y-3">
        <div className="h-4 w-24 animate-pulse rounded-md bg-white/5" />
        <div className="h-9 w-56 animate-pulse rounded-md bg-white/5" />
        <div className="h-5 w-96 max-w-full animate-pulse rounded-md bg-white/5" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-32 animate-pulse rounded-xl bg-white/5" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-xl bg-white/5" />
    </div>
  );
}

export function AgentAvatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] font-semibold text-white/90",
        size === "sm" ? "size-8 text-[11px]" : "size-10 text-[13px]",
        className,
      )}
    >
      {initials || "A"}
    </span>
  );
}