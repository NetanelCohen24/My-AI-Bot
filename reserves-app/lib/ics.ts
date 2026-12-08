import type { Entry, Soldier } from "./types";
import { STATUS_META } from "./constants";
import { addDays, fmtShort } from "./dates";

function esc(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\;");
}

function compact(d: string): string {
  return d.replace(/-/g, "");
}

/** Fold lines to 75 octets (RFC 5545) without splitting multi-byte UTF-8 characters. */
function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > 73) {
      out.push(cur);
      cur = " ";
      bytes = 1;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join("\r\n");
}

function stamp(): string {
  return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function eventTitle(e: Entry, soldierName?: string): string {
  const meta = STATUS_META[e.type];
  const base =
    e.type === "home"
      ? "🏠 יציאה הביתה"
      : e.type === "base"
        ? "🪖 בבסיס"
        : e.type === "medical"
          ? "🩺 בלת״ם / רפואי"
          : `⭐ ${e.title || meta.label}`;
  const t = e.type !== "special" && e.title ? `${base} · ${e.title}` : base;
  return soldierName ? `${soldierName} – ${t}` : t;
}

export interface IcsOptions {
  calendarName: string;
  /** Add an evening-before alarm when the soldier has to report back to base */
  reminders: boolean;
  soldierById?: Record<string, Soldier>;
  /** prefix each event with the soldier's name */
  withNames?: boolean;
}

export function buildICS(entries: Entry[], opts: IcsOptions): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Miluim Tracker//HE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(opts.calendarName)}`,
    "X-WR-TIMEZONE:Asia/Jerusalem",
  ];
  const ts = stamp();
  // Days on which a "return to base" alarm already fires (the day after a leave/event ends) – avoid duplicate alarms.
  const returnDays = new Set(entries.filter((e) => e.type !== "base").map((e) => addDays(e.end_date, 1)));
  for (const e of entries) {
    const name = opts.withNames ? opts.soldierById?.[e.soldier_id]?.name : undefined;
    const desc = [e.note, e.commander_note ? `הערת מפקד: ${e.commander_note}` : ""].filter(Boolean).join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.id}@miluim-tracker`,
      `DTSTAMP:${ts}`,
      `DTSTART;VALUE=DATE:${compact(e.start_date)}`,
      `DTEND;VALUE=DATE:${compact(addDays(e.end_date, 1))}`,
      `SUMMARY:${esc(eventTitle(e, name))}`,
      `CATEGORIES:${esc(STATUS_META[e.type].label)}`,
      "TRANSP:TRANSPARENT"
    );
    if (desc) lines.push(`DESCRIPTION:${esc(desc)}`);
    if (opts.reminders) {
      if (e.type === "home" || e.type === "special" || e.type === "medical") {
        // Return to base is the morning after end_date → remind at 20:00 the evening before.
        lines.push(
          "BEGIN:VALARM",
          "ACTION:DISPLAY",
          `DESCRIPTION:${esc(`תזכורת: מחר (${fmtShort(addDays(e.end_date, 1))}) חוזרים לבסיס 🪖 – לארוז ציוד`)}`,
          "TRIGGER;RELATED=END:-PT4H",
          "END:VALARM"
        );
      } else if (e.type === "base" && !returnDays.has(e.start_date)) {
        lines.push(
          "BEGIN:VALARM",
          "ACTION:DISPLAY",
          `DESCRIPTION:${esc(`תזכורת: מחר (${fmtShort(e.start_date)}) מתייצבים בבסיס 🪖`)}`,
          "TRIGGER:-PT4H",
          "END:VALARM"
        );
      }
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadICS(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function googleCalendarUrl(e: Entry, soldierName?: string): string {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: eventTitle(e, soldierName),
    dates: `${compact(e.start_date)}/${compact(addDays(e.end_date, 1))}`,
    details: [e.note, e.commander_note ? `הערת מפקד: ${e.commander_note}` : ""].filter(Boolean).join("\n"),
    ctz: "Asia/Jerusalem",
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/** Soldier calendar: approved home / special / medical, plus base blocks that start after a leave (report-back). */
export function soldierCalendarEntries(entries: Entry[], soldierId: string): Entry[] {
  return entries
    .filter((e) => e.soldier_id === soldierId && e.status === "approved")
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
}

export function unitSpecialEntries(entries: Entry[]): Entry[] {
  return entries
    .filter((e) => e.status === "approved" && (e.type === "special" || e.type === "medical"))
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
}
