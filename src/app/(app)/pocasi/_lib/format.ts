import { WEEKDAYS_SHORT, parseISO } from "@/lib/dates";

/** Typographic minus and rounding: −4 */
export function deg(n: number): string {
  const r = Math.round(n);
  return r < 0 ? `−${Math.abs(r)}` : String(r === 0 ? 0 : r);
}

/** Decimal comma, one decimal at most: 0,4 */
export function num1(n: number): string {
  const r = Math.round(n * 10) / 10;
  return String(r).replace(".", ",").replace("-", "−");
}

/** "Po 30." */
export function dayShort(iso: string): string {
  const d = parseISO(iso);
  return `${WEEKDAYS_SHORT[d.getDay()]} ${d.getDate()}.`;
}

/** "07:31" from "2026-12-07T07:31" (Open-Meteo local time strings) */
export function hhmm(localIso: string): string {
  const t = localIso.split("T")[1] ?? "";
  const [h, m] = t.split(":");
  return h ? `${Number(h)}:${m ?? "00"}` : "";
}

/** "9:40" in Prague for a timestamp */
export function pragueClock(ts: string | Date): string {
  const d = typeof ts === "string" ? new Date(ts) : ts;
  return new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", hour: "numeric", minute: "2-digit" }).format(d);
}

/** "Čt 3. 12. 6:00" for an ISO timestamp with offset */
export function capTime(ts: string | null): string {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", weekday: "short", day: "numeric", month: "numeric", hour: "numeric", minute: "2-digit" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const wd = get("weekday");
  const wdCap = wd ? wd.charAt(0).toLocaleUpperCase("cs-CZ") + wd.slice(1) : "";
  return `${wdCap} ${get("day")}. ${get("month")}. ${get("hour")}:${get("minute")}`.trim();
}

/** km/h → m/s with decimal comma */
export function ms(kmh: number): string {
  return num1(kmh / 3.6);
}
