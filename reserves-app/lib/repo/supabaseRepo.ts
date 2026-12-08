import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { AppData, AppSettings, Entry, NewEntry, Soldier } from "../types";
import type { Repository } from "./types";
import { DEFAULT_SETTINGS } from "../constants";

export class SupabaseRepository implements Repository {
  readonly mode = "supabase" as const;
  private sb: SupabaseClient;

  constructor(url: string, anonKey: string) {
    this.sb = createClient(url, anonKey, { auth: { persistSession: false } });
  }

  private ok<T>(res: { data: T; error: { message: string } | null }): T {
    if (res.error) throw new Error(res.error.message);
    return res.data;
  }

  async load(): Promise<AppData> {
    const [soldiers, entries, settings] = await Promise.all([
      this.sb.from("soldiers").select("*").order("sort_order"),
      this.sb.from("entries").select("*").order("start_date"),
      this.sb.from("app_settings").select("unit_name,cycle_start,cycle_end").eq("id", 1).maybeSingle(),
    ]);
    const s = this.ok(settings) as Omit<AppSettings, "commander_pin"> | null;
    return {
      soldiers: this.ok(soldiers) as Soldier[],
      entries: this.ok(entries) as Entry[],
      // The PIN never leaves the database; it is checked by an RPC.
      settings: { ...DEFAULT_SETTINGS, ...(s ?? {}), commander_pin: "" },
    };
  }

  subscribe(onChange: () => void) {
    const ch = this.sb
      .channel("miluim-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "entries" }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "soldiers" }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings" }, onChange)
      .subscribe();
    return () => {
      this.sb.removeChannel(ch);
    };
  }

  async createEntry(e: NewEntry) {
    const res = await this.sb.from("entries").insert(e).select().single();
    return this.ok(res) as Entry;
  }

  async updateEntry(id: string, patch: Partial<NewEntry>) {
    this.ok(await this.sb.from("entries").update(patch).eq("id", id));
  }

  async deleteEntry(id: string) {
    this.ok(await this.sb.from("entries").delete().eq("id", id));
  }

  async upsertSoldier(s: Soldier) {
    this.ok(await this.sb.from("soldiers").upsert(s));
  }

  async deleteSoldier(id: string) {
    this.ok(await this.sb.from("soldiers").delete().eq("id", id));
  }

  async updateSettings(patch: Partial<Omit<AppSettings, "commander_pin">>) {
    this.ok(await this.sb.from("app_settings").update(patch).eq("id", 1));
  }

  async verifyPin(pin: string) {
    const res = await this.sb.rpc("verify_commander_pin", { p_pin: pin });
    return this.ok(res) === true;
  }

  async changePin(oldPin: string, newPin: string) {
    const res = await this.sb.rpc("change_commander_pin", { p_old: oldPin, p_new: newPin });
    return this.ok(res) === true;
  }
}
