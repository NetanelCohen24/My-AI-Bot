"use client";

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { STATUS_META } from "@/lib/constants";
import { addDays, clampDate, diffDays, fmtShort, rangeDays, upcomingWeekend } from "@/lib/dates";
import type { Entry, StatusType } from "@/lib/types";
import { Button, Field, Sheet, cx, inputCls } from "./ui";
import { IconAlert, IconHourglass } from "./icons";

export interface EntryFormInit {
  soldierId?: string;
  start?: string;
  end?: string;
  type?: StatusType;
  editing?: Entry;
}

const TYPE_OPTIONS: { type: StatusType; title: string; desc: string }[] = [
  { type: "home", title: "בקשת יציאה", desc: "יציאה הביתה / חופשה" },
  { type: "base", title: "הצעת סגירה", desc: "אני מציע לסגור / להישאר" },
  { type: "special", title: "אירוע מיוחד", desc: "חתונה, מבחן, אירוע משפחתי" },
  { type: "medical", title: "בלת״ם / רפואי", desc: "תור לרופא, גימלים, חירום" },
];

export function EntryForm({ open, onClose, init }: { open: boolean; onClose: () => void; init: EntryFormInit }) {
  const { data, grid, currentUser, isCommander, createEntry, updateEntry, toast, today } = useStore();
  const { cycle_start, cycle_end } = data.settings;
  const editing = init.editing;

  const defaultStart = clampDate(today < cycle_start ? cycle_start : addDays(today, 1), cycle_start, cycle_end);
  // The parent remounts this component (via `key`) each time it opens, so initial state comes from props.
  const [soldierId, setSoldierId] = useState(
    () => editing?.soldier_id ?? init.soldierId ?? currentUser?.id ?? data.soldiers[0]?.id ?? ""
  );
  const [type, setType] = useState<StatusType>(() => editing?.type ?? init.type ?? "home");
  const [start, setStart] = useState(() => editing?.start_date ?? init.start ?? defaultStart);
  const [end, setEnd] = useState(() => editing?.end_date ?? init.end ?? init.start ?? defaultStart);
  const [title, setTitle] = useState(editing?.title ?? "");
  const [note, setNote] = useState(editing?.note ?? "");
  const [approveNow, setApproveNow] = useState(true);
  const [busy, setBusy] = useState(false);

  const valid = soldierId && start && end && start <= end && (type !== "special" || title.trim().length > 0);
  const days = start && end && start <= end ? diffDays(start, end) + 1 : 0;

  // Conflict hints: how many others are at base on each day if this is approved
  const warnings = useMemo(() => {
    if (!valid) return [] as string[];
    const out: string[] = [];
    const range = rangeDays(start, end).filter((d) => d >= cycle_start && d <= cycle_end);
    const minBase = Math.ceil(data.soldiers.length / 3);
    if (type !== "base") {
      const tight = range.filter((d) => {
        const others = data.soldiers.filter((s) => s.id !== soldierId && grid[s.id]?.[d]?.type === "base").length;
        return others < minBase;
      });
      if (tight.length)
        out.push(`בימים ${tight.slice(0, 3).map(fmtShort).join(", ")}${tight.length > 3 ? "…" : ""} יישארו פחות מ־${minBase} חיילים בבסיס`);
    }
    const otherPending = data.entries.filter(
      (e) => e.status === "pending" && e.id !== editing?.id && e.start_date <= end && e.end_date >= start
    );
    if (otherPending.length) {
      const names = [...new Set(otherPending.map((e) => data.soldiers.find((s) => s.id === e.soldier_id)?.name).filter(Boolean))];
      out.push(`יש ${otherPending.length} בקשות פתוחות חופפות (${names.join(", ")})`);
    }
    return out;
  }, [valid, start, end, type, soldierId, data, grid, cycle_start, cycle_end, editing?.id]);

  const submit = async () => {
    if (!valid || !currentUser) return;
    setBusy(true);
    const isMineAsSoldier = !isCommander;
    const status = isCommander ? (approveNow ? "approved" : "pending") : "pending";
    const payload = {
      soldier_id: soldierId,
      type,
      start_date: start,
      end_date: end,
      title: title.trim(),
      note: note.trim(),
    };
    if (editing) {
      await updateEntry(editing.id, { ...payload, ...(isMineAsSoldier ? { status: "pending" as const } : { status }) });
      toast(isMineAsSoldier ? "הבקשה עודכנה ונשלחה מחדש לאישור" : "השיבוץ עודכן");
    } else {
      const res = await createEntry({
        ...payload,
        status,
        commander_note: "",
        created_by: isCommander ? "commander" : currentUser.id,
      });
      if (res) toast(status === "pending" ? "נשלח לאישור המפקד ⏳" : "השיבוץ נוסף ✓");
    }
    setBusy(false);
    onClose();
  };

  const wk = upcomingWeekend(today < cycle_start ? cycle_start : today);
  const quick: { label: string; s: string; e: string }[] = [
    { label: "יום אחד", s: start, e: start },
    { label: "סופ״ש (ה׳–ש׳)", s: addDays(wk.fri, -1), e: wk.sat },
    { label: "סופ״ש הבא", s: addDays(wk.fri, 6), e: addDays(wk.sat, 7) },
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? "עריכת שיבוץ / בקשה" : "הוספת שיבוץ / אירוע"}
      footer={
        <div className="flex items-center gap-2">
          <Button variant="primary" size="lg" className="flex-1" disabled={!valid || busy} onClick={submit}>
            {isCommander ? (approveNow ? "שמור ואשר" : "שמור כממתין") : editing ? "עדכן ושלח לאישור" : "שלח לאישור"}
          </Button>
          <Button variant="ghost" size="lg" onClick={onClose}>
            ביטול
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {isCommander ? (
          <Field label="חייל">
            <select className={inputCls} value={soldierId} onChange={(e) => setSoldierId(e.target.value)}>
              {data.soldiers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}

        <div>
          <span className="mb-1.5 block text-[12px] font-medium text-zinc-600">סוג</span>
          <div className="grid grid-cols-2 gap-2">
            {TYPE_OPTIONS.map((o) => {
              const m = STATUS_META[o.type];
              const sel = type === o.type;
              return (
                <button
                  key={o.type}
                  type="button"
                  onClick={() => setType(o.type)}
                  className={cx(
                    "rounded-xl border p-3 text-start transition",
                    sel ? cx(m.soft, m.border, "ring-1", m.ring) : "border-zinc-200 bg-white hover:border-zinc-300"
                  )}
                >
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold text-zinc-900">
                    <span className={cx("size-2.5 rounded-full", m.solid)} />
                    {o.title}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-zinc-500">{o.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="מתאריך">
              <input
                type="date"
                className={inputCls}
                value={start}
                min={cycle_start}
                max={cycle_end}
                onChange={(e) => {
                  setStart(e.target.value);
                  if (e.target.value > end) setEnd(e.target.value);
                }}
              />
            </Field>
            <Field label="עד תאריך (כולל)">
              <input type="date" className={inputCls} value={end} min={start || cycle_start} max={cycle_end} onChange={(e) => setEnd(e.target.value)} />
            </Field>
          </div>
          <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
            {quick.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => {
                  setStart(clampDate(q.s, cycle_start, cycle_end));
                  setEnd(clampDate(q.e, cycle_start, cycle_end));
                }}
                className="shrink-0 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[12px] text-zinc-600 hover:bg-zinc-50"
              >
                {q.label}
              </button>
            ))}
            {days > 0 && <span className="ms-auto shrink-0 self-center text-[12px] font-medium text-zinc-500">{days} ימים</span>}
          </div>
        </div>

        <Field label={type === "special" ? "כותרת (חובה)" : "כותרת"}>
          <input
            className={inputCls}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={type === "special" ? "למשל: חתונה של חבר, מבחן בסטטיסטיקה" : type === "home" ? "למשל: יציאה לסופ״ש" : "אופציונלי"}
          />
        </Field>

        <Field label="הערה למפקד">
          <textarea
            className={cx(inputCls, "min-h-20 resize-none")}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="פרטים, שעות, עם מי אפשר להתחלף…"
          />
        </Field>

        {warnings.length > 0 && (
          <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3">
            {warnings.map((w) => (
              <p key={w} className="flex gap-2 text-[12px] text-amber-900">
                <IconAlert size={14} className="mt-px shrink-0 text-amber-600" /> {w}
              </p>
            ))}
          </div>
        )}

        {isCommander ? (
          <label className="flex items-center gap-2.5 rounded-xl bg-zinc-50 px-3 py-2.5 text-[13px]">
            <input type="checkbox" className="size-4 accent-zinc-900" checked={approveNow} onChange={(e) => setApproveNow(e.target.checked)} />
            אשר מיד (מצב מפקד)
          </label>
        ) : (
          <p className="flex items-center gap-2 text-[12px] text-zinc-500">
            <IconHourglass size={13} /> הבקשה תופיע בלוח במסגרת מקווקוות עד לאישור המפקד
          </p>
        )}
      </div>
    </Sheet>
  );
}
