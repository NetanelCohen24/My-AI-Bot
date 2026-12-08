"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { STATUS_META } from "@/lib/constants";
import { diffDays, fmtRange } from "@/lib/dates";
import type { Entry } from "@/lib/types";
import { ApprovalBadge, Avatar, Button, cx, inputCls } from "./ui";
import { IconCheck, IconEdit, IconTrash, IconX } from "./icons";

export function EntryCard({
  e,
  onEdit,
  showSoldier = true,
  conflictHint,
}: {
  e: Entry;
  onEdit?: (e: Entry) => void;
  showSoldier?: boolean;
  conflictHint?: string;
}) {
  const { data, isCommander, currentUser, approve, reject, deleteEntry } = useStore();
  const [note, setNote] = useState(e.commander_note);
  const [showNote, setShowNote] = useState(false);
  const s = data.soldiers.find((x) => x.id === e.soldier_id);
  const si = data.soldiers.findIndex((x) => x.id === e.soldier_id);
  const m = STATUS_META[e.type];
  const pending = e.status === "pending";
  const mine = currentUser?.id === e.soldier_id;
  const canEdit = isCommander || (mine && pending);
  const days = diffDays(e.start_date, e.end_date) + 1;

  return (
    <div
      className={cx(
        "rounded-2xl border bg-white p-3.5",
        pending ? cx("border-dashed border-[1.5px]", m.border) : "border-zinc-200",
        e.status === "rejected" && "opacity-70"
      )}
    >
      <div className="flex items-center gap-2.5">
        {showSoldier && s ? <Avatar name={s.name} index={si} size={30} /> : <span className={cx("size-3 shrink-0 rounded-full", m.solid)} />}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {showSoldier && s && <span className="text-[14px] font-semibold text-zinc-900">{s.name}</span>}
          <span className={cx("rounded-md px-1.5 py-0.5 text-[11px] font-medium", m.soft, m.text)}>{m.label}</span>
        </div>
        <ApprovalBadge status={e.status} />
      </div>
      <div className="mt-2">
        <p className="text-[15px] font-semibold text-zinc-900">{e.title || m.label}</p>
        <p className="text-[12px] text-zinc-500">
          {fmtRange(e.start_date, e.end_date)} · {days === 1 ? "יום אחד" : `${days} ימים`}
        </p>
        {e.note && <p className="mt-2 rounded-lg bg-zinc-50 px-2.5 py-1.5 text-[12px] leading-relaxed text-zinc-600">“{e.note}”</p>}
        {e.commander_note && !showNote && (
          <p className="mt-1.5 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[12px] text-indigo-800">
            <b className="font-semibold">הערת מפקד:</b> {e.commander_note}
          </p>
        )}
        {conflictHint && <p className="mt-1.5 text-[12px] text-amber-700">⚠ {conflictHint}</p>}
      </div>

      {isCommander && pending && (
        <div className="mt-3 space-y-2">
          {showNote ? (
            <input autoFocus className={cx(inputCls, "py-2 text-[13px]")} placeholder="הערת מפקד (אופציונלי)" value={note} onChange={(ev) => setNote(ev.target.value)} />
          ) : (
            <button onClick={() => setShowNote(true)} className="text-[12px] font-medium text-indigo-600">
              + הוסף הערת מפקד
            </button>
          )}
          <div className="flex gap-2">
            <Button variant="success" className="flex-1" onClick={() => approve(e.id, showNote ? note.trim() : undefined)}>
              <IconCheck size={16} /> אשר
            </Button>
            <Button variant="secondary" className="flex-1 text-rose-600!" onClick={() => reject(e.id, showNote ? note.trim() : undefined)}>
              <IconX size={16} /> דחה
            </Button>
            {onEdit && (
              <Button variant="ghost" onClick={() => onEdit(e)} aria-label="ערוך">
                <IconEdit size={16} />
              </Button>
            )}
          </div>
        </div>
      )}

      {!(isCommander && pending) && canEdit && (
        <div className="mt-2.5 flex justify-end gap-1">
          {onEdit && (
            <Button size="sm" variant="ghost" onClick={() => onEdit(e)}>
              <IconEdit size={14} /> ערוך
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            className="text-rose-600!"
            onClick={() => {
              if (confirm(pending && !isCommander ? "לבטל את הבקשה?" : "למחוק את השיבוץ?")) deleteEntry(e.id);
            }}
          >
            <IconTrash size={14} /> {pending && !isCommander ? "בטל בקשה" : "מחק"}
          </Button>
        </div>
      )}
    </div>
  );
}
