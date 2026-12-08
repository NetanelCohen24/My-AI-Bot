"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { cycleWeeks, diffDays } from "@/lib/dates";
import { Avatar, cx } from "./ui";
import { IconShield } from "./icons";
import { PinSheet } from "./PinSheet";

export function TopBar({ onAvatar }: { onAvatar: () => void }) {
  const { data, currentUser, isCommander, lockCommander, today, mode } = useStore();
  const [pinOpen, setPinOpen] = useState(false);
  const { cycle_start, cycle_end } = data.settings;
  const weeks = cycleWeeks(cycle_start, cycle_end);
  const wk = weeks.find((w) => today >= w.start && today <= w.end);
  let sub: string;
  if (today < cycle_start) sub = `הסבב מתחיל בעוד ${diffDays(today, cycle_start)} ימים`;
  else if (today > cycle_end) sub = "הסבב הסתיים";
  else sub = `שבוע ${wk?.index ?? "-"} מתוך ${weeks.length}`;
  const idx = data.soldiers.findIndex((s) => s.id === currentUser?.id);

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-[#f7f7f8]/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h1 className="truncate text-[15px] font-bold tracking-tight text-zinc-900">{data.settings.unit_name}</h1>
            {mode === "demo" && (
              <span className="rounded-md bg-zinc-200/70 px-1.5 py-px text-[10px] font-semibold text-zinc-500">DEMO</span>
            )}
          </div>
          <p className="text-[12px] text-zinc-500">{sub}</p>
        </div>

        <button
          onClick={() => (isCommander ? lockCommander() : setPinOpen(true))}
          className={cx(
            "flex h-9 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold transition active:scale-95",
            isCommander
              ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
              : "border border-zinc-200 bg-white text-zinc-700 shadow-xs"
          )}
          aria-label={isCommander ? "יציאה ממצב מפקד" : "כניסה למצב מפקד"}
        >
          <IconShield size={16} />
          {isCommander ? "מפקד ✓" : "מפקד"}
        </button>

        {currentUser && (
          <button onClick={onAvatar} aria-label="הפרופיל שלי" className="rounded-full ring-2 ring-white">
            <Avatar name={currentUser.name} index={idx} size={34} />
          </button>
        )}
      </div>
      {pinOpen && <PinSheet open onClose={() => setPinOpen(false)} />}
    </header>
  );
}
