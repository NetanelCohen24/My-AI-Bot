"use client";

import { useStore } from "@/lib/store";
import { fmtFull } from "@/lib/dates";
import { Avatar } from "./ui";
import { IconChevronLeft } from "./icons";

export function UserPicker() {
  const { data, setCurrentUser, mode } = useStore();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-[max(3rem,env(safe-area-inset-top))] pb-10">
      <div className="mb-8">
        <div className="mb-5 inline-flex size-12 items-center justify-center rounded-2xl bg-zinc-900 shadow-lg">
          <div className="grid grid-cols-2 gap-1">
            <span className="size-3 rounded-[4px] bg-rose-500" />
            <span className="size-3 rounded-[4px] bg-emerald-500" />
            <span className="size-3 rounded-[4px] bg-amber-400" />
            <span className="size-3 rounded-[4px] border-2 border-dashed border-sky-400" />
          </div>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">מי אתה?</h1>
        <p className="mt-1 text-[15px] text-zinc-500">
          {data.settings.unit_name} · סבב {fmtFull(data.settings.cycle_start)} – {fmtFull(data.settings.cycle_end)}
        </p>
      </div>

      <ul className="space-y-2">
        {data.soldiers.map((s, i) => (
          <li key={s.id}>
            <button
              onClick={() => setCurrentUser(s.id)}
              className="group flex w-full items-center gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-3.5 text-start shadow-xs transition hover:border-zinc-300 active:scale-[0.99]"
            >
              <Avatar name={s.name} index={i} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-zinc-900">{s.name}</span>
                <span className="block text-[13px] text-zinc-500">{s.role}</span>
              </span>
              <IconChevronLeft className="text-zinc-300 transition group-hover:-translate-x-0.5 group-hover:text-zinc-500" />
            </button>
          </li>
        ))}
      </ul>

      <p className="mt-auto pt-10 text-center text-[12px] text-zinc-400">
        הבחירה נשמרת במכשיר זה בלבד · ניתן להחליף בהגדרות
        {mode === "demo" && <span className="mt-1 block">מצב הדגמה · נתוני דמה מקומיים</span>}
      </p>
    </main>
  );
}
