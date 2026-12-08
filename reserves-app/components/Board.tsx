"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { LS_KEYS, STATUS_META, STATUS_ORDER } from "@/lib/constants";
import { cycleWeeks, dayOfWeek, fmtRange, fmtShort, HE_DAYS_SHORT, isWeekend, rangeDays } from "@/lib/dates";
import type { DayResolution } from "@/lib/schedule";
import type { Entry } from "@/lib/types";
import { Avatar, Card, Segmented, StatusBadge, cx } from "./ui";
import { IconChevronLeft, IconChevronRight, IconHourglass } from "./icons";

type View = "week" | "gantt";

export function Board({ onCell }: { onCell: (soldierId: string, date: string) => void }) {
  // Board only renders client-side (after the store is ready), so reading localStorage here is safe.
  const [view, setView] = useState<View>(() => (localStorage.getItem(LS_KEYS.view) === "gantt" ? "gantt" : "week"));
  const { today } = useStore();
  const change = (v: View) => {
    setView(v);
    localStorage.setItem(LS_KEYS.view, v);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-bold tracking-tight">לוח הסבב</h2>
        <Segmented
          value={view}
          onChange={change}
          options={[
            { value: "week", label: "שבועי" },
            { value: "gantt", label: "גאנט מלא" },
          ]}
        />
      </div>
      <Legend />
      {view === "week" ? <WeekView key={today} onCell={onCell} /> : <GanttView onCell={onCell} />}
    </div>
  );
}

export function Legend() {
  return (
    <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
      {STATUS_ORDER.map((t) => (
        <span key={t} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700">
          <span className={cx("size-2.5 rounded-[3px]", STATUS_META[t].solid)} />
          {STATUS_META[t].label}
        </span>
      ))}
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-dashed border-amber-400 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800">
        <IconHourglass size={11} /> ממתין לאישור
      </span>
    </div>
  );
}

/** A single schedule cell. Pending overrides the approved look so open requests stand out. */
export function Cell({
  res,
  onClick,
  compact,
  isToday,
  label,
}: {
  res: DayResolution | undefined;
  onClick?: () => void;
  compact?: boolean;
  isToday?: boolean;
  label?: string;
}) {
  if (!res) return <div className="h-full rounded-md bg-zinc-50" />;
  const pend = res.pending[0];
  const t = pend ? pend.type : res.type;
  const m = STATUS_META[t];
  const base = cx(
    "relative flex w-full items-center justify-center font-semibold transition active:scale-95",
    compact ? "h-8 rounded-[7px] text-[9px]" : "h-11 rounded-[10px] text-[10px]",
    isToday && "ring-2 ring-zinc-900 ring-offset-1"
  );
  if (pend) {
    return (
      <button
        onClick={onClick}
        title={`${pend.title || m.label} – ממתין לאישור`}
        className={cx(base, "stripes border-[1.5px] border-dashed", m.soft, m.border, m.text)}
      >
        <IconHourglass size={compact ? 11 : 13} />
        {res.pending.length > 1 && (
          <span className="absolute -top-1 -left-1 flex size-3.5 items-center justify-center rounded-full bg-amber-500 text-[8px] text-white">
            {res.pending.length}
          </span>
        )}
      </button>
    );
  }
  if (res.implicit) {
    return (
      <button onClick={onClick} title="בבסיס (ברירת מחדל)" className={cx(base, "bg-rose-100/70 text-rose-400")}>
        {!compact && label}
      </button>
    );
  }
  const special = res.approved && (res.approved.type === "special" || res.approved.type === "medical");
  return (
    <button onClick={onClick} title={res.approved?.title || m.label} className={cx(base, m.solid, "text-white")}>
      {compact ? (special ? "★" : "") : label}
    </button>
  );
}

function WeekView({ onCell }: { onCell: (soldierId: string, date: string) => void }) {
  const { data, grid, today, currentUser } = useStore();
  const { cycle_start, cycle_end } = data.settings;
  const weeks = useMemo(() => cycleWeeks(cycle_start, cycle_end), [cycle_start, cycle_end]);
  const initial = Math.max(0, weeks.findIndex((w) => today >= w.start && today <= w.end));
  const [wi, setWi] = useState(initial);
  const week = weeks[wi];
  if (!week) return null;
  const days = rangeDays(week.start, week.end);

  const weekEntries = data.entries
    .filter((e) => e.status !== "rejected" && e.start_date <= week.end && e.end_date >= week.start)
    .filter((e) => e.status === "pending" || e.type === "special" || e.type === "medical")
    .sort((a, b) => a.start_date.localeCompare(b.start_date));

  const homeCount = (d: string) => data.soldiers.filter((s) => grid[s.id]?.[d]?.type === "home").length;
  const baseCount = (d: string) => data.soldiers.filter((s) => grid[s.id]?.[d]?.type === "base").length;

  return (
    <>
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-zinc-100 px-2 py-2">
          <button
            className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30"
            disabled={wi === 0}
            onClick={() => setWi(wi - 1)}
            aria-label="שבוע קודם"
          >
            <IconChevronRight />
          </button>
          <div className="text-center">
            <p className="text-[14px] font-bold">שבוע {week.index}</p>
            <p className="text-[11px] text-zinc-500">{fmtRange(week.start, week.end)}</p>
          </div>
          <button
            className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30"
            disabled={wi === weeks.length - 1}
            onClick={() => setWi(wi + 1)}
            aria-label="שבוע הבא"
          >
            <IconChevronLeft />
          </button>
        </div>

        <div className="px-2 py-2">
          <div className="grid grid-cols-[74px_repeat(7,1fr)] gap-1">
            <span />
            {days.map((d) => (
              <div key={d} className={cx("rounded-md py-1 text-center", isWeekend(d) && "bg-zinc-50", d === today && "bg-zinc-900 text-white")}>
                <p className={cx("text-[10px]", d === today ? "text-zinc-300" : "text-zinc-500")}>{HE_DAYS_SHORT[dayOfWeek(d)]}</p>
                <p className="text-[12px] font-bold">{d.slice(8)}</p>
              </div>
            ))}
            {data.soldiers.map((s, i) => (
              <Row key={s.id}>
                <div className={cx("flex min-w-0 items-center gap-1.5 pe-1", s.id === currentUser?.id && "font-bold")}>
                  <Avatar name={s.name} index={i} size={20} />
                  <span className="truncate text-[12px] text-zinc-800">{s.name.split(" ")[0]}</span>
                </div>
                {days.map((d) => {
                  const out = d < cycle_start || d > cycle_end;
                  return out ? (
                    <div key={d} className="h-11 rounded-[10px] bg-zinc-50" />
                  ) : (
                    <Cell
                      key={d}
                      res={grid[s.id]?.[d]}
                      isToday={d === today}
                      label={STATUS_META[grid[s.id]?.[d]?.type ?? "base"].short}
                      onClick={() => onCell(s.id, d)}
                    />
                  );
                })}
              </Row>
            ))}
            <span className="pt-1 text-[10px] text-zinc-500">בבסיס / בית</span>
            {days.map((d) => (
              <div key={d} className="pt-1 text-center text-[10px] font-medium text-zinc-500">
                {d < cycle_start || d > cycle_end ? "" : `${baseCount(d)}/${homeCount(d)}`}
              </div>
            ))}
          </div>
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-3.5 pb-1">
          <h3 className="text-[13px] font-semibold">אירועים ובקשות השבוע</h3>
        </div>
        {weekEntries.length === 0 ? (
          <p className="px-4 pb-4 text-[13px] text-zinc-500">אין אירועים מיוחדים או בקשות פתוחות בשבוע זה.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {weekEntries.map((e) => (
              <TimelineItem key={e.id} e={e} onClick={() => onCell(e.soldier_id, e.start_date < week.start ? week.start : e.start_date)} />
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

function TimelineItem({ e, onClick }: { e: Entry; onClick: () => void }) {
  const { data } = useStore();
  const s = data.soldiers.find((x) => x.id === e.soldier_id);
  const i = data.soldiers.findIndex((x) => x.id === e.soldier_id);
  return (
    <li>
      <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-2.5 text-start hover:bg-zinc-50">
        <span className={cx("h-9 w-1 shrink-0 rounded-full", STATUS_META[e.type].solid, e.status === "pending" && "opacity-50")} />
        {s && <Avatar name={s.name} index={i} size={28} />}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-zinc-900">{e.title || STATUS_META[e.type].label}</span>
          <span className="block text-[12px] text-zinc-500">
            {s?.name} · {fmtRange(e.start_date, e.end_date)}
          </span>
        </span>
        <StatusBadge type={e.type} status={e.status} />
      </button>
    </li>
  );
}

function GanttView({ onCell }: { onCell: (soldierId: string, date: string) => void }) {
  const { data, grid, today, currentUser } = useStore();
  const { cycle_start, cycle_end } = data.settings;
  const days = useMemo(() => rangeDays(cycle_start, cycle_end), [cycle_start, cycle_end]);
  const weeks = useMemo(() => cycleWeeks(cycle_start, cycle_end), [cycle_start, cycle_end]);
  const todayRef = useRef<HTMLDivElement>(null);
  const CW = 30;

  useEffect(() => {
    todayRef.current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, []);

  return (
    <Card className="overflow-hidden">
      <div className="no-scrollbar overflow-x-auto overscroll-x-contain">
        <div className="relative" style={{ width: 96 + days.length * CW }}>
          {/* Week header */}
          <div className="flex border-b border-zinc-100">
            <div className="sticky right-0 z-20 w-24 shrink-0 bg-white" />
            {weeks.map((w) => (
              <div
                key={w.index}
                style={{ width: w.days.length * CW }}
                className="shrink-0 border-s border-zinc-100 px-1.5 py-1.5 text-[11px] font-semibold whitespace-nowrap text-zinc-600"
              >
                ש׳ {w.index} <span className="font-normal text-zinc-400">{fmtShort(w.days[0])}</span>
              </div>
            ))}
          </div>
          {/* Day header */}
          <div className="flex border-b border-zinc-100">
            <div className="sticky right-0 z-20 flex w-24 shrink-0 items-end bg-white px-3 pb-1 text-[10px] text-zinc-400">חייל</div>
            {days.map((d) => (
              <div
                key={d}
                ref={d === today ? todayRef : undefined}
                style={{ width: CW }}
                className={cx(
                  "shrink-0 py-1 text-center",
                  isWeekend(d) && "bg-zinc-50",
                  dayOfWeek(d) === 0 && "border-s border-zinc-200",
                  d === today && "bg-zinc-900! text-white"
                )}
              >
                <p className={cx("text-[9px]", d === today ? "text-zinc-300" : "text-zinc-400")}>{HE_DAYS_SHORT[dayOfWeek(d)]}</p>
                <p className="text-[11px] font-bold">{Number(d.slice(8))}</p>
              </div>
            ))}
          </div>
          {/* Rows */}
          {data.soldiers.map((s, i) => (
            <div key={s.id} className={cx("flex items-center border-b border-zinc-50", s.id === currentUser?.id && "bg-indigo-50/40")}>
              <div className="sticky right-0 z-10 flex w-24 shrink-0 items-center gap-1.5 border-e border-zinc-100 bg-white px-2 py-1.5">
                <Avatar name={s.name} index={i} size={20} />
                <span className="truncate text-[12px] font-medium">{s.name.split(" ")[0]}</span>
              </div>
              {days.map((d) => (
                <div
                  key={d}
                  style={{ width: CW }}
                  className={cx("shrink-0 px-[2px] py-1", isWeekend(d) && "bg-zinc-50/70", dayOfWeek(d) === 0 && "border-s border-zinc-200")}
                >
                  <Cell compact res={grid[s.id]?.[d]} isToday={d === today} onClick={() => onCell(s.id, d)} />
                </div>
              ))}
            </div>
          ))}
          {/* Totals */}
          <div className="flex items-center">
            <div className="sticky right-0 z-10 w-24 shrink-0 border-e border-zinc-100 bg-white px-3 py-1.5 text-[10px] text-zinc-500">בבסיס</div>
            {days.map((d) => {
              const n = data.soldiers.filter((s) => grid[s.id]?.[d]?.type === "base").length;
              return (
                <div
                  key={d}
                  style={{ width: CW }}
                  className={cx(
                    "shrink-0 text-center text-[10px] font-semibold",
                    n < Math.ceil(data.soldiers.length / 3) ? "text-rose-600" : "text-zinc-500",
                    dayOfWeek(d) === 0 && "border-s border-zinc-200"
                  )}
                >
                  {n}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <p className="border-t border-zinc-100 px-4 py-2 text-[11px] text-zinc-500">★ = אירוע מאושר · גלול הצידה לכל הסבב · לחיצה על משבצת לפרטים</p>
    </Card>
  );
}
