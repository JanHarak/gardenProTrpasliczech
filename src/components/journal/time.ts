import { TZ } from "@/lib/dates";

/** Pure helpers for Europe/Prague local date/time ↔ UTC timestamps (client + server). */

function partsAt(ts: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ts));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour") % 24, min: get("minute"), s: get("second") };
}

function offsetMinutes(ts: number) {
  const p = partsAt(ts);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s);
  return Math.round((asUtc - Math.floor(ts / 1000) * 1000) / 60000);
}

/** "2026-11-29" + "09:40" (Prague) → ISO UTC timestamp, or null when invalid. */
export function pragueLocalToISO(date: string, time: string): string | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const tm = /^(\d{2}):(\d{2})$/.exec(time);
  if (!dm || !tm) return null;
  const [y, m, d, hh, mm] = [Number(dm[1]), Number(dm[2]), Number(dm[3]), Number(tm[1]), Number(tm[2])];
  if (m < 1 || m > 12 || d < 1 || d > 31 || hh > 23 || mm > 59) return null;
  const asUtc = Date.UTC(y, m - 1, d, hh, mm);
  const check = new Date(asUtc);
  if (check.getUTCDate() !== d || check.getUTCMonth() !== m - 1) return null;
  let ts = asUtc - offsetMinutes(asUtc) * 60000;
  const second = asUtc - offsetMinutes(ts) * 60000;
  if (second !== ts) ts = second;
  return new Date(ts).toISOString();
}

/** Timestamp → { date: "YYYY-MM-DD", time: "HH:MM" } in Prague. */
export function isoToPragueLocal(ts: string | number | Date): { date: string; time: string } {
  const p = partsAt(new Date(ts).getTime());
  const pad = (n: number) => String(n).padStart(2, "0");
  return { date: `${p.y}-${pad(p.m)}-${pad(p.d)}`, time: `${pad(p.h)}:${pad(p.min)}` };
}
