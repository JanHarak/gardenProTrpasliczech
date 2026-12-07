import nameDays from "../../data/name-days.json";
import { holidayOn } from "./holidays";

/**
 * Czech civil calendar (366 names). The same data is seeded into
 * public.name_days; the app reads the bundled copy (static číselník).
 */
const MAP = nameDays as Record<string, string>;

/** Names for an ISO date, e.g. "Zina" */
export function nameDayOn(iso: string): string | null {
  return MAP[iso.slice(5)] ?? null;
}

/** Text for the header: "Svátek má Zina" / state holiday name */
export function nameDayLine(iso: string): string {
  const names = nameDayOn(iso);
  const holiday = holidayOn(iso);
  if (holiday && (!names || names === holiday || holiday.includes(names))) return holiday;
  if (!names) return "";
  return `Svátek ${names.includes(" a ") ? "mají" : "má"} ${names}`;
}

/** Search a name → list of ISO-less "MM-DD" keys (for "Kdy má svátek…") */
export function findNameDay(name: string): string[] {
  const q = name.trim().toLocaleLowerCase("cs-CZ");
  if (!q) return [];
  return Object.entries(MAP)
    .filter(([, v]) => v.toLocaleLowerCase("cs-CZ").split(/\s+a\s+|,\s*/).includes(q))
    .map(([k]) => k);
}
