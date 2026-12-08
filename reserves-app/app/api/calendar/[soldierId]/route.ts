import { createClient } from "@supabase/supabase-js";
import { buildICS, soldierCalendarEntries, unitSpecialEntries } from "@/lib/ics";
import type { Entry, Soldier } from "@/lib/types";

/**
 * Live calendar feed (webcal subscription).
 *   /api/calendar/<soldierId>  → that soldier's approved entries (with reminders)
 *   /api/calendar/unit         → all approved special/medical events of the unit
 * Requires Supabase env vars; in demo mode data lives only in the browser.
 */
export async function GET(request: Request, ctx: { params: Promise<{ soldierId: string }> }) {
  const { soldierId } = await ctx.params;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return new Response("Live calendar feed requires Supabase (demo mode stores data in the browser only).", { status: 404 });
  }
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const [{ data: entries, error }, { data: soldiers }, { data: settings }] = await Promise.all([
    sb.from("entries").select("*").eq("status", "approved"),
    sb.from("soldiers").select("*"),
    sb.from("app_settings").select("unit_name").eq("id", 1).maybeSingle(),
  ]);
  if (error) return new Response(error.message, { status: 500 });

  const all = (entries ?? []) as Entry[];
  const soldierById = Object.fromEntries(((soldiers ?? []) as Soldier[]).map((s) => [s.id, s]));
  const reminders = new URL(request.url).searchParams.get("reminders") !== "0";
  const unitName = (settings as { unit_name?: string } | null)?.unit_name ?? "מילואים";

  let ics: string;
  if (soldierId === "unit") {
    ics = buildICS(unitSpecialEntries(all), { calendarName: `${unitName} · אירועים מיוחדים`, reminders: false, soldierById, withNames: true });
  } else {
    const s = soldierById[soldierId];
    if (!s) return new Response("Soldier not found", { status: 404 });
    ics = buildICS(soldierCalendarEntries(all, soldierId), { calendarName: `מילואים · ${s.name}`, reminders });
  }
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="miluim-${soldierId}.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
