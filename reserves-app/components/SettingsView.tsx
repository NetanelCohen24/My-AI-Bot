"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { DEMO_DEFAULT_TODAY } from "@/lib/constants";
import { fmtFull } from "@/lib/dates";
import { uid } from "@/lib/id";
import type { Soldier } from "@/lib/types";
import { Avatar, Button, Card, CardHeader, Field, cx, inputCls } from "./ui";
import { IconCalendar, IconChevronLeft, IconLock, IconLogout, IconPlus, IconShield, IconTrash, IconUser } from "./icons";

export function SettingsView({ onCalendar, onUnitCalendar, onPin }: { onCalendar: () => void; onUnitCalendar: () => void; onPin: () => void }) {
  const { currentUser, setCurrentUser, isCommander, lockCommander, mode, data } = useStore();
  const idx = data.soldiers.findIndex((s) => s.id === currentUser?.id);

  return (
    <div className="space-y-3">
      <h2 className="text-[17px] font-bold tracking-tight">הגדרות</h2>

      <Card>
        <CardHeader title="הפרופיל שלי" icon={<IconUser size={16} />} />
        <div className="flex items-center gap-3 px-4 pb-4">
          {currentUser && <Avatar name={currentUser.name} index={idx} size={44} />}
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold">{currentUser?.name}</p>
            <p className="text-[12px] text-zinc-500">{currentUser?.role}</p>
          </div>
          <Button size="sm" onClick={() => setCurrentUser(null)}>
            <IconLogout size={14} /> החלף משתמש
          </Button>
        </div>
        <button onClick={onCalendar} className="flex w-full items-center gap-3 border-t border-zinc-100 px-4 py-3 text-start hover:bg-zinc-50">
          <IconCalendar size={18} className="text-zinc-400" />
          <span className="flex-1 text-[14px] font-medium">הוסף ליומן שלי (.ics / Google)</span>
          <IconChevronLeft size={16} className="text-zinc-300" />
        </button>
      </Card>

      {isCommander ? (
        <>
          <Card>
            <CardHeader title="מצב מפקד פעיל" icon={<IconShield size={16} />} action={<Button size="sm" onClick={lockCommander}><IconLock size={14} /> נעל</Button>} />
            <button onClick={onUnitCalendar} className="flex w-full items-center gap-3 border-t border-zinc-100 px-4 py-3 text-start hover:bg-zinc-50">
              <IconCalendar size={18} className="text-zinc-400" />
              <span className="flex-1 text-[14px] font-medium">ייצוא יומן אירועים מיוחדים של כל המחלקה</span>
              <IconChevronLeft size={16} className="text-zinc-300" />
            </button>
          </Card>
          <SoldiersEditor />
          <UnitSettings />
          <PinChanger />
        </>
      ) : (
        <Card>
          <button onClick={onPin} className="flex w-full items-center gap-3 px-4 py-3.5 text-start hover:bg-zinc-50">
            <IconShield size={18} className="text-indigo-500" />
            <span className="flex-1">
              <span className="block text-[14px] font-medium">כניסה למצב מפקד</span>
              <span className="block text-[12px] text-zinc-500">עריכת חיילים, אישור בקשות, ייצוא יומן מחלקתי</span>
            </span>
            <IconChevronLeft size={16} className="text-zinc-300" />
          </button>
        </Card>
      )}

      {mode === "demo" && <DemoControls />}

      <p className="px-1 pt-2 text-center text-[11px] text-zinc-400">
        {mode === "supabase" ? "מחובר ל־Supabase · סנכרון בזמן אמת בין כל המכשירים" : "מצב הדגמה · הנתונים נשמרים מקומית בדפדפן זה בלבד"}
      </p>
    </div>
  );
}

function SoldiersEditor() {
  const { data, upsertSoldier, deleteSoldier } = useStore();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ name: string; role: string }>({ name: "", role: "" });

  const startEdit = (s: Soldier) => {
    setEditing(s.id);
    setDraft({ name: s.name, role: s.role });
  };
  const save = async (s: Soldier) => {
    if (!draft.name.trim()) return;
    await upsertSoldier({ ...s, name: draft.name.trim(), role: draft.role.trim() });
    setEditing(null);
  };
  const move = async (i: number, dir: -1 | 1) => {
    const a = data.soldiers[i];
    const b = data.soldiers[i + dir];
    if (!a || !b) return;
    await upsertSoldier({ ...a, sort_order: b.sort_order });
    await upsertSoldier({ ...b, sort_order: a.sort_order });
  };
  const add = async () => {
    const id = uid();
    const order = Math.max(0, ...data.soldiers.map((s) => s.sort_order)) + 1;
    await upsertSoldier({ id, name: `חייל ${data.soldiers.length + 1}`, role: "לוחם", sort_order: order });
    setEditing(id);
    setDraft({ name: `חייל ${data.soldiers.length + 1}`, role: "לוחם" });
  };

  return (
    <Card>
      <CardHeader title={`חיילי המחלקה (${data.soldiers.length})`} action={<Button size="sm" onClick={add}><IconPlus size={14} /> הוסף</Button>} />
      <ul className="divide-y divide-zinc-100 border-t border-zinc-100">
        {data.soldiers.map((s, i) => (
          <li key={s.id} className="px-4 py-2.5">
            {editing === s.id ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input className={cx(inputCls, "py-2 text-[14px]")} value={draft.name} placeholder="שם מלא" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                  <input className={cx(inputCls, "py-2 text-[14px]")} value={draft.role} placeholder="תפקיד" onChange={(e) => setDraft({ ...draft, role: e.target.value })} />
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="primary" onClick={() => save(s)}>שמור</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>ביטול</Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="ms-auto text-rose-600!"
                    onClick={() => confirm(`להסיר את ${s.name} וכל השיבוצים שלו?`) && deleteSoldier(s.id)}
                  >
                    <IconTrash size={14} /> הסר
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Avatar name={s.name} index={i} size={30} />
                <button className="min-w-0 flex-1 text-start" onClick={() => startEdit(s)}>
                  <span className="block truncate text-[14px] font-medium">{s.name}</span>
                  <span className="block text-[12px] text-zinc-500">{s.role}</span>
                </button>
                <div className="flex">
                  <button className="rounded-lg px-2 py-1 text-zinc-400 hover:bg-zinc-100 disabled:opacity-20" disabled={i === 0} onClick={() => move(i, -1)} aria-label="העלה">▲</button>
                  <button className="rounded-lg px-2 py-1 text-zinc-400 hover:bg-zinc-100 disabled:opacity-20" disabled={i === data.soldiers.length - 1} onClick={() => move(i, 1)} aria-label="הורד">▼</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function UnitSettings() {
  const { data, updateSettings } = useStore();
  const [name, setName] = useState(data.settings.unit_name);
  const [start, setStart] = useState(data.settings.cycle_start);
  const [end, setEnd] = useState(data.settings.cycle_end);
  const dirty = name !== data.settings.unit_name || start !== data.settings.cycle_start || end !== data.settings.cycle_end;
  return (
    <Card>
      <CardHeader title="פרטי הסבב" sub={`${fmtFull(data.settings.cycle_start)} – ${fmtFull(data.settings.cycle_end)}`} />
      <div className="space-y-3 px-4 pb-4">
        <Field label="שם היחידה">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="תחילת סבב">
            <input type="date" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="סיום סבב">
            <input type="date" className={inputCls} value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        <Button variant="primary" disabled={!dirty || !name.trim() || start > end} onClick={() => updateSettings({ unit_name: name.trim(), cycle_start: start, cycle_end: end })}>
          שמור
        </Button>
      </div>
    </Card>
  );
}

function PinChanger() {
  const { changePin, toast } = useStore();
  const [oldPin, setOld] = useState("");
  const [newPin, setNew] = useState("");
  const valid = /^\d{4}$/.test(oldPin) && /^\d{4}$/.test(newPin);
  const submit = async () => {
    const ok = await changePin(oldPin, newPin);
    if (ok) {
      toast("קוד ה־PIN עודכן");
      setOld("");
      setNew("");
    } else toast("הקוד הנוכחי שגוי", "err");
  };
  return (
    <Card>
      <CardHeader title="שינוי קוד PIN למפקד" icon={<IconLock size={16} />} />
      <div className="grid grid-cols-2 gap-2 px-4">
        <Field label="קוד נוכחי">
          <input className={inputCls} inputMode="numeric" maxLength={4} type="password" value={oldPin} onChange={(e) => setOld(e.target.value.replace(/\D/g, ""))} />
        </Field>
        <Field label="קוד חדש (4 ספרות)">
          <input className={inputCls} inputMode="numeric" maxLength={4} type="password" value={newPin} onChange={(e) => setNew(e.target.value.replace(/\D/g, ""))} />
        </Field>
      </div>
      <div className="px-4 py-3">
        <Button variant="primary" disabled={!valid} onClick={submit}>עדכן קוד</Button>
      </div>
    </Card>
  );
}

function DemoControls() {
  const { today, setDemoToday, resetDemo, data } = useStore();
  return (
    <Card className="border-dashed">
      <CardHeader title="כלי הדגמה" sub="זמינים רק במצב הדגמה (ללא Supabase)" />
      <div className="space-y-3 px-4 pb-4">
        <Field label="״היום״ לצורך הדגמה" hint="מאפשר לראות את הדשבורד כאילו אנחנו באמצע הסבב">
          <input
            type="date"
            className={inputCls}
            value={today}
            min={data.settings.cycle_start}
            max={data.settings.cycle_end}
            onChange={(e) => e.target.value && setDemoToday(e.target.value)}
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setDemoToday(DEMO_DEFAULT_TODAY)}>
            חזור ל־{fmtFull(DEMO_DEFAULT_TODAY)}
          </Button>
          <Button size="sm" className="text-rose-600!" onClick={() => confirm("לאפס את כל נתוני ההדגמה?") && resetDemo()}>
            אפס נתוני דמה
          </Button>
        </div>
      </div>
    </Card>
  );
}
