"use client";

import { useEffect, type ReactNode, type ButtonHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { STATUS_META } from "@/lib/constants";
import type { ApprovalStatus, StatusType } from "@/lib/types";
import { IconHourglass, IconX } from "./icons";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "ghost" | "danger" | "success";

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  const v: Record<Variant, string> = {
    primary: "bg-zinc-900 text-white hover:bg-zinc-800 active:bg-zinc-950 shadow-sm",
    secondary: "bg-white text-zinc-800 border border-zinc-200 hover:bg-zinc-50 active:bg-zinc-100 shadow-xs",
    ghost: "text-zinc-600 hover:bg-zinc-100 active:bg-zinc-200",
    danger: "bg-rose-600 text-white hover:bg-rose-500 active:bg-rose-700 shadow-sm",
    success: "bg-emerald-600 text-white hover:bg-emerald-500 active:bg-emerald-700 shadow-sm",
  };
  const s = { sm: "h-8 px-3 text-[13px] rounded-lg", md: "h-10 px-4 text-sm rounded-xl", lg: "h-12 px-5 text-[15px] rounded-xl" };
  return (
    <button
      className={cx(
        "inline-flex items-center justify-center gap-1.5 font-medium transition-colors disabled:opacity-40 disabled:pointer-events-none select-none",
        v[variant],
        s[size],
        className
      )}
      {...rest}
    />
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("rounded-2xl border border-zinc-200/80 bg-white shadow-xs", className)}>{children}</section>;
}

export function CardHeader({ title, icon, action, sub }: { title: string; icon?: ReactNode; action?: ReactNode; sub?: string }) {
  return (
    <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2">
      <div className="flex items-center gap-2 min-w-0">
        {icon && <span className="text-zinc-400">{icon}</span>}
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold tracking-tight text-zinc-900">{title}</h2>
          {sub && <p className="text-[11px] text-zinc-500 truncate">{sub}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

const AVATAR_COLORS = [
  "bg-indigo-100 text-indigo-700",
  "bg-teal-100 text-teal-700",
  "bg-orange-100 text-orange-700",
  "bg-fuchsia-100 text-fuchsia-700",
  "bg-lime-100 text-lime-800",
  "bg-cyan-100 text-cyan-700",
  "bg-violet-100 text-violet-700",
  "bg-pink-100 text-pink-700",
];

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "");
}

export function Avatar({ name, index = 0, size = 28 }: { name: string; index?: number; size?: number }) {
  return (
    <span
      className={cx("inline-flex shrink-0 items-center justify-center rounded-full font-semibold", AVATAR_COLORS[index % AVATAR_COLORS.length])}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initials(name)}
    </span>
  );
}

export function StatusDot({ type, className }: { type: StatusType; className?: string }) {
  return <span className={cx("inline-block size-2 rounded-full", STATUS_META[type].solid, className)} />;
}

export function StatusBadge({ type, status }: { type: StatusType; status?: ApprovalStatus }) {
  const m = STATUS_META[type];
  const pending = status === "pending";
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium",
        m.soft,
        m.text,
        pending && cx("border border-dashed", m.border)
      )}
    >
      {pending ? <IconHourglass size={11} /> : <StatusDot type={type} />}
      {m.short}
    </span>
  );
}

export function ApprovalBadge({ status }: { status: ApprovalStatus }) {
  const map = {
    approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
    pending: "bg-amber-50 text-amber-700 border-amber-300 border-dashed",
    rejected: "bg-zinc-100 text-zinc-500 border-zinc-200",
  };
  const label = { approved: "מאושר", pending: "ממתין לאישור", rejected: "נדחה" };
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium", map[status])}>
      {status === "pending" && <IconHourglass size={11} />}
      {status === "approved" && "✓"}
      {status === "rejected" && "✕"}
      {label[status]}
    </span>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
}) {
  return (
    <div className={cx("inline-flex rounded-xl bg-zinc-100 p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            "flex-1 rounded-[10px] px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-all",
            value === o.value ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-700"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-zinc-950/40 backdrop-blur-[2px] animate-fade-in" onClick={onClose} />
      <div className="relative flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl animate-sheet-up sm:rounded-3xl">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-zinc-200 sm:hidden" />
        <div className="flex items-center justify-between gap-3 border-b border-zinc-100 px-5 py-3">
          <h3 className="text-[15px] font-semibold text-zinc-900">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700" aria-label="סגור">
            <IconX size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && <div className="border-t border-zinc-100 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-medium text-zinc-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-zinc-500">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-[15px] text-zinc-900 placeholder:text-zinc-400 outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100";

export function EmptyState({ title, sub, icon }: { title: string; sub?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
      {icon && <div className="rounded-2xl bg-zinc-100 p-3 text-zinc-400">{icon}</div>}
      <p className="text-sm font-medium text-zinc-700">{title}</p>
      {sub && <p className="text-[13px] text-zinc-500">{sub}</p>}
    </div>
  );
}
