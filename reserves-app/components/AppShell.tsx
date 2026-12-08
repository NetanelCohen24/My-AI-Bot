"use client";

import { useCallback, useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import type { Entry } from "@/lib/types";
import { TopBar } from "./TopBar";
import { PendingBanner } from "./PendingBanner";
import { Dashboard } from "./Dashboard";
import { Board } from "./Board";
import { RequestsView } from "./RequestsView";
import { SettingsView } from "./SettingsView";
import { UserPicker } from "./UserPicker";
import { EntryForm, type EntryFormInit } from "./EntryForm";
import { ApprovalsSheet } from "./ApprovalsSheet";
import { DaySheet } from "./DaySheet";
import { CalendarSheet } from "./CalendarSheet";
import { PinSheet } from "./PinSheet";
import { cx } from "./ui";
import { IconGrid, IconHome, IconInbox, IconPlus, IconSettings } from "./icons";

type Tab = "home" | "board" | "requests" | "settings";

export function AppShell() {
  const { ready, currentUser, error, toasts, pending, isCommander } = useStore();
  const [tab, setTab] = useState<Tab>("home");
  const [form, setForm] = useState<{ open: boolean; n: number; init: EntryFormInit }>({ open: false, n: 0, init: {} });
  const [approvals, setApprovals] = useState(false);
  const [day, setDay] = useState<{ soldierId: string; date: string } | null>(null);
  const [cal, setCal] = useState<"me" | "unit" | null>(null);
  const [pin, setPin] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  const openForm = useCallback((init: EntryFormInit) => setForm((f) => ({ open: true, n: f.n + 1, init })), []);
  const onEdit = useCallback((e: Entry) => {
    setApprovals(false);
    setForm((f) => ({ open: true, n: f.n + 1, init: { editing: e } }));
  }, []);
  const onCell = useCallback((soldierId: string, date: string) => setDay({ soldierId, date }), []);

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900" />
      </div>
    );
  }

  if (!currentUser) return <UserPicker />;

  const myPending = pending.filter((p) => p.soldier_id === currentUser.id).length;
  const tabs: { id: Tab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "home", label: "תמונת מצב", icon: <IconHome size={21} /> },
    { id: "board", label: "לוח סבב", icon: <IconGrid size={21} /> },
    { id: "requests", label: "בקשות", icon: <IconInbox size={21} />, badge: isCommander ? pending.length : myPending },
    { id: "settings", label: "הגדרות", icon: <IconSettings size={21} /> },
  ];

  return (
    <div className="min-h-dvh pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
      <TopBar onAvatar={() => setTab("settings")} />

      <main className="mx-auto max-w-3xl space-y-3 px-4 pt-3">
        {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] text-rose-700">שגיאת חיבור: {error}</div>}
        <PendingBanner onOpen={() => setApprovals(true)} />
        {tab === "home" && <Dashboard onCalendar={() => setCal("me")} onCell={onCell} />}
        {tab === "board" && <Board onCell={onCell} />}
        {tab === "requests" && <RequestsView onEdit={onEdit} />}
        {tab === "settings" && <SettingsView onCalendar={() => setCal("me")} onUnitCalendar={() => setCal("unit")} onPin={() => setPin(true)} />}
      </main>

      {/* FAB */}
      <button
        onClick={() => openForm({})}
        className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-4 z-30 flex h-12 items-center gap-1.5 rounded-2xl bg-zinc-900 ps-3.5 pe-4 text-[14px] font-semibold text-white shadow-lg shadow-zinc-900/25 transition active:scale-95 sm:left-[max(1rem,calc(50%-24rem+1rem))]"
      >
        <IconPlus size={18} /> הוסף שיבוץ / אירוע
      </button>

      {/* Bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200/80 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
        <div className="mx-auto grid h-16 max-w-3xl grid-cols-4">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cx("relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition", tab === t.id ? "text-zinc-900" : "text-zinc-400")}
            >
              <span className="relative">
                {t.icon}
                {!!t.badge && (
                  <span className="absolute -top-1.5 -left-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                    {t.badge}
                  </span>
                )}
              </span>
              {t.label}
              {tab === t.id && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-zinc-900" />}
            </button>
          ))}
        </div>
      </nav>

      {/* Sheets */}
      {form.open && <EntryForm key={form.n} open init={form.init} onClose={() => setForm((f) => ({ ...f, open: false }))} />}
      <ApprovalsSheet open={approvals} onClose={() => setApprovals(false)} onEdit={onEdit} />
      <DaySheet target={day} onClose={() => setDay(null)} onOpenForm={openForm} />
      <CalendarSheet open={cal !== null} scope={cal ?? "me"} onClose={() => setCal(null)} />
      {pin && <PinSheet open onClose={() => setPin(false)} />}

      {/* Toasts */}
      <div className="pointer-events-none fixed inset-x-0 top-[calc(3.75rem+env(safe-area-inset-top))] z-[60] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cx(
              "animate-toast-in rounded-xl px-4 py-2.5 text-[13px] font-medium shadow-lg",
              t.tone === "err" ? "bg-rose-600 text-white" : t.tone === "info" ? "bg-white text-zinc-800" : "bg-zinc-900 text-white"
            )}
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
