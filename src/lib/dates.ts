/**
 * Czech date helpers. All "calendar dates" are handled as local dates in
 * Europe/Prague and passed around as ISO strings "YYYY-MM-DD".
 */

export const TZ = "Europe/Prague";

export const MONTHS = [
  "leden", "únor", "březen", "duben", "květen", "červen",
  "červenec", "srpen", "září", "říjen", "listopad", "prosinec",
] as const;

/** Genitive month names: "29. listopadu" */
export const MONTHS_GEN = [
  "ledna", "února", "března", "dubna", "května", "června",
  "července", "srpna", "září", "října", "listopadu", "prosince",
] as const;

/** Locative: "Teď v listopadu" */
export const MONTHS_LOC = [
  "lednu", "únoru", "březnu", "dubnu", "květnu", "červnu",
  "červenci", "srpnu", "září", "říjnu", "listopadu", "prosinci",
] as const;

export const MONTHS_SHORT = ["led", "úno", "bře", "dub", "kvě", "čvn", "čvc", "srp", "zář", "říj", "lis", "pro"] as const;
export const MONTH_LETTERS = ["L", "Ú", "B", "D", "K", "Č", "Č", "S", "Z", "Ř", "L", "P"] as const;

/** Index 0 = Sunday (JS getDay) */
export const WEEKDAYS = ["neděle", "pondělí", "úterý", "středa", "čtvrtek", "pátek", "sobota"] as const;
export const WEEKDAYS_SHORT = ["Ne", "Po", "Út", "St", "Čt", "Pá", "So"] as const;

export function capitalize(s: string) {
  return s.charAt(0).toLocaleUpperCase("cs-CZ") + s.slice(1);
}

/** Today in Prague as "YYYY-MM-DD". */
export function todayISO(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Current hour in Prague (0-23). */
export function pragueHour(now: Date = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false }).format(now)) % 24;
}

/** Parse "YYYY-MM-DD" into a Date at local noon (safe against DST edges). */
export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

export function diffDays(fromISO: string, toISOValue: string): number {
  return Math.round((parseISO(toISOValue).getTime() - parseISO(fromISO).getTime()) / 86_400_000);
}

/** "29. 11. 2026" (non-breaking spaces as in Czech typography) */
export function formatShort(iso: string): string {
  const d = parseISO(iso);
  return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`;
}

/** "29. listopadu 2026" */
export function formatLong(iso: string, withYear = true): string {
  const d = parseISO(iso);
  return `${d.getDate()}. ${MONTHS_GEN[d.getMonth()]}${withYear ? ` ${d.getFullYear()}` : ""}`;
}

/** "Neděle 29. listopadu 2026" */
export function formatWithWeekday(iso: string, withYear = true): string {
  const d = parseISO(iso);
  return `${capitalize(WEEKDAYS[d.getDay()])} ${formatLong(iso, withYear)}`;
}

/** "Ne 29. 11. 2026" */
export function formatCompact(iso: string): string {
  const d = parseISO(iso);
  return `${WEEKDAYS_SHORT[d.getDay()]} ${formatShort(iso)}`;
}

/** "Dnes", "Zítra", "Včera", "Za 5 dní", "Před 3 dny" */
export function relativeDay(iso: string, today: string = todayISO()): string {
  const n = diffDays(today, iso);
  if (n === 0) return "Dnes";
  if (n === 1) return "Zítra";
  if (n === -1) return "Včera";
  if (n === 2) return "Pozítří";
  const abs = Math.abs(n);
  const unit = abs >= 2 && abs <= 4 ? "dny" : "dní";
  return n > 0 ? `Za ${abs} ${unit}` : `Před ${abs} ${abs === 1 ? "dnem" : "dny"}`;
}

/** Time "07:30" in Prague */
export function formatTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("cs-CZ", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d);
}

/** ISO date (Prague) of a timestamp */
export function isoOfTimestamp(ts: string | Date): string {
  return todayISO(typeof ts === "string" ? new Date(ts) : ts);
}

/** "Dobré ráno" / "Dobré odpoledne" / "Dobrý večer" */
export function greeting(hour: number = pragueHour()): string {
  if (hour >= 4 && hour < 10) return "Dobré ráno";
  if (hour >= 10 && hour < 12) return "Dobré dopoledne";
  if (hour >= 12 && hour < 18) return "Dobré odpoledne";
  return "Dobrý večer";
}

/**
 * Month grid for a calendar: weeks of ISO dates (null = padding).
 * weekStart: 1 = Monday (default), 0 = Sunday.
 */
export function monthGrid(year: number, month1: number, weekStart: 0 | 1 = 1): (string | null)[][] {
  const first = new Date(year, month1 - 1, 1, 12);
  const daysInMonth = new Date(year, month1, 0).getDate();
  const lead = (first.getDay() - weekStart + 7) % 7;
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(toISO(new Date(year, month1 - 1, d, 12)));
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export function weekdayHeaders(weekStart: 0 | 1 = 1): string[] {
  const order = weekStart === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
  return order.map((i) => WEEKDAYS_SHORT[i]);
}

/** Month (1-12) → season of the Czech garden year */
export function seasonOfMonth(month1: number): "spring" | "summer" | "autumn" | "winter" {
  if (month1 >= 3 && month1 <= 5) return "spring";
  if (month1 >= 6 && month1 <= 8) return "summer";
  if (month1 >= 9 && month1 <= 11) return "autumn";
  return "winter";
}

export const SEASON_LABELS = { spring: "Jaro", summer: "Léto", autumn: "Podzim", winter: "Zima" } as const;

/** Format a number the Czech way: decimal comma, NBSP thousands. */
export function formatNumber(n: number, maxFractionDigits = 1): string {
  return new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: maxFractionDigits }).format(n);
}

/** "−4 °C" with a real minus sign and NBSP */
export function formatTemp(c: number, unit: "C" | "F" = "C"): string {
  const v = unit === "F" ? Math.round(c * 1.8 + 32) : Math.round(c);
  const s = v < 0 ? `−${Math.abs(v)}` : String(v);
  return `${s} °${unit}`;
}

/** "−4°" compact */
export function formatDeg(c: number, unit: "C" | "F" = "C"): string {
  const v = unit === "F" ? Math.round(c * 1.8 + 32) : Math.round(c);
  return `${v < 0 ? `−${Math.abs(v)}` : v}°`;
}

/** Czech plural: plural(3, "zápis", "zápisy", "zápisů") */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  if (n >= 2 && n <= 4) return few;
  return many;
}
