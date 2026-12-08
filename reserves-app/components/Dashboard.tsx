"use client";

import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { STATUS_META } from "@/lib/constants";
import {
  addDays,
  cycleWeeks,
  dayOfWeek,
  diffDays,
  fmtFull,
  fmtRange,
  fmtShort,
  HE_DAYS_SHORT,
  rangeDays,
  upcomingWeekend,
  weekStart,
} from "@/lib/dates";
import { computeFairness } from "@/lib/schedule";
import type { Soldier, StatusType } from "@/lib/types";
import { Avatar, Button, Card, CardHeader, StatusDot, cx } from "./ui";
import { IconCalendar, IconHourglass, IconScale } from "./icons";

export function Dashboard({ onCalendar, onCell }: { onCalendar: () => void; onCell: (soldierId: string, date: string) => void }) {
  return (
    <div className="space-y-3">
      <CycleProgress />
      <MyWeek onCalendar={onCalendar} onCell={onCell} />
      <WeekendCard />
      <FairnessCard />
    </div>
  );
}

function CycleProgress() {
  const { data, today } = useStore();
  const { cycle_start, cycle_end } = data.settings;
  const weeks = cycleWeeks(cycle_start, cycle_end);
  const total = diffDays(cycle_start, cycle_end) + 1;
  const elapsed = Math.min(total, Math.max(0, diffDays(cycle_start, today) + 1));
  const pct = (elapsed / total) * 100;
  const current = weeks.find((w) => today >= w.start && today <= w.end);
  const before = today < cycle_start;
  const after = today > cycle_end;

  return (
    <Card className="overflow-hidden">
      <div className="px-4 pt-4 pb-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[12px] font-medium text-zinc-500">התקדמות הסבב</p>
            <p className="mt-0.5 text-[26px] leading-none font-bold tracking-tight text-zinc-900">
              {before ? (
                <>
                  עוד {diffDays(today, cycle_start)} <span className="text-[15px] font-semibold text-zinc-500">ימים לפתיחה</span>
                </>
              ) : after ? (
                "הסבב הסתיים 🎉"
              ) : (
                <>
                  שבוע {current?.index}
                  <span className="text-[15px] font-semibold text-zinc-400"> / {weeks.length}</span>
                </>
              )}
            </p>
          </div>
          <div className="text-left">
            <p className="text-[22px] leading-none font-bold text-zinc-900">{Math.round(pct)}%</p>
            <p className="mt-1 text-[11px] text-zinc-500">
              {after ? "הושלם" : `נותרו ${total - elapsed} ימים`}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <div className="relative h-2.5 overflow-hidden rounded-full bg-zinc-100">
            <div
              className="absolute inset-y-0 right-0 rounded-full bg-gradient-to-l from-zinc-900 to-zinc-700 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-2 flex gap-[3px]">
            {weeks.map((w) => {
              const isCur = current?.index === w.index;
              const done = w.end < today;
              return (
                <div key={w.index} className="flex-1 text-center" style={{ flexGrow: w.days.length }}>
                  <div
                    className={cx(
                      "h-1 rounded-full",
                      isCur ? "bg-indigo-500" : done ? "bg-zinc-400" : "bg-zinc-200"
                    )}
                  />
                  <span className={cx("mt-1 block text-[10px]", isCur ? "font-bold text-indigo-600" : "text-zinc-400")}>
                    {w.index}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
            <span>{fmtFull(cycle_start)}</span>
            {current && <span className="font-medium text-zinc-700">{fmtRange(current.days[0], current.days[current.days.length - 1])}</span>}
            <span>{fmtFull(cycle_end)}</span>
          </div>
        </div>
      </div>
    </Card>
  );
}

function MyWeek({ onCalendar, onCell }: { onCalendar: () => void; onCell: (soldierId: string, date: string) => void }) {
  const { currentUser, grid, data, today } = useStore();
  const { cycle_start, cycle_end } = data.settings;
  if (!currentUser) return null;
  const ref = today < cycle_start ? cycle_start : today > cycle_end ? cycle_end : today;
  const days = rangeDays(weekStart(ref), addDays(weekStart(ref), 6));
  const g = grid[currentUser.id] ?? {};

  // Next transition: next approved change of status after today
  let next: { date: string; type: StatusType } | null = null;
  const from = today < cycle_start ? cycle_start : addDays(today, 1);
  const curType = g[today]?.type;
  for (let d = from; d <= cycle_end; d = addDays(d, 1)) {
    const t = g[d]?.type;
    if (t && (today < cycle_start || t !== curType)) {
      next = { date: d, type: t };
      break;
    }
  }
  const nextHome = (() => {
    for (let d = from; d <= cycle_end; d = addDays(d, 1)) if (g[d]?.type === "home") return d;
    return null;
  })();

  return (
    <Card>
      <CardHeader
        title={`השבוע שלי · ${currentUser.name}`}
        action={
          <Button size="sm" variant="secondary" onClick={onCalendar}>
            <IconCalendar size={15} /> הוסף ליומן שלי
          </Button>
        }
      />
      <div className="grid grid-cols-7 gap-1.5 px-4">
        {days.map((d) => {
          const r = g[d];
          const out = d < cycle_start || d > cycle_end;
          const isToday = d === today;
          const pend = r?.pending[0];
          const t = pend ? pend.type : r?.type;
          return (
            <button
              key={d}
              disabled={out}
              onClick={() => onCell(currentUser.id, d)}
              className={cx("flex flex-col items-center gap-1 rounded-xl py-1.5", isToday && "bg-zinc-100")}
            >
              <span className={cx("text-[11px]", isToday ? "font-bold text-zinc-900" : "text-zinc-500")}>{HE_DAYS_SHORT[dayOfWeek(d)]}</span>
              <span
                className={cx(
                  "flex size-9 items-center justify-center rounded-xl text-[12px] font-semibold",
                  out
                    ? "bg-zinc-50 text-zinc-300"
                    : pend
                      ? cx("stripes border-2 border-dashed", STATUS_META[t!].soft, STATUS_META[t!].border, STATUS_META[t!].text)
                      : r?.implicit
                        ? "bg-rose-50/60 text-rose-400"
                        : cx(STATUS_META[t!].solid, "text-white")
                )}
              >
                {pend ? <IconHourglass size={14} /> : d.slice(8)}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-zinc-100 px-4 py-3">
        <MiniStat
          label="היציאה הבאה"
          value={nextHome ? fmtShort(nextHome) : "—"}
          sub={nextHome ? `בעוד ${diffDays(today, nextHome)} ימים` : "אין יציאות מתוכננות"}
          dot="home"
        />
        <MiniStat
          label="השינוי הבא"
          value={next ? STATUS_META[next.type].short : "—"}
          sub={next ? `מ־${fmtShort(next.date)}` : "ללא שינוי עד סוף הסבב"}
          dot={next?.type}
        />
      </div>
    </Card>
  );
}

function MiniStat({ label, value, sub, dot }: { label: string; value: string; sub: string; dot?: StatusType }) {
  return (
    <div>
      <p className="text-[11px] text-zinc-500">{label}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-[17px] font-bold text-zinc-900">
        {dot && <StatusDot type={dot} />}
        {value}
      </p>
      <p className="text-[11px] text-zinc-500">{sub}</p>
    </div>
  );
}

function WeekendCard() {
  const { data, grid, today } = useStore();
  const { cycle_start, cycle_end } = data.settings;
  const ref = today < cycle_start ? cycle_start : today;
  const { fri, sat } = upcomingWeekend(ref);
  const inCycle = sat >= cycle_start && fri <= cycle_end;

  const groups = useMemo(() => {
    const g: Record<StatusType, { s: Soldier; i: number; pending: boolean }[]> = { base: [], home: [], special: [], medical: [] };
    data.soldiers.forEach((s, i) => {
      const r = grid[s.id]?.[sat];
      if (!r) return;
      g[r.type].push({ s, i, pending: r.pending.length > 0 });
    });
    return g;
  }, [data.soldiers, grid, sat]);

  return (
    <Card>
      <CardHeader title="הסופ״ש הקרוב" sub={`שישי–שבת · ${fmtRange(fri, sat)}`} />
      {!inCycle ? (
        <p className="px-4 pb-4 text-[13px] text-zinc-500">אין סופ״ש נוסף בסבב הנוכחי.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2 px-4 pb-4">
          <WeekendColumn type="base" title="סוגרים שבת" people={groups.base} />
          <WeekendColumn type="home" title="יוצאים הביתה" people={groups.home} />
          {(groups.special.length > 0 || groups.medical.length > 0) && (
            <div className="col-span-2 flex flex-wrap gap-2">
              {[...groups.special.map((p) => ({ ...p, t: "special" as const })), ...groups.medical.map((p) => ({ ...p, t: "medical" as const }))].map(
                (p) => (
                  <span key={p.s.id} className={cx("inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px]", STATUS_META[p.t].soft, STATUS_META[p.t].text)}>
                    <StatusDot type={p.t} /> {p.s.name} · {STATUS_META[p.t].short}
                  </span>
                )
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function WeekendColumn({ type, title, people }: { type: StatusType; title: string; people: { s: Soldier; i: number; pending: boolean }[] }) {
  const m = STATUS_META[type];
  return (
    <div className={cx("rounded-xl p-3", m.soft)}>
      <div className="mb-2 flex items-center justify-between">
        <span className={cx("flex items-center gap-1.5 text-[12px] font-semibold", m.text)}>
          <StatusDot type={type} /> {title}
        </span>
        <span className={cx("text-[18px] font-bold", m.text)}>{people.length}</span>
      </div>
      <ul className="space-y-1.5">
        {people.length === 0 && <li className="text-[12px] text-zinc-400">—</li>}
        {people.map(({ s, i, pending }) => (
          <li key={s.id} className="flex items-center gap-2 text-[13px] font-medium text-zinc-800">
            <Avatar name={s.name} index={i} size={22} />
            <span className="truncate">{s.name}</span>
            {pending && <IconHourglass size={12} className="shrink-0 text-amber-500" />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FairnessCard() {
  const { data, grid, today } = useStore();
  const { cycle_start, cycle_end } = data.settings;
  const rows = useMemo(
    () => computeFairness(data.soldiers, data.entries, grid, cycle_start, cycle_end, today),
    [data.soldiers, data.entries, grid, cycle_start, cycle_end, today]
  );
  const totalShabbat = rows.map((r) => r.shabbatDone + r.shabbatPlanned);
  const avg = totalShabbat.reduce((a, b) => a + b, 0) / Math.max(1, rows.length);
  const maxS = Math.max(1, ...totalShabbat);
  const maxB = Math.max(1, ...rows.map((r) => r.baseDone + r.basePlanned));

  return (
    <Card>
      <CardHeader
        title="איזון סגירות"
        icon={<IconScale size={16} />}
        sub={`ממוצע ${avg.toFixed(1)} שבתות לחייל · מלא = בוצע, בהיר = מתוכנן`}
      />
      <div className="px-4 pb-1">
        <div className="grid grid-cols-[1fr_92px_92px] items-center gap-x-3 border-b border-zinc-100 pb-1.5 text-[11px] font-medium text-zinc-500">
          <span>חייל</span>
          <span>שבתות</span>
          <span>ימים בבסיס</span>
        </div>
        <ul>
          {rows.map((r, i) => {
            const st = r.shabbatDone + r.shabbatPlanned;
            const dev = st - avg;
            return (
              <li key={r.soldier.id} className="grid grid-cols-[1fr_92px_92px] items-center gap-x-3 border-b border-zinc-50 py-2.5 last:border-0">
                <span className="flex min-w-0 items-center gap-2">
                  <Avatar name={r.soldier.name} index={i} size={26} />
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold text-zinc-900">{r.soldier.name}</span>
                    <span className="block text-[11px] text-zinc-500">
                      {r.homeDays} ימים בבית
                      {r.pendingCount > 0 && <span className="text-amber-600"> · {r.pendingCount} ממתינות</span>}
                    </span>
                  </span>
                </span>
                <Meter
                  done={r.shabbatDone}
                  planned={r.shabbatPlanned}
                  max={maxS}
                  color="bg-rose-500"
                  light="bg-rose-200"
                  flag={dev >= 1 ? "high" : dev <= -1 ? "low" : undefined}
                />
                <Meter done={r.baseDone} planned={r.basePlanned} max={maxB} color="bg-zinc-800" light="bg-zinc-300" />
              </li>
            );
          })}
        </ul>
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-1 border-t border-zinc-100 px-4 py-2.5 text-[11px] text-zinc-500">
        <span>
          <b className="text-rose-600">▲</b> מעל הממוצע
        </span>
        <span>
          <b className="text-emerald-600">▼</b> מתחת לממוצע – מועמד לסגירה הבאה
        </span>
      </p>
    </Card>
  );
}

function Meter({
  done,
  planned,
  max,
  color,
  light,
  flag,
}: {
  done: number;
  planned: number;
  max: number;
  color: string;
  light: string;
  flag?: "high" | "low";
}) {
  return (
    <div>
      <div className="flex items-baseline gap-1 text-[13px]">
        <b className="font-bold text-zinc-900">{done}</b>
        <span className="text-zinc-400">+{planned}</span>
        {flag === "high" && <span className="text-[10px] text-rose-600">▲</span>}
        {flag === "low" && <span className="text-[10px] text-emerald-600">▼</span>}
      </div>
      <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-zinc-100">
        <div className={color} style={{ width: `${(done / max) * 100}%` }} />
        <div className={light} style={{ width: `${(planned / max) * 100}%` }} />
      </div>
    </div>
  );
}
