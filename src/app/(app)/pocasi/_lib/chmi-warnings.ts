import "server-only";

import { unstable_cache } from "next/cache";

/**
 * Official ČHMÚ weather warnings (SIVS) from the open data CAP 1.2 feed:
 * https://opendata.chmi.cz/meteorology/weather/alerts/cap/
 *
 * The directory holds one file per issue ("alert_cap_50_DDHHMM.xml", the
 * name repeats every month, so the newest file is chosen by its modification
 * time). Each file is a full snapshot of all warnings for the Czech Republic,
 * one <info> per phenomenon and language, areas listed per kraj with the ORP
 * codes (CISORP) inside. Files are ~2 MB, so the parsed, compact result is
 * cached (15 min) instead of the raw response.
 */

const BASE = "https://opendata.chmi.cz/meteorology/weather/alerts/cap/";
export const CHMI_WARNINGS_URL = "https://vystrahy-cr.chmi.cz/";

export type ChmiLevel = 1 | 2 | 3 | 4;

export type ChmiWarning = {
  id: string;
  event: string;
  level: ChmiLevel;
  levelLabel: string;
  color: "green" | "yellow" | "orange" | "red";
  /** "výhled" = early outlook (Výhled jevů), otherwise a real warning */
  outlook: boolean;
  onset: string | null;
  expires: string | null;
  description: string;
  instruction: string;
  areas: string[];
  /** onset in the future (computed per request) */
  upcoming?: boolean;
};

export type ChmiResult = { ok: true; issued: string | null; warnings: ChmiWarning[] } | { ok: false };

const MONTHS: Record<string, number> = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };

function decode(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&")
    .trim();
}

function tag(xml: string, name: string): string | null {
  const m = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]) : null;
}

/** Pick the newest "alert_cap_50_*.xml" from the nginx directory listing. */
async function latestFile(signal: AbortSignal): Promise<string> {
  const res = await fetch(BASE, { cache: "no-store", signal });
  if (!res.ok) throw new Error(`ČHMÚ listing ${res.status}`);
  const html = await res.text();
  const re = /href="(alert_cap_50_\d+\.xml)"[^\n]*?(\d{2})-([A-Za-z]{3})-(\d{4}) (\d{2}):(\d{2})/g;
  let best: { file: string; t: number } | null = null;
  for (const m of html.matchAll(re)) {
    const t = Date.UTC(Number(m[4]), MONTHS[m[3]] ?? 0, Number(m[2]), Number(m[5]), Number(m[6]));
    if (!best || t > best.t) best = { file: m[1], t };
  }
  if (!best) throw new Error("ČHMÚ listing: no CAP file");
  return best.file;
}

function parseLevel(info: string): { level: ChmiLevel; color: ChmiWarning["color"]; label: string } | null {
  const params = [...info.matchAll(/<parameter>\s*<valueName>([\s\S]*?)<\/valueName>\s*<value>([\s\S]*?)<\/value>\s*<\/parameter>/g)];
  const p = params.find((x) => x[1].trim() === "awareness_level");
  if (!p) return null;
  const [num, color] = p[2].split(";").map((s) => s.trim().toLowerCase());
  const level = Math.min(4, Math.max(1, Number(num) || 1)) as ChmiLevel;
  const c = (["green", "yellow", "orange", "red"].includes(color) ? color : level >= 4 ? "red" : level === 3 ? "orange" : "yellow") as ChmiWarning["color"];
  const label = { 1: "zelený stupeň", 2: "nízký stupeň", 3: "vysoký stupeň", 4: "extrémní stupeň" }[level];
  return { level, color: c, label };
}

function parseCap(xml: string): { issued: string | null; warnings: ChmiWarning[] } {
  const issued = tag(xml, "sent");
  const out: ChmiWarning[] = [];
  const infos = xml.match(/<info>[\s\S]*?<\/info>/g) ?? [];
  infos.forEach((info, idx) => {
    if (tag(info, "language") !== "cs") return;
    const responseType = tag(info, "responseType");
    if (responseType === "None") return; // "Žádná výstraha …"
    const lvl = parseLevel(info);
    if (!lvl || lvl.level < 2) return;
    const event = tag(info, "event") ?? "Výstraha";
    const areas = [...info.matchAll(/<areaDesc>([\s\S]*?)<\/areaDesc>/g)].map((m) => decode(m[1]));
    out.push({
      id: `${idx}-${event}`,
      event,
      level: lvl.level,
      levelLabel: lvl.label,
      color: lvl.color,
      outlook: /výhled/i.test(event),
      onset: tag(info, "onset"),
      expires: tag(info, "expires"),
      description: (tag(info, "description") ?? "").replace(/\s*\n\s*/g, " ").slice(0, 400),
      instruction: (tag(info, "instruction") ?? "").replace(/\s*\n\s*/g, " ").slice(0, 400),
      areas,
    });
  });
  return { issued, warnings: out };
}

const loadAll = unstable_cache(
  async () => {
    const signal = AbortSignal.timeout(8000);
    const file = await latestFile(signal);
    const res = await fetch(BASE + file, { cache: "no-store", signal });
    if (!res.ok) throw new Error(`ČHMÚ CAP ${res.status}`);
    return parseCap(await res.text());
  },
  ["chmi-cap-warnings-v1"],
  { revalidate: 900 },
);

/** Stems of the 14 kraje as they appear in CAP areaDesc ("Kraj Vysočina", "kraje Olomoucký a Zlínský"). */
const KRAJ_STEMS = [
  "praha", "středočes", "jihočes", "plzeň", "karlovar", "ústeck", "libereck", "královéhradeck",
  "pardubick", "vysočin", "jihomorav", "olomouck", "zlínsk", "moravskoslez",
];

export function regionStem(region: string | null | undefined): string | null {
  if (!region) return null;
  const r = region.toLocaleLowerCase("cs-CZ");
  return KRAJ_STEMS.find((s) => r.includes(s)) ?? null;
}

/**
 * Valid and upcoming warnings for the garden's kraj. Returns { ok: false }
 * when the feed is unreachable or unparsable (the page then links to chmi.cz).
 */
export async function chmiWarningsFor(region: string | null | undefined): Promise<ChmiResult & { matched?: boolean }> {
  try {
    const all = await loadAll();
    const stem = regionStem(region);
    if (!stem) return { ok: true, issued: all.issued, warnings: [], matched: false };
    const now = Date.now();
    const warnings = all.warnings
      .filter((w) => !w.expires || Date.parse(w.expires) > now)
      .filter((w) => w.areas.some((a) => a.toLocaleLowerCase("cs-CZ").includes(stem)))
      .sort((a, b) => Number(a.outlook) - Number(b.outlook) || b.level - a.level || (a.onset ?? "").localeCompare(b.onset ?? ""));
    // the same phenomenon can be split into several infos (one per area group)
    const seen = new Set<string>();
    const unique = warnings.filter((w) => {
      const k = `${w.event}|${w.onset}|${w.expires}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    return { ok: true, issued: all.issued, warnings: unique.map((w) => ({ ...w, upcoming: w.onset ? Date.parse(w.onset) > now : false })), matched: true };
  } catch (err) {
    console.error("chmi warnings", err);
    return { ok: false };
  }
}

/** Garden advice for an official warning (by phenomenon keywords). */
export function gardenAdviceFor(event: string): string {
  const e = event.toLocaleLowerCase("cs-CZ");
  if (/vítr|větr|vichřic/.test(e)) return "Zatižte netkanou textilii a fólie, uvažte mladé stromky ke kůlu, ukliďte lehké nádoby.";
  if (/bouř|kroupy|krupobit/.test(e)) return "Přivažte vysoké rostliny, zakryjte skleník a pařeniště, ukliďte nářadí a lehké předměty.";
  if (/mráz|nízk.*tepl|nízké teploty/.test(e)) return "Zakryjte citlivé rostliny textilií nebo chvojím, nádoby přeneste ke zdi domu, vypusťte vodu z hadic.";
  if (/sníh|sněh|sněžen/.test(e)) return "Setřeste sníh z keřů a jehličnanů, aby nepolámal větve; zkontrolujte střechu skleníku.";
  if (/náledí|námraz|kluzk/.test(e)) return "Na zahradě choďte opatrně; ze stromů a fólií námrazu neotloukejte, počkejte na oblevu.";
  if (/déšť|dešť|srážk|povod/.test(e)) return "Uvolněte odtok ze sudů na dešťovku, záhony ve svahu zamulčujte, práce v půdě odložte.";
  if (/vysok.*tepl|vedro/.test(e)) return "Zalévejte ráno ke kořenům, záhony namulčujte a citlivé rostliny přistiňte.";
  if (/požár|sucho/.test(e)) return "Nepalte listí ani větve, zalévejte ráno a šetřete vodou.";
  return "Sledujte vývoj počasí a práce na zahradě přizpůsobte výstraze.";
}
