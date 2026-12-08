/** All dates are handled as YYYY-MM-DD strings, computed in UTC to avoid TZ drift. */

export function parseISO(d: string): Date {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}

export function toISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: string, n: number): string {
  const x = parseISO(d);
  x.setUTCDate(x.getUTCDate() + n);
  return toISO(x);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86400000);
}

export function dayOfWeek(d: string): number {
  return parseISO(d).getUTCDay(); // 0 = Sunday ... 6 = Saturday
}

export function isWeekend(d: string): boolean {
  const w = dayOfWeek(d);
  return w === 5 || w === 6;
}

export function isSaturday(d: string): boolean {
  return dayOfWeek(d) === 6;
}

export function rangeDays(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

export function clampDate(d: string, min: string, max: string): string {
  return d < min ? min : d > max ? max : d;
}

export function localTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const HE_DAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
export const HE_DAYS_SHORT = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];

/** 07/02 */
export function fmtShort(d: string): string {
  const [, m, day] = d.split("-");
  return `${day}/${m}`;
}

/** 07/02/2027 */
export function fmtFull(d: string): string {
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}

/** יום ראשון, 07/02 */
export function fmtDayLong(d: string): string {
  return `יום ${HE_DAYS[dayOfWeek(d)]}, ${fmtShort(d)}`;
}

export function fmtRange(a: string, b: string): string {
  return a === b ? fmtShort(a) : `${fmtShort(a)} – ${fmtShort(b)}`;
}

/** Sunday of the week containing d */
export function weekStart(d: string): string {
  return addDays(d, -dayOfWeek(d));
}

export interface CycleWeek {
  index: number; // 1-based
  start: string; // Sunday (may be before cycle start)
  end: string; // Saturday
  days: string[]; // days inside cycle
}

export function cycleWeeks(cycleStart: string, cycleEnd: string): CycleWeek[] {
  const weeks: CycleWeek[] = [];
  let ws = weekStart(cycleStart);
  let i = 1;
  while (ws <= cycleEnd) {
    const we = addDays(ws, 6);
    const days = rangeDays(ws, we).filter((d) => d >= cycleStart && d <= cycleEnd);
    weeks.push({ index: i++, start: ws, end: we, days });
    ws = addDays(ws, 7);
  }
  return weeks;
}

/** The weekend (Fri+Sat) relevant to "today": the upcoming one, or the current one if we're in it. */
export function upcomingWeekend(today: string): { fri: string; sat: string } {
  const w = dayOfWeek(today);
  const fri = w === 6 ? addDays(today, -1) : addDays(today, 5 - w);
  return { fri, sat: addDays(fri, 1) };
}
