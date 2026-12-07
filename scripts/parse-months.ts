/** Month parsing from free Czech text in encyclopedia.cultivation (pure, no I/O). */

/** Whole-word forms (nominative, genitive, locative), matched against single lower-cased words. */
const MONTH_WORDS: [RegExp, number][] = [
  [/^led(en|na|nu)$/u, 1],
  [/^únor(a|u)?$/u, 2],
  [/^břez(en|na|nu)$/u, 3],
  [/^dub(en|na|nu)$/u, 4],
  [/^květ(en|na|nu)$/u, 5],
  [/^červ(en|na|nu)$/u, 6],
  [/^červen(ec|ce|ci)$/u, 7],
  [/^srp(en|na|nu)$/u, 8],
  [/^září$/u, 9],
  [/^říj(en|na|nu)$/u, 10],
  [/^listopad(u)?$/u, 11],
  [/^prosin(ec|ce|ci)$/u, 12],
];
const ROMAN: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };

type Token = { m: number; at: number; end: number };

function monthTokens(text: string): Token[] {
  const out: Token[] = [];
  for (const match of text.matchAll(/\p{L}+/gu)) {
    const raw = match[0];
    const at = match.index ?? 0;
    const word = raw.toLocaleLowerCase("cs-CZ");
    const hit = MONTH_WORDS.find(([rx]) => rx.test(word));
    if (hit) {
      out.push({ m: hit[1], at, end: at + raw.length });
    } else if (/^(XII|XI|IX|X|VIII|VII|VI|IV|V|III|II|I)$/.test(raw)) {
      out.push({ m: ROMAN[raw], at, end: at + raw.length });
    }
  }
  return out;
}

/** Expand ranges: two month tokens joined by "–", "-", "až" or "do" become a range. */
export function parseMonths(text: string | null | undefined): number[] {
  if (!text) return [];
  const tokens = monthTokens(text);
  const set = new Set<number>();
  for (let i = 0; i < tokens.length; i++) {
    const a = tokens[i];
    const b = tokens[i + 1];
    if (b && /^\s*(–|-|—|až|do)\s*$/u.test(text.slice(a.end, b.at))) {
      let m = a.m;
      for (let guard = 0; guard < 12; guard++) {
        set.add(m);
        if (m === b.m) break;
        m = (m % 12) + 1;
      }
      i++;
      continue;
    }
    set.add(a.m);
  }
  return [...set].sort((x, y) => x - y);
}

/** Harvest estimate: sowing months shifted by harvest_days ("60–90") / 30 */
export function shiftMonths(months: number[], harvestDays: string | null | undefined): number[] {
  const range = harvestDays?.match(/(\d+)\s*(?:–|-|až)\s*(\d+)/);
  const single = harvestDays?.match(/^\s*(\d+)/);
  if (!months.length || (!range && !single)) return [];
  const lo = Number(range ? range[1] : single![1]);
  const hi = Number(range ? range[2] : single![1]);
  if (!lo || lo > 400) return [];
  const set = new Set<number>();
  for (const m of months) {
    for (let d = lo; d <= hi; d += 30) set.add(((m - 1 + Math.round(d / 30)) % 12) + 1);
  }
  return [...set].sort((a, b) => a - b);
}
