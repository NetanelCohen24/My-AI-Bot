import type { AppData, AppSettings, Entry, NewEntry, Soldier } from "../types";
import type { Repository } from "./types";
import { LS_KEYS } from "../constants";
import { buildDemoData } from "../demoData";
import { uid } from "../id";

const CHANNEL = "miluim-demo";

function read(): AppData {
  try {
    const raw = localStorage.getItem(LS_KEYS.demoData);
    if (raw) return JSON.parse(raw) as AppData;
  } catch {
    /* corrupted → rebuild */
  }
  const fresh = buildDemoData();
  localStorage.setItem(LS_KEYS.demoData, JSON.stringify(fresh));
  return fresh;
}

export class DemoRepository implements Repository {
  readonly mode = "demo" as const;
  private bc: BroadcastChannel | null =
    typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CHANNEL) : null;

  private write(data: AppData) {
    localStorage.setItem(LS_KEYS.demoData, JSON.stringify(data));
    this.bc?.postMessage("changed");
  }

  async load() {
    return read();
  }

  subscribe(onChange: () => void) {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === LS_KEYS.demoData) onChange();
    };
    const onMsg = () => onChange();
    window.addEventListener("storage", onStorage);
    this.bc?.addEventListener("message", onMsg);
    return () => {
      window.removeEventListener("storage", onStorage);
      this.bc?.removeEventListener("message", onMsg);
    };
  }

  async createEntry(e: NewEntry) {
    const data = read();
    const now = new Date().toISOString();
    const entry: Entry = { ...e, id: uid(), created_at: now, updated_at: now };
    data.entries.push(entry);
    this.write(data);
    return entry;
  }

  async updateEntry(id: string, patch: Partial<NewEntry>) {
    const data = read();
    data.entries = data.entries.map((e) =>
      e.id === id ? { ...e, ...patch, updated_at: new Date().toISOString() } : e
    );
    this.write(data);
  }

  async deleteEntry(id: string) {
    const data = read();
    data.entries = data.entries.filter((e) => e.id !== id);
    this.write(data);
  }

  async upsertSoldier(s: Soldier) {
    const data = read();
    const idx = data.soldiers.findIndex((x) => x.id === s.id);
    if (idx >= 0) data.soldiers[idx] = s;
    else data.soldiers.push(s);
    this.write(data);
  }

  async deleteSoldier(id: string) {
    const data = read();
    data.soldiers = data.soldiers.filter((s) => s.id !== id);
    data.entries = data.entries.filter((e) => e.soldier_id !== id);
    this.write(data);
  }

  async updateSettings(patch: Partial<Omit<AppSettings, "commander_pin">>) {
    const data = read();
    data.settings = { ...data.settings, ...patch };
    this.write(data);
  }

  async verifyPin(pin: string) {
    return read().settings.commander_pin === pin;
  }

  async changePin(oldPin: string, newPin: string) {
    const data = read();
    if (data.settings.commander_pin !== oldPin) return false;
    data.settings.commander_pin = newPin;
    this.write(data);
    return true;
  }

  reset() {
    this.write(buildDemoData());
  }
}
