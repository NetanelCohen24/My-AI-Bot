"use client";

import { useStore } from "@/lib/store";
import { STATUS_META, STATUS_ORDER } from "@/lib/constants";
import { fmtDayLong } from "@/lib/dates";
import { entryCovers } from "@/lib/schedule";
import type { Entry, StatusType } from "@/lib/types";
import { Avatar, Button, Sheet, cx } from "./ui";
import { EntryCard } from "./EntryCard";
import { IconPlus } from "./icons";
import type { EntryFormInit } from "./EntryForm";

export function DaySheet({
  target,
  onClose,
  onOpenForm,
}: {
  target: { soldierId: string; date: string } | null;
  onClose: () => void;
  onOpenForm: (init: EntryFormInit) => void;
}) {
  const { data, grid, isCommander, currentUser, createEntry, updateEntry, toast } = useStore();
  if (!target) return null;
  const s = data.soldiers.find((x) => x.id === target.soldierId);
  if (!s) return null;
  const si = data.soldiers.findIndex((x) => x.id === s.id);
  const res = grid[s.id]?.[target.date];
  const covering = data.entries
    .filter((e) => e.soldier_id === s.id && entryCovers(e, target.date))
    .sort((a, b) => (a.status === "pending" ? -1 : b.status === "pending" ? 1 : 0));
  const mine = currentUser?.id === s.id;

  /** Commander quick-set: one-day approved override (or update an existing one-day commander override). */
  const quickSet = async (t: StatusType) => {
    const existing = data.entries.find(
      (e) =>
        e.soldier_id === s.id &&
        e.status === "approved" &&
        e.start_date === target.date &&
        e.end_date === target.date &&
        e.created_by === "commander"
    );
    if (existing) await updateEntry(existing.id, { type: t, title: existing.type === t ? existing.title : "" });
    else
      await createEntry({
        soldier_id: s.id,
        type: t,
        start_date: target.date,
        end_date: target.date,
        title: "",
        note: "",
        status: "approved",
        commander_note: "עודכן ע״י המפקד",
        created_by: "commander",
      });
    toast(`${s.name}: ${STATUS_META[t].short} ב־${target.date.slice(8)}/${target.date.slice(5, 7)}`);
  };

  const edit = (e: Entry) => {
    onClose();
    onOpenForm({ editing: e });
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <Avatar name={s.name} index={si} size={26} />
          {s.name}
          <span className="font-normal text-zinc-500">· {fmtDayLong(target.date)}</span>
        </span>
      }
    >
      <div className="space-y-4">
        {res && (
          <div className={cx("flex items-center justify-between rounded-2xl px-4 py-3", STATUS_META[res.type].soft)}>
            <div>
              <p className="text-[11px] text-zinc-500">סטטוס מאושר</p>
              <p className={cx("text-[17px] font-bold", STATUS_META[res.type].text)}>
                {STATUS_META[res.type].emoji} {STATUS_META[res.type].label}
              </p>
              {res.implicit && <p className="text-[11px] text-zinc-500">ברירת מחדל – לא שובץ במפורש</p>}
            </div>
            {res.pending.length > 0 && (
              <span className="rounded-full border border-dashed border-amber-400 bg-white px-2.5 py-1 text-[11px] font-medium text-amber-700">
                ⏳ {res.pending.length} ממתינות
              </span>
            )}
          </div>
        )}

        {isCommander && (
          <div>
            <p className="mb-2 text-[12px] font-medium text-zinc-600">שינוי מהיר ליום זה (מאושר מיד)</p>
            <div className="grid grid-cols-4 gap-1.5">
              {STATUS_ORDER.map((t) => (
                <button
                  key={t}
                  onClick={() => quickSet(t)}
                  className={cx(
                    "flex flex-col items-center gap-1 rounded-xl border py-2.5 text-[11px] font-semibold transition active:scale-95",
                    res?.type === t && !res.implicit ? cx(STATUS_META[t].solid, "border-transparent text-white") : "border-zinc-200 bg-white text-zinc-700"
                  )}
                >
                  <span className={cx("size-3 rounded-full", res?.type === t && !res.implicit ? "bg-white/80" : STATUS_META[t].solid)} />
                  {STATUS_META[t].short}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="mb-2 text-[12px] font-medium text-zinc-600">שיבוצים ובקשות ביום זה</p>
          {covering.length === 0 ? (
            <p className="rounded-xl bg-zinc-50 px-3 py-3 text-[13px] text-zinc-500">אין שיבוץ מפורש ליום זה.</p>
          ) : (
            <div className="space-y-2">
              {covering.map((e) => (
                <EntryCard key={e.id} e={e} showSoldier={false} onEdit={isCommander || (mine && e.status === "pending") ? edit : undefined} />
              ))}
            </div>
          )}
        </div>

        {(mine || isCommander) && (
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={() => {
              onClose();
              onOpenForm({ soldierId: s.id, start: target.date, end: target.date });
            }}
          >
            <IconPlus size={18} /> {isCommander ? "שיבוץ / אירוע חדש מתאריך זה" : "בקשה חדשה ליום זה"}
          </Button>
        )}
      </div>
    </Sheet>
  );
}
