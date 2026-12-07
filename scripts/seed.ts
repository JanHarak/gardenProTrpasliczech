/**
 * Seeds the app layer in public (never touches schema encyclopedia):
 *   - name_days, holidays (code lists)
 *   - tips (data/tips.json; crop names → crop_pk)
 *   - crop_profiles for every encyclopedia crop:
 *       curated values from data/crop-profiles.json (months_source = 'curated'),
 *       otherwise months parsed from encyclopedia.cultivation.sowing_cz (months_source = 'parsed')
 *   - crop_neighbors from the curated file
 *
 * Usage: npm run seed            (upserts; safe to re-run)
 *        npm run seed -- --dry   (prints what would be written)
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.
 */
import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { FIXED_HOLIDAYS } from "../src/lib/holidays";
import type { Database } from "../src/lib/supabase/database.types";
import { parseMonths, shiftMonths } from "./parse-months";

const root = join(__dirname, "..");
const dry = process.argv.includes("--dry");

function loadEnv() {
  const file = join(root, ".env.local");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
loadEnv();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY");
const db = createClient<Database>(url, key, { auth: { persistSession: false } });

const readJson = <T,>(rel: string): T | null => (existsSync(join(root, rel)) ? (JSON.parse(readFileSync(join(root, rel), "utf8")) as T) : null);

function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function guessCategory(cat: string | null, name: string): "vegetable" | "fruit" | "herb" | "flower" {
  const c = `${cat ?? ""} ${name}`.toLowerCase();
  if (/květ|jedlé květy|okrasn/.test(c) && !/zelenina/.test(cat?.toLowerCase() ?? "")) return "flower";
  if (/bylin|koření|kořenin|aromatick/.test(c)) return "herb";
  if (/ovocn|ovoce|bobul/.test(c) && !/zelenina/.test(cat?.toLowerCase() ?? "")) return "fruit";
  return "vegetable";
}

function guessRotation(family: string | null, cat: string | null): Database["public"]["Enums"]["rotation_group"] {
  const f = (family ?? "").toLowerCase();
  const c = (cat ?? "").toLowerCase();
  if (/brukvovit/.test(f)) return "brassica";
  if (/bobovit/.test(f)) return "legume";
  if (/amarylk|česnekovit|cibulovit/.test(f)) return "allium";
  if (/lilkovit|tykvovit/.test(f)) return "fruiting";
  if (/kořen|bulv|hlíz/.test(c)) return "root";
  if (/vytrval/.test(c)) return "perennial";
  if (/listov/.test(c)) return "leafy";
  return "other";
}

function guessIcon(cat: string | null, family: string | null): string {
  const c = `${cat ?? ""} ${family ?? ""}`.toLowerCase();
  if (/cibulov|amarylk/.test(c)) return "onion";
  if (/kořen|bulv/.test(c)) return "carrot";
  if (/hlíz/.test(c)) return "potato";
  if (/brukvovit|košťál/.test(c)) return "cabbage";
  if (/lusk|luštěn|bobovit/.test(c)) return "bean";
  if (/tykvovit/.test(c)) return "cucumber";
  if (/lilkovit|plodov/.test(c)) return "tomato";
  if (/bylin|aromatick|koření/.test(c)) return "herb";
  if (/květ/.test(c)) return "flower";
  return "leaf";
}

type Curated = {
  crop_pk: number;
  slug: string;
  app_category: "vegetable" | "fruit" | "herb" | "flower";
  difficulty: "easy" | "medium" | "hard";
  short_description: string;
  icon: string;
  sow_months: number[];
  harvest_months: number[];
  care_months: number[];
  drying_months: number[];
  spacing_cm: number | null;
  row_spacing_cm: number | null;
  depth_cm: number | null;
  frost_hardiness: string;
  rotation_group: Database["public"]["Enums"]["rotation_group"];
  rotation_pause_years: number;
  steps: unknown[];
  tips: string[];
  growth_stages: unknown[];
  yield_kg_per_m2: number | null;
  neighbors_good: number[];
  neighbors_bad: number[];
};

type TipJson = {
  slug: string;
  title: string;
  perex: string;
  body: string;
  steps: string[];
  topic: string;
  crops: string[];
  months: number[];
  difficulty: "easy" | "medium" | "hard";
  weather_trigger: "frost" | "drought" | "storm" | "heat" | null;
  read_minutes: number;
};

async function upsert<T extends keyof Database["public"]["Tables"]>(table: T, rows: Database["public"]["Tables"][T]["Insert"][], onConflict: string) {
  console.log(`${dry ? "[dry] " : ""}${table}: ${rows.length} rows`);
  if (dry || !rows.length) return;
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + 200) as never, { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

async function main() {
  // Code lists
  const names = readJson<Record<string, string>>("data/name-days.json") ?? {};
  await upsert(
    "name_days",
    Object.entries(names).map(([k, v]) => ({ month: Number(k.slice(0, 2)), day: Number(k.slice(3)), names: v })),
    "month,day",
  );
  await upsert(
    "holidays",
    Object.entries(FIXED_HOLIDAYS).map(([k, v]) => ({ month: Number(k.slice(0, 2)), day: Number(k.slice(3)), name: v })),
    "month,day",
  );

  // Crops from the encyclopedia (read through the public view)
  const { data: crops, error } = await db
    .from("crops")
    .select("crop_pk, name, family, encyclopedia_category, sowing_text, harvest_days");
  if (error || !crops) throw new Error(`crops: ${error?.message}`);
  const curated = readJson<Curated[]>("data/crop-profiles.json") ?? [];
  const curatedById = new Map(curated.map((c) => [c.crop_pk, c]));
  const usedSlugs = new Set(curated.map((c) => c.slug));

  const profiles = crops.map((c) => {
    const cur = curatedById.get(c.crop_pk!);
    if (cur) {
      return {
        crop_pk: cur.crop_pk,
        slug: cur.slug,
        app_category: cur.app_category,
        difficulty: cur.difficulty,
        is_common: true,
        short_description: cur.short_description,
        icon: cur.icon,
        sow_months: cur.sow_months,
        harvest_months: cur.harvest_months,
        care_months: cur.care_months,
        drying_months: cur.drying_months,
        spacing_cm: cur.spacing_cm,
        row_spacing_cm: cur.row_spacing_cm,
        depth_cm: cur.depth_cm,
        frost_hardiness: cur.frost_hardiness,
        rotation_group: cur.rotation_group,
        rotation_pause_years: cur.rotation_pause_years,
        steps: cur.steps as Database["public"]["Tables"]["crop_profiles"]["Insert"]["steps"],
        tips: cur.tips,
        growth_stages: cur.growth_stages as Database["public"]["Tables"]["crop_profiles"]["Insert"]["growth_stages"],
        yield_kg_per_m2: cur.yield_kg_per_m2,
        months_source: "curated",
        reviewed: false,
      };
    }
    let slug = slugify(c.name ?? `plodina-${c.crop_pk}`) || `plodina-${c.crop_pk}`;
    if (usedSlugs.has(slug)) slug = `${slug}-${c.crop_pk}`;
    usedSlugs.add(slug);
    const sow = parseMonths(c.sowing_text);
    return {
      crop_pk: c.crop_pk!,
      slug,
      app_category: guessCategory(c.encyclopedia_category, c.name ?? ""),
      is_common: false,
      icon: guessIcon(c.encyclopedia_category, c.family),
      sow_months: sow,
      harvest_months: shiftMonths(sow, c.harvest_days),
      // explicit defaults: a mixed batch upsert sends null for keys missing in some rows
      care_months: [],
      drying_months: [],
      steps: [],
      tips: [],
      growth_stages: [],
      difficulty: null,
      short_description: null,
      spacing_cm: null,
      row_spacing_cm: null,
      depth_cm: null,
      frost_hardiness: null,
      yield_kg_per_m2: null,
      rotation_group: guessRotation(c.family, c.encyclopedia_category),
      rotation_pause_years: /amarylk/i.test(c.family ?? "") ? 4 : 3,
      months_source: sow.length ? "parsed" : "none",
      reviewed: false,
    };
  });
  await upsert("crop_profiles", profiles as Database["public"]["Tables"]["crop_profiles"]["Insert"][], "crop_pk");

  // Neighbours (both directions, curated only)
  const pairs = new Map<string, { crop_pk: number; other_crop_pk: number; relation: "good" | "bad" }>();
  const known = new Set(crops.map((c) => c.crop_pk));
  for (const c of curated) {
    for (const [list, relation] of [[c.neighbors_good, "good"], [c.neighbors_bad, "bad"]] as const) {
      for (const o of list ?? []) {
        if (o === c.crop_pk || !known.has(o)) continue;
        pairs.set(`${c.crop_pk}-${o}`, { crop_pk: c.crop_pk, other_crop_pk: o, relation });
        if (!pairs.has(`${o}-${c.crop_pk}`)) pairs.set(`${o}-${c.crop_pk}`, { crop_pk: o, other_crop_pk: c.crop_pk, relation });
      }
    }
  }
  await upsert("crop_neighbors", [...pairs.values()], "crop_pk,other_crop_pk");

  // Tips (crop names → crop_pk)
  const tips = readJson<TipJson[]>("data/tips.json") ?? [];
  const byName = new Map(crops.map((c) => [c.name, c.crop_pk!]));
  await upsert(
    "tips",
    tips.map((t) => ({
      slug: t.slug,
      title: t.title,
      perex: t.perex,
      body: t.body,
      steps: t.steps,
      topic: t.topic,
      crop_pks: t.crops.map((n) => byName.get(n)).filter((x): x is number => typeof x === "number"),
      months: t.months,
      difficulty: t.difficulty,
      weather_trigger: t.weather_trigger,
      read_minutes: t.read_minutes,
      source: "ZahradniCzech – ukázkový obsah, k ověření",
    })),
    "slug",
  );

  const parsed = profiles.filter((p) => p.months_source === "parsed").length;
  console.log(`crop_profiles: ${curated.length} curated, ${parsed} parsed from text, ${profiles.length - curated.length - parsed} without months`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
