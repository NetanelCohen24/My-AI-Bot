import type { AppData, Entry, Soldier, StatusType, ApprovalStatus } from "./types";
import { DEFAULT_SETTINGS } from "./constants";
import { addDays, cycleWeeks } from "./dates";

export const DEMO_SOLDIERS: Soldier[] = [
  { id: "s1", name: "יונתן לוי", role: "סמל מחלקה", sort_order: 1 },
  { id: "s2", name: "עומר כהן", role: "קשר", sort_order: 2 },
  { id: "s3", name: "איתי מזרחי", role: "נגביסט", sort_order: 3 },
  { id: "s4", name: "נועם אברהם", role: "חובש", sort_order: 4 },
  { id: "s5", name: "דניאל פרץ", role: "לוחם", sort_order: 5 },
  { id: "s6", name: "רועי ביטון", role: "צלף", sort_order: 6 },
];

let counter = 0;
function mk(
  soldier_id: string,
  type: StatusType,
  start_date: string,
  end_date: string,
  title: string,
  opts: Partial<Pick<Entry, "note" | "commander_note" | "created_by">> & { status?: ApprovalStatus; created?: string } = {}
): Entry {
  counter++;
  // Rotation blocks are "published" first; personal events are approved later, so they win ties.
  const day = type === "special" || type === "medical" ? 20 : 5;
  const created =
    opts.created ?? `2027-01-${String(day).padStart(2, "0")}T${String(8 + Math.floor(counter / 60)).padStart(2, "0")}:${String(counter % 60).padStart(2, "0")}:00.000Z`;
  return {
    id: `demo-${counter}`,
    soldier_id,
    type,
    start_date,
    end_date,
    title,
    note: opts.note ?? "",
    status: opts.status ?? "approved",
    commander_note: opts.commander_note ?? "",
    created_by: opts.created_by ?? "commander",
    created_at: created,
    updated_at: created,
  };
}

export function buildDemoData(): AppData {
  counter = 0;
  const { cycle_start, cycle_end } = DEFAULT_SETTINGS;
  const pairs = [
    ["s1", "s2"],
    ["s3", "s4"],
    ["s5", "s6"],
  ];
  const entries: Entry[] = [];
  const weeks = cycleWeeks(cycle_start, cycle_end);

  weeks.forEach((w, wi) => {
    const sun = w.start;
    const fri = addDays(sun, 5);
    if (fri > cycle_end) {
      // Final short week: everyone on base until release day.
      for (const s of DEMO_SOLDIERS) {
        entries.push(mk(s.id, "base", w.days[0], w.days[w.days.length - 1], "שבוע סיום · זיכוי ציוד ושחרור"));
      }
      return;
    }
    let closers = [...pairs[wi % 3]];
    // Week 4: Omer has his brother's wedding → swaps with Daniel.
    if (wi === 3) closers = ["s1", "s5"];

    for (const s of DEMO_SOLDIERS) {
      if (closers.includes(s.id)) {
        entries.push(mk(s.id, "base", sun, addDays(sun, 6), "סוגר שבת"));
        // Comp leave after closing: Sunday–Monday of next week.
        const nextSun = addDays(sun, 7);
        if (addDays(nextSun, 1) <= cycle_end) {
          entries.push(mk(s.id, "home", nextSun, addDays(nextSun, 1), "יציאת פיצוי אחרי סגירה"));
        }
      } else {
        entries.push(mk(s.id, "base", sun, addDays(sun, 3), "שגרת פעילות"));
        entries.push(mk(s.id, "home", addDays(sun, 4), addDays(sun, 6), "יציאה הביתה לסופ״ש"));
      }
    }
  });

  // Approved special events & medical
  entries.push(
    mk("s3", "special", "2027-02-16", "2027-02-16", "מבחן בסטטיסטיקה", {
      note: "מבחן מועד א׳ באוניברסיטת ת״א, 09:00",
      created_by: "s3",
      commander_note: "בהצלחה! חוזר עד 18:00",
    }),
    mk("s4", "medical", "2027-02-22", "2027-02-23", "בדיקות + גימלים", {
      note: "תור לאורתופד בקופ״ח",
      created_by: "s4",
    }),
    mk("s5", "medical", "2027-03-02", "2027-03-02", "תור לרופא מומחה", { created_by: "s5" }),
    mk("s2", "special", "2027-03-04", "2027-03-06", "חתונה של אח שלי 💍", {
      note: "החתונה ביום ה׳ באולמי ״גני יהודה״. דניאל סוגר במקומי.",
      created_by: "s2",
      commander_note: "מאושר. דניאל מחליף בסגירה.",
    }),
    mk("s6", "special", "2027-03-10", "2027-03-10", "ברית לאחיין", { created_by: "s6", note: "בבוקר, חוזר בצהריים" }),
    mk("s1", "special", "2027-03-18", "2027-03-18", "יום הולדת 30 🎂", { created_by: "s1", note: "על המחלקה העוגה" })
  );

  // A rejected request (shows commander note flow)
  entries.push(
    mk("s4", "home", "2027-03-01", "2027-03-02", "יציאה לסידורים", {
      status: "rejected",
      created_by: "s4",
      note: "צריך לסדר משהו בבנק",
      commander_note: "חוסר בכוח אדם באותו שבוע, נסה את שבוע 6",
      created: "2027-02-20T18:12:00.000Z",
    })
  );

  // Open requests waiting for the commander
  entries.push(
    mk("s3", "special", "2027-03-11", "2027-03-12", "מבחן סוף סמסטר", {
      status: "pending",
      created_by: "s3",
      note: "מבחן באלגוריתמים ביום ה׳. יודע שאני אמור לסגור – אפשר להחליף עם רועי?",
      created: "2027-02-23T20:40:00.000Z",
    }),
    mk("s6", "home", "2027-03-24", "2027-03-25", "יום הולדת לבת שלי", {
      status: "pending",
      created_by: "s6",
      note: "הבת שלי חוגגת 5 בגן ביום ד׳",
      created: "2027-02-24T07:15:00.000Z",
    }),
    mk("s5", "base", "2027-03-26", "2027-03-27", "הצעת סגירה במקום יונתן", {
      status: "pending",
      created_by: "s5",
      note: "מציע לסגור את סופ״ש 26–27/3 במקום יונתן, בתמורה ליציאה בסופ״ש 2–3/4",
      created: "2027-02-24T09:02:00.000Z",
    })
  );

  return {
    soldiers: DEMO_SOLDIERS,
    entries,
    settings: { ...DEFAULT_SETTINGS },
  };
}
