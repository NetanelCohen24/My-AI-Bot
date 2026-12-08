"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import type { ApprovalStatus, Entry } from "@/lib/types";
import { EmptyState, Segmented } from "./ui";
import { EntryCard } from "./EntryCard";
import { IconInbox } from "./icons";

type Scope = "mine" | "all";
type Filter = "pending" | "approved" | "rejected";

export function RequestsView({ onEdit }: { onEdit: (e: Entry) => void }) {
  const { data, currentUser, isCommander } = useStore();
  const [scope, setScope] = useState<Scope>(isCommander ? "all" : "mine");
  const [filter, setFilter] = useState<Filter>("pending");

  // "Requests" are entries a soldier submitted, plus all special/medical events (routine rotation blocks are excluded)
  const isRequest = (e: Entry) => e.created_by !== "commander" || e.type === "special" || e.type === "medical" || e.status !== "approved";
  const list = data.entries
    .filter(isRequest)
    .filter((e) => (scope === "mine" ? e.soldier_id === currentUser?.id : true))
    .filter((e) => e.status === (filter as ApprovalStatus))
    .sort((a, b) => (filter === "pending" ? a.start_date.localeCompare(b.start_date) : b.updated_at.localeCompare(a.updated_at)));

  const count = (f: Filter) =>
    data.entries.filter(isRequest).filter((e) => (scope === "mine" ? e.soldier_id === currentUser?.id : true) && e.status === f).length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-bold tracking-tight">בקשות ואירועים</h2>
        <Segmented
          value={scope}
          onChange={setScope}
          options={[
            { value: "mine", label: "שלי" },
            { value: "all", label: "כל המחלקה" },
          ]}
        />
      </div>
      <Segmented
        className="w-full"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "pending", label: `⏳ ממתינות · ${count("pending")}` },
          { value: "approved", label: `מאושרות · ${count("approved")}` },
          { value: "rejected", label: `נדחו · ${count("rejected")}` },
        ]}
      />
      {list.length === 0 ? (
        <EmptyState
          icon={<IconInbox size={22} />}
          title={filter === "pending" ? "אין בקשות ממתינות" : "אין פריטים להצגה"}
          sub={scope === "mine" ? "לחץ על + כדי להגיש בקשה חדשה" : undefined}
        />
      ) : (
        <div className="space-y-2.5">
          {list.map((e) => (
            <EntryCard key={e.id} e={e} onEdit={onEdit} showSoldier={scope === "all"} />
          ))}
        </div>
      )}
    </div>
  );
}
