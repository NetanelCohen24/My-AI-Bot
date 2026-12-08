import type { Entry, Soldier, StatusType } from "./types";
import { diffDays, isSaturday, rangeDays } from "./dates";

export interface DayResolution {
  /** The approved entry that decides the day (null → implicit default) */
  approved: Entry | null;
  /** Pending requests that touch this day */
  pending: Entry[];
  /** Effective approved status (implicit default = base) */
  type: StatusType;
  implicit: boolean;
}

export function entryCovers(e: Entry, d: string): boolean {
  return e.start_date <= d && e.end_date >= d;
}

export function entryLength(e: Entry): number {
  return diffDays(e.start_date, e.end_date) + 1;
}

const TYPE_PRIORITY: Record<StatusType, number> = { medical: 3, special: 2, home: 1, base: 0 };

/** Shorter (more specific) entry wins; then the most recently updated (so a commander override wins); then medical > special > home > base. */
function beats(a: Entry, b: Entry): boolean {
  const la = entryLength(a);
  const lb = entryLength(b);
  if (la !== lb) return la < lb;
  if (a.updated_at !== b.updated_at) return a.updated_at > b.updated_at;
  return TYPE_PRIORITY[a.type] > TYPE_PRIORITY[b.type];
}

/**
 * Resolve a single day for a soldier.
 * Among approved entries the most specific wins (see `beats`).
 * A day with no approved entry defaults to "base" (in reserves you are on base unless released).
 */
export function resolveDay(entries: Entry[], d: string): DayResolution {
  let approved: Entry | null = null;
  const pending: Entry[] = [];
  for (const e of entries) {
    if (!entryCovers(e, d)) continue;
    if (e.status === "pending") pending.push(e);
    else if (e.status === "approved" && (!approved || beats(e, approved))) approved = e;
  }
  return {
    approved,
    pending,
    type: approved ? approved.type : "base",
    implicit: !approved,
  };
}

export type ScheduleGrid = Record<string, Record<string, DayResolution>>; // soldierId → date → res

export function buildGrid(soldiers: Soldier[], entries: Entry[], start: string, end: string): ScheduleGrid {
  const days = rangeDays(start, end);
  const grid: ScheduleGrid = {};
  for (const s of soldiers) {
    const mine = entries.filter((e) => e.soldier_id === s.id);
    grid[s.id] = {};
    for (const d of days) grid[s.id][d] = resolveDay(mine, d);
  }
  return grid;
}

export interface FairnessRow {
  soldier: Soldier;
  shabbatDone: number;
  shabbatPlanned: number;
  baseDone: number;
  basePlanned: number;
  homeDays: number;
  pendingCount: number;
}

export function computeFairness(
  soldiers: Soldier[],
  entries: Entry[],
  grid: ScheduleGrid,
  start: string,
  end: string,
  today: string
): FairnessRow[] {
  const days = rangeDays(start, end);
  return soldiers.map((s) => {
    const row: FairnessRow = {
      soldier: s,
      shabbatDone: 0,
      shabbatPlanned: 0,
      baseDone: 0,
      basePlanned: 0,
      homeDays: 0,
      pendingCount: entries.filter((e) => e.soldier_id === s.id && e.status === "pending").length,
    };
    for (const d of days) {
      const r = grid[s.id]?.[d];
      if (!r) continue;
      const past = d <= today;
      if (r.type === "base") {
        if (past) row.baseDone++;
        else row.basePlanned++;
        if (isSaturday(d)) {
          if (past) row.shabbatDone++;
          else row.shabbatPlanned++;
        }
      } else if (r.type === "home") {
        row.homeDays++;
      }
    }
    return row;
  });
}

/** Entries that overlap a given range for other soldiers — used to warn about conflicts. */
export function overlapping(entries: Entry[], start: string, end: string, excludeId?: string): Entry[] {
  return entries.filter(
    (e) => e.id !== excludeId && e.status !== "rejected" && e.start_date <= end && e.end_date >= start
  );
}
