import type { AppSettings, StatusType } from "./types";

export const DEFAULT_SETTINGS: AppSettings = {
  unit_name: "מחלקה 2 · פלוגה ב׳",
  cycle_start: "2027-02-07",
  cycle_end: "2027-04-06",
  commander_pin: "1234",
};

export interface StatusMeta {
  label: string;
  short: string;
  emoji: string;
  /** solid swatch */
  solid: string;
  /** soft cell background */
  soft: string;
  /** text color on soft */
  text: string;
  /** border color (used for dashed pending) */
  border: string;
  ring: string;
  hex: string;
}

export const STATUS_META: Record<StatusType, StatusMeta> = {
  home: {
    label: "בבית / יציאה",
    short: "בבית",
    emoji: "🟢",
    solid: "bg-emerald-500",
    soft: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-500",
    ring: "ring-emerald-500",
    hex: "#10b981",
  },
  base: {
    label: "בבסיס / סוגר שבת",
    short: "בבסיס",
    emoji: "🔴",
    solid: "bg-rose-500",
    soft: "bg-rose-50",
    text: "text-rose-700",
    border: "border-rose-500",
    ring: "ring-rose-500",
    hex: "#f43f5e",
  },
  special: {
    label: "אירוע מיוחד / אילוץ",
    short: "אירוע",
    emoji: "🟡",
    solid: "bg-amber-400",
    soft: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-400",
    ring: "ring-amber-400",
    hex: "#f59e0b",
  },
  medical: {
    label: "בלת״ם / רפואי",
    short: "רפואי",
    emoji: "🔵",
    solid: "bg-sky-500",
    soft: "bg-sky-50",
    text: "text-sky-700",
    border: "border-sky-500",
    ring: "ring-sky-500",
    hex: "#0ea5e9",
  },
};

export const STATUS_ORDER: StatusType[] = ["base", "home", "special", "medical"];

export const LS_KEYS = {
  user: "miluim.currentUser",
  commander: "miluim.commanderUnlocked",
  demoData: "miluim.demoData.v1",
  demoToday: "miluim.demoToday",
  view: "miluim.boardView",
};

/** Default "today" for demo mode so the dashboard looks alive before the cycle starts. */
export const DEMO_DEFAULT_TODAY = "2027-02-24";
