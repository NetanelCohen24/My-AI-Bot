"use client";

import { useStore } from "@/lib/store";
import { fmtShort, rangeDays } from "@/lib/dates";
import type { Entry } from "@/lib/types";
import { EmptyState, Sheet } from "./ui";
import { EntryCard } from "./EntryCard";
import { IconCheck } from "./icons";

export function ApprovalsSheet({ open, onClose, onEdit }: { open: boolean; onClose: () => void; onEdit: (e: Entry) => void }) {
  const { pending, data, grid } = useStore();
  const minBase = Math.ceil(data.soldiers.length / 3);

  const hint = (e: Entry): string | undefined => {
    if (e.type === "base") return undefined;
    const tight = rangeDays(e.start_date, e.end_date).filter((d) => {
      const others = data.soldiers.filter((s) => s.id !== e.soldier_id && grid[s.id]?.[d]?.type === "base").length;
      return others < minBase;
    });
    if (!tight.length) return undefined;
    return `אישור ישאיר פחות מ־${minBase} בבסיס ב־${tight.slice(0, 3).map(fmtShort).join(", ")}`;
  };

  return (
    <Sheet open={open} onClose={onClose} title={`בקשות ממתינות (${pending.length})`}>
      {pending.length === 0 ? (
        <EmptyState icon={<IconCheck size={22} />} title="אין בקשות ממתינות" sub="כל הבקשות טופלו 👌" />
      ) : (
        <div className="space-y-2.5">
          {pending.map((e) => (
            <EntryCard key={e.id} e={e} onEdit={onEdit} conflictHint={hint(e)} />
          ))}
        </div>
      )}
    </Sheet>
  );
}
