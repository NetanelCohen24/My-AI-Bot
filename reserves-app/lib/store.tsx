"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AppData, AppSettings, Entry, NewEntry, Soldier } from "./types";
import { createRepository, DemoRepository, supabaseConfigured, type Repository } from "./repo";
import { DEMO_DEFAULT_TODAY, LS_KEYS } from "./constants";
import { localTodayISO } from "./dates";
import { buildGrid, type ScheduleGrid } from "./schedule";

interface Toast {
  id: number;
  text: string;
  tone: "ok" | "err" | "info";
}

interface Store {
  ready: boolean;
  error: string | null;
  mode: "demo" | "supabase";
  data: AppData;
  grid: ScheduleGrid;
  today: string;
  currentUser: Soldier | null;
  isCommander: boolean;
  pending: Entry[];
  toasts: Toast[];
  setCurrentUser(id: string | null): void;
  unlockCommander(pin: string): Promise<boolean>;
  lockCommander(): void;
  createEntry(e: NewEntry): Promise<Entry | null>;
  updateEntry(id: string, patch: Partial<NewEntry>): Promise<void>;
  deleteEntry(id: string): Promise<void>;
  approve(id: string, note?: string): Promise<void>;
  reject(id: string, note?: string): Promise<void>;
  upsertSoldier(s: Soldier): Promise<void>;
  deleteSoldier(id: string): Promise<void>;
  updateSettings(patch: Partial<Omit<AppSettings, "commander_pin">>): Promise<void>;
  changePin(oldPin: string, newPin: string): Promise<boolean>;
  setDemoToday(d: string | null): void;
  resetDemo(): Promise<void>;
  toast(text: string, tone?: Toast["tone"]): void;
}

const Ctx = createContext<Store | null>(null);

const EMPTY: AppData = {
  soldiers: [],
  entries: [],
  settings: { unit_name: "", cycle_start: "2027-02-07", cycle_end: "2027-04-06", commander_pin: "" },
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const repoRef = useRef<Repository | null>(null);
  const [data, setData] = useState<AppData>(EMPTY);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [isCommander, setIsCommander] = useState(false);
  const [demoToday, setDemoTodayState] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [realToday, setRealToday] = useState<string | null>(null);
  const mode: "demo" | "supabase" = supabaseConfigured() ? "supabase" : "demo";

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  const reload = useCallback(async () => {
    if (!repoRef.current) return;
    try {
      const d = await repoRef.current.load();
      d.soldiers.sort((a, b) => a.sort_order - b.sort_order);
      setData(d);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    const repo = createRepository();
    repoRef.current = repo;
    // Hydrate per-device state from browser storage (unavailable during SSR).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUserId(localStorage.getItem(LS_KEYS.user));
    setRealToday(localTodayISO());
    setIsCommander(sessionStorage.getItem(LS_KEYS.commander) === "1");
    if (repo.mode === "demo") setDemoTodayState(localStorage.getItem(LS_KEYS.demoToday) ?? DEMO_DEFAULT_TODAY);
    reload().finally(() => setReady(true));
    const unsub = repo.subscribe(() => void reload());
    return unsub;
  }, [reload]);

  const today = mode === "demo" && demoToday ? demoToday : (realToday ?? data.settings.cycle_start);

  const grid = useMemo(
    () => buildGrid(data.soldiers, data.entries, data.settings.cycle_start, data.settings.cycle_end),
    [data]
  );

  const currentUser = data.soldiers.find((s) => s.id === userId) ?? null;
  const pending = useMemo(
    () => data.entries.filter((e) => e.status === "pending").sort((a, b) => a.start_date.localeCompare(b.start_date)),
    [data.entries]
  );

  const run = useCallback(
    async <T,>(fn: (r: Repository) => Promise<T>, okMsg?: string): Promise<T | null> => {
      try {
        const res = await fn(repoRef.current as Repository);
        await reload();
        if (okMsg) toast(okMsg);
        return res;
      } catch (e) {
        toast(`שגיאה: ${e instanceof Error ? e.message : String(e)}`, "err");
        return null;
      }
    },
    [reload, toast]
  );

  const store: Store = {
    ready,
    error,
    mode,
    data,
    grid,
    today,
    currentUser,
    isCommander,
    pending,
    toasts,
    setCurrentUser(id) {
      if (id) localStorage.setItem(LS_KEYS.user, id);
      else localStorage.removeItem(LS_KEYS.user);
      setUserId(id);
    },
    async unlockCommander(pin) {
      const ok = (await run((r) => r.verifyPin(pin))) === true;
      if (ok) {
        sessionStorage.setItem(LS_KEYS.commander, "1");
        setIsCommander(true);
      }
      return ok;
    },
    lockCommander() {
      sessionStorage.removeItem(LS_KEYS.commander);
      setIsCommander(false);
    },
    createEntry: (e) => run((r) => r.createEntry(e)),
    updateEntry: async (id, patch) => void (await run((r) => r.updateEntry(id, patch))),
    deleteEntry: async (id) => void (await run((r) => r.deleteEntry(id), "נמחק")),
    approve: async (id, note) =>
      void (await run(
        (r) => r.updateEntry(id, { status: "approved", ...(note !== undefined ? { commander_note: note } : {}) }),
        "הבקשה אושרה ✓"
      )),
    reject: async (id, note) =>
      void (await run(
        (r) => r.updateEntry(id, { status: "rejected", ...(note !== undefined ? { commander_note: note } : {}) }),
        "הבקשה נדחתה"
      )),
    upsertSoldier: async (s) => void (await run((r) => r.upsertSoldier(s), "נשמר")),
    deleteSoldier: async (id) => void (await run((r) => r.deleteSoldier(id), "החייל הוסר")),
    updateSettings: async (p) => void (await run((r) => r.updateSettings(p), "ההגדרות נשמרו")),
    changePin: async (o, n) => (await run((r) => r.changePin(o, n))) === true,
    setDemoToday(d) {
      if (d) localStorage.setItem(LS_KEYS.demoToday, d);
      else localStorage.removeItem(LS_KEYS.demoToday);
      setDemoTodayState(d ?? DEMO_DEFAULT_TODAY);
    },
    async resetDemo() {
      const r = repoRef.current;
      if (r instanceof DemoRepository) {
        r.reset();
        await reload();
        toast("נתוני ההדגמה אופסו");
      }
    },
    toast,
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside provider");
  return s;
}
