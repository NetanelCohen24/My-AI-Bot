import type { AppData, AppSettings, Entry, NewEntry, Soldier } from "../types";

export interface Repository {
  readonly mode: "demo" | "supabase";
  load(): Promise<AppData>;
  /** Called whenever data changes elsewhere (another tab / another device). Returns unsubscribe. */
  subscribe(onChange: () => void): () => void;
  createEntry(e: NewEntry): Promise<Entry>;
  updateEntry(id: string, patch: Partial<NewEntry>): Promise<void>;
  deleteEntry(id: string): Promise<void>;
  upsertSoldier(s: Soldier): Promise<void>;
  deleteSoldier(id: string): Promise<void>;
  updateSettings(patch: Partial<Omit<AppSettings, "commander_pin">>): Promise<void>;
  verifyPin(pin: string): Promise<boolean>;
  changePin(oldPin: string, newPin: string): Promise<boolean>;
}
