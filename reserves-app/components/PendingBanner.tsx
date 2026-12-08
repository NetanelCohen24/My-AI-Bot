"use client";

import { useStore } from "@/lib/store";
import { IconChevronLeft, IconHourglass } from "./icons";

export function PendingBanner({ onOpen }: { onOpen: () => void }) {
  const { isCommander, pending, currentUser } = useStore();
  if (isCommander) {
    if (pending.length === 0) return null;
    return (
      <button
        onClick={onOpen}
        className="group flex w-full items-center gap-3 rounded-2xl border border-amber-300 bg-gradient-to-l from-amber-50 to-amber-100/60 px-4 py-3 text-start shadow-xs transition active:scale-[0.99]"
      >
        <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-white shadow-sm shadow-amber-500/30">
          <IconHourglass size={20} />
          <span className="absolute -top-1.5 -left-1.5 flex size-5 items-center justify-center rounded-full bg-rose-600 text-[11px] font-bold text-white ring-2 ring-white">
            {pending.length}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold text-amber-950">
            {pending.length === 1 ? "בקשה אחת ממתינה לאישורך" : `${pending.length} בקשות ממתינות לאישורך`}
          </span>
          <span className="block text-[12px] text-amber-800/80">לחץ לסקירה, אישור או דחייה</span>
        </span>
        <IconChevronLeft className="text-amber-700 transition group-hover:-translate-x-0.5" />
      </button>
    );
  }
  const mine = pending.filter((p) => p.soldier_id === currentUser?.id).length;
  if (pending.length === 0) return null;
  return (
    <div className="flex items-center gap-2 rounded-xl border border-dashed border-amber-300 bg-amber-50/60 px-3 py-2 text-[12px] text-amber-900">
      <IconHourglass size={14} className="text-amber-600" />
      <span>
        {pending.length} בקשות פתוחות במחלקה
        {mine > 0 && <b className="font-semibold"> · {mine} שלך ממתינות לאישור</b>}
      </span>
    </div>
  );
}
