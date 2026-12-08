"use client";

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { STATUS_META } from "@/lib/constants";
import { fmtRange } from "@/lib/dates";
import { buildICS, downloadICS, googleCalendarUrl, soldierCalendarEntries, unitSpecialEntries } from "@/lib/ics";
import { Button, Sheet, StatusDot, cx } from "./ui";
import { IconDownload, IconExternal } from "./icons";

export function CalendarSheet({ open, onClose, scope }: { open: boolean; onClose: () => void; scope: "me" | "unit" }) {
  const { data, currentUser, mode, toast } = useStore();
  const [reminders, setReminders] = useState(true);
  const [onlyLeaves, setOnlyLeaves] = useState(false);
  const soldierById = useMemo(() => Object.fromEntries(data.soldiers.map((s) => [s.id, s])), [data.soldiers]);

  const entries = useMemo(() => {
    if (scope === "unit") return unitSpecialEntries(data.entries);
    if (!currentUser) return [];
    const all = soldierCalendarEntries(data.entries, currentUser.id);
    return onlyLeaves ? all.filter((e) => e.type !== "base") : all;
  }, [scope, data.entries, currentUser, onlyLeaves]);

  const calName = scope === "unit" ? `${data.settings.unit_name} · אירועים מיוחדים` : `מילואים · ${currentUser?.name ?? ""}`;

  const download = () => {
    const ics = buildICS(entries, { calendarName: calName, reminders: scope === "me" && reminders, soldierById, withNames: scope === "unit" });
    downloadICS(ics, scope === "unit" ? "miluim-unit-events.ics" : `miluim-${currentUser?.id ?? "me"}.ics`);
    toast("קובץ היומן הורד – פתח אותו כדי לייבא");
  };

  const feedPath = scope === "unit" ? "/api/calendar/unit" : `/api/calendar/${currentUser?.id}`;
  const feedUrl = typeof window !== "undefined" ? `${window.location.origin}${feedPath}${reminders ? "" : "?reminders=0"}` : "";
  const webcal = feedUrl.replace(/^https?:/, "webcal:");

  return (
    <Sheet open={open} onClose={onClose} title={scope === "unit" ? "ייצוא אירועי המחלקה" : "הוסף ליומן שלי"}>
      <div className="space-y-4">
        <p className="text-[13px] text-zinc-600">
          {scope === "unit"
            ? "כל האירועים המיוחדים והרפואיים המאושרים של חיילי המחלקה – כדי לא לפספס מבחנים, חתונות ואירועים."
            : "רק השיבוצים המאושרים שלך: יציאות, סגירות ואירועים. כולל תזכורת ב־20:00 בערב שלפני החזרה לבסיס."}
        </p>

        {scope === "me" && (
          <div className="space-y-2 rounded-xl bg-zinc-50 p-3">
            <label className="flex items-center gap-2.5 text-[13px]">
              <input type="checkbox" className="size-4 accent-zinc-900" checked={reminders} onChange={(e) => setReminders(e.target.checked)} />
              תזכורת ערב לפני חזרה לבסיס
            </label>
            <label className="flex items-center gap-2.5 text-[13px]">
              <input type="checkbox" className="size-4 accent-zinc-900" checked={onlyLeaves} onChange={(e) => setOnlyLeaves(e.target.checked)} />
              רק יציאות ואירועים (בלי ימי בסיס)
            </label>
          </div>
        )}

        <Button variant="primary" size="lg" className="w-full" onClick={download} disabled={entries.length === 0}>
          <IconDownload size={18} /> הורד קובץ ‎.ics ({entries.length} אירועים)
        </Button>
        <p className="-mt-2 text-center text-[11px] text-zinc-500">אייפון: נפתח ישירות ביומן · אנדרואיד: נפתח ב־Google Calendar / יומן המכשיר</p>

        {mode === "supabase" && (
          <div className="rounded-xl border border-zinc-200 p-3">
            <p className="text-[13px] font-semibold">סנכרון חי (מנוי ליומן)</p>
            <p className="mt-0.5 text-[12px] text-zinc-500">היומן יתעדכן אוטומטית כשהמפקד מאשר שינויים.</p>
            <div className="mt-2.5 flex gap-2">
              <a className="flex-1" href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`} target="_blank" rel="noreferrer">
                <Button className="w-full" size="sm">
                  Google Calendar <IconExternal size={13} />
                </Button>
              </a>
              <a className="flex-1" href={webcal}>
                <Button className="w-full" size="sm">
                  Apple / Outlook <IconExternal size={13} />
                </Button>
              </a>
            </div>
            <button
              className="mt-2 w-full truncate text-start text-[11px] text-indigo-600"
              dir="ltr"
              onClick={() => {
                navigator.clipboard?.writeText(feedUrl);
                toast("הקישור הועתק");
              }}
            >
              {feedUrl}
            </button>
          </div>
        )}

        <div>
          <p className="mb-2 text-[12px] font-medium text-zinc-600">או הוסף אירוע בודד ל־Google Calendar</p>
          <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
            {entries.length === 0 && <li className="px-3 py-3 text-[13px] text-zinc-500">אין אירועים מאושרים עדיין.</li>}
            {entries.map((e) => (
              <li key={e.id} className="flex items-center gap-2.5 px-3 py-2">
                <StatusDot type={e.type} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">
                    {scope === "unit" && `${soldierById[e.soldier_id]?.name} · `}
                    {e.title || STATUS_META[e.type].label}
                  </span>
                  <span className="block text-[11px] text-zinc-500">{fmtRange(e.start_date, e.end_date)}</span>
                </span>
                <a
                  href={googleCalendarUrl(e, scope === "unit" ? soldierById[e.soldier_id]?.name : undefined)}
                  target="_blank"
                  rel="noreferrer"
                  className={cx("shrink-0 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50")}
                >
                  + Google
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Sheet>
  );
}
