export type StatusType = "home" | "base" | "special" | "medical";
export type ApprovalStatus = "approved" | "pending" | "rejected";

export interface Soldier {
  id: string;
  name: string;
  role: string;
  sort_order: number;
}

export interface Entry {
  id: string;
  soldier_id: string;
  type: StatusType;
  start_date: string; // YYYY-MM-DD (inclusive)
  end_date: string; // YYYY-MM-DD (inclusive)
  title: string;
  note: string;
  status: ApprovalStatus;
  commander_note: string;
  created_by: string; // soldier id or "commander"
  created_at: string; // ISO
  updated_at: string; // ISO
}

export interface AppSettings {
  unit_name: string;
  cycle_start: string;
  cycle_end: string;
  commander_pin: string;
}

export interface AppData {
  soldiers: Soldier[];
  entries: Entry[];
  settings: AppSettings;
}

export type NewEntry = Omit<Entry, "id" | "created_at" | "updated_at">;
