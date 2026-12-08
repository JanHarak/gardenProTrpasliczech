import type { Metadata } from "next";
import { Page, PageHeader } from "@/components/ui";
import { pragueLocalToISO, isoToPragueLocal } from "@/components/journal/time";
import { PHOTO_BUCKET } from "@/components/journal/types";
import { displayName, requireOnboarded } from "@/lib/app-context";
import { addDays, capitalize, diffDays, formatCompact, formatTemp, formatWithWeekday, MONTHS, parseISO, todayISO, WEEKDAYS } from "@/lib/dates";
import { JOURNAL_TYPES } from "@/lib/labels";
import { nameDayLine } from "@/lib/namedays";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { JournalType, WeatherSnapshot } from "@/lib/types";
import { getForecastSafe, weatherSnapshot } from "@/lib/weather";
import { JournalFilters, type FilterState } from "./_components/JournalFilters";
import { JournalWorkspace } from "./_components/JournalWorkspace";
import type { CropRef, DayGroup, Draft, ItemOption, MonthGroup, TimelineEntry } from "./_components/model";
import { JournalAside, PrevYearCard, type HarvestRow, type PrevYear } from "./_components/Sidebar";
import { isUuid } from "./_lib/entries";

export const metadata: Metadata = { title: "Deník" };

const LIMIT = 300;
const SIGNED_URL_TTL = 60 * 60;

function one(v: string | string[] | undefined): string | null {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.trim() ? s.trim() : null;
}

function weatherText(w: unknown): string | null {
  if (!w || typeof w !== "object") return null;
  const s = w as Partial<WeatherSnapshot>;
  if (typeof s.temp !== "number") return null;
  return s.label ? `${formatTemp(s.temp)}, ${s.label.toLocaleLowerCase("cs-CZ")}` : formatTemp(s.temp);
}

/** Current Prague date/time (module helper, kept out of the render body). */
function nowLocal() {
  return isoToPragueLocal(Date.now());
}

function dayLabel(iso: string, today: string): string {
  const d = parseISO(iso);
  const short = `${d.getDate()}. ${d.getMonth() + 1}.${iso.slice(0, 4) !== today.slice(0, 4) ? ` ${d.getFullYear()}` : ""}`;
  const n = diffDays(iso, today);
  if (n === 0) return `Dnes · ${WEEKDAYS[d.getDay()]} ${short}`;
  if (n === 1) return `Včera · ${WEEKDAYS[d.getDay()]} ${short}`;
  return `${capitalize(WEEKDAYS[d.getDay()])} ${short}`;
}

export default async function JournalPage(props: PageProps<"/denik">) {
  const ctx = await requireOnboarded();
  const garden = ctx.garden;
  const sp = await props.searchParams;
  const supabase = await createClient();
  const today = todayISO();
  const thisYear = today.slice(0, 4);

  const typParam = one(sp.typ);
  const rokParam = one(sp.rok);
  const filters: FilterState = {
    typ: JOURNAL_TYPES.includes(typParam as JournalType) ? (typParam as JournalType) : null,
    zahon: isUuid(one(sp.zahon)) ? one(sp.zahon) : null,
    plodina: /^\d{1,12}$/.test(one(sp.plodina) ?? "") ? one(sp.plodina) : null,
    fotky: one(sp.fotky) === "1",
    rok: /^\d{4}$/.test(rokParam ?? "") ? rokParam : null,
  };
  const fromTaskParam = one(sp["z-ukolu"]);
  const fromTaskId = isUuid(fromTaskParam) ? fromTaskParam : null;
  // ?datum=YYYY-MM-DD from the calendar ("Zapsat tento den do deníku"); future days are ignored.
  const datumParam = one(sp.datum);
  const datum = datumParam && pragueLocalToISO(datumParam, "12:00") && datumParam <= today ? datumParam : null;

  // Scope to the selected garden (plus the user's own garden-less entries). We no
  // longer filter by user_id: RLS returns the user's own entries plus every entry
  // of a garden shared with them, so a shared garden's whole diary is visible.
  const gardenScope = `garden_id.eq.${garden.id},garden_id.is.null`;
  const yearRange = (y: string) => [pragueLocalToISO(`${y}-01-01`, "00:00")!, pragueLocalToISO(`${Number(y) + 1}-01-01`, "00:00")!] as const;

  // Timeline (type is filtered in memory so the chips can show counts)
  let timelineQ = supabase
    .from("journal_entries")
    .select("id, user_id, occurred_at, type, text, garden_item_id, crop_pk, weather, photos, from_task_id, harvest_kg")
    .or(gardenScope)
    .order("occurred_at", { ascending: false })
    .limit(LIMIT);
  if (filters.zahon) timelineQ = timelineQ.eq("garden_item_id", filters.zahon);
  if (filters.plodina) timelineQ = timelineQ.eq("crop_pk", Number(filters.plodina));
  if (filters.fotky) timelineQ = timelineQ.filter("photos", "neq", "{}");
  if (filters.rok) {
    const [from, to] = yearRange(filters.rok);
    timelineQ = timelineQ.gte("occurred_at", from).lt("occurred_at", to);
  }

  const harvestYear = filters.rok ?? thisYear;
  const [hFrom, hTo] = yearRange(harvestYear);
  const lastYear = `${Number(thisYear) - 1}${today.slice(4)}`;
  const prevFrom = pragueLocalToISO(addDays(lastYear, -3), "00:00")!;
  const prevTo = pragueLocalToISO(addDays(lastYear, 4), "00:00")!;
  const monthFrom = pragueLocalToISO(`${today.slice(0, 7)}-01`, "00:00")!;

  const [timelineRes, itemsRes, harvestRes, prevRes, monthRes, cropUseRes, oldestRes, taskRes, forecast] = await Promise.all([
    timelineQ,
    supabase.from("garden_items").select("id, name, plantable").eq("garden_id", garden.id).order("plantable", { ascending: false }).order("name"),
    supabase.from("journal_entries").select("crop_pk, harvest_kg").or(gardenScope).eq("type", "harvest").not("harvest_kg", "is", null).gte("occurred_at", hFrom).lt("occurred_at", hTo).limit(2000),
    supabase.from("journal_entries").select("occurred_at, text, weather").or(gardenScope).gte("occurred_at", prevFrom).lt("occurred_at", prevTo).limit(50),
    supabase.from("journal_entries").select("occurred_at").or(gardenScope).gte("occurred_at", monthFrom).limit(1000),
    supabase.from("journal_entries").select("crop_pk").or(gardenScope).not("crop_pk", "is", null).limit(2000),
    supabase.from("journal_entries").select("occurred_at").or(gardenScope).order("occurred_at", { ascending: true }).limit(1).maybeSingle(),
    fromTaskId ? supabase.from("tasks").select("id, title, type, crop_pk, garden_item_id").eq("id", fromTaskId).maybeSingle() : Promise.resolve({ data: null }),
    getForecastSafe(garden.lat, garden.lon),
  ]);

  if (timelineRes.error) console.error("journal timeline", timelineRes.error);
  const rows = timelineRes.data ?? [];
  const items: ItemOption[] = (itemsRes.data ?? []).map((i) => ({ id: i.id, name: i.name }));
  const itemMap = new Map(items.map((i) => [i.id, i]));
  const task = taskRes.data;

  // Crop names for everything on the page
  const cropIds = new Set<number>();
  for (const r of rows) if (r.crop_pk) cropIds.add(r.crop_pk);
  for (const r of harvestRes.data ?? []) if (r.crop_pk) cropIds.add(r.crop_pk);
  for (const r of cropUseRes.data ?? []) if (r.crop_pk) cropIds.add(r.crop_pk);
  if (filters.plodina) cropIds.add(Number(filters.plodina));
  if (task?.crop_pk) cropIds.add(task.crop_pk);
  const { data: cropRows } = cropIds.size
    ? await supabase.from("crops").select("crop_pk, name, slug").in("crop_pk", [...cropIds])
    : { data: [] as { crop_pk: number | null; name: string | null; slug: string | null }[] };
  const cropMap = new Map<number, CropRef>();
  for (const c of cropRows ?? []) if (c.crop_pk != null && c.name) cropMap.set(c.crop_pk, { cropPk: c.crop_pk, name: c.name, slug: c.slug });

  // Signed URLs for photos of the shown entries (private bucket)
  const typeFiltered = filters.typ ? rows.filter((r) => r.type === filters.typ) : rows;
  const paths = typeFiltered.flatMap((r) => r.photos ?? []);
  const urlMap = new Map<string, string>();
  if (paths.length) {
    const { data: signed, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, SIGNED_URL_TTL);
    if (error) console.error("journal signed urls", error);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urlMap.set(s.path, s.signedUrl);
    // Photos authored by other members of a shared garden live outside the user's
    // storage folder, so the user client cannot sign them. Every path here comes
    // from an entry that already passed RLS (can_view_garden), so signing the rest
    // with the admin client is safe.
    const missing = [...new Set(paths.filter((p) => !urlMap.has(p)))];
    if (missing.length) {
      const admin = createAdminClient();
      const { data: adminSigned, error: adminErr } = await admin.storage.from(PHOTO_BUCKET).createSignedUrls(missing, SIGNED_URL_TTL);
      if (adminErr) console.error("journal signed urls (admin)", adminErr);
      for (const s of adminSigned ?? []) if (s.path && s.signedUrl) urlMap.set(s.path, s.signedUrl);
    }
  }

  // Names of co-authors on a shared garden (profiles are own-read only; these authors
  // are members of a garden the user can view, so the admin lookup is scoped and safe).
  const authorMap = new Map<string, string>();
  const otherAuthorIds = [...new Set(typeFiltered.map((r) => r.user_id).filter((id) => id !== ctx.userId))];
  if (otherAuthorIds.length) {
    const admin = createAdminClient();
    const { data: authors } = await admin.from("profiles").select("id, first_name, last_name, nickname").in("id", otherAuthorIds);
    for (const a of authors ?? []) authorMap.set(a.id, displayName(a));
  }

  // Timeline grouped by month → day
  const months: MonthGroup[] = [];
  for (const r of typeFiltered) {
    const local = isoToPragueLocal(r.occurred_at);
    const own = r.user_id === ctx.userId;
    const entry: TimelineEntry = {
      id: r.id,
      type: r.type,
      text: r.text,
      date: local.date,
      time: local.time,
      item: r.garden_item_id ? (itemMap.get(r.garden_item_id) ?? null) : null,
      crop: r.crop_pk ? (cropMap.get(r.crop_pk) ?? null) : null,
      weather: weatherText(r.weather),
      photos: (r.photos ?? []).map((p) => ({ path: p, url: urlMap.get(p) ?? null })),
      fromTask: Boolean(r.from_task_id),
      harvestKg: r.harvest_kg,
      own,
      author: own ? null : (authorMap.get(r.user_id) ?? "Člen zahrady"),
    };
    const mKey = local.date.slice(0, 7);
    let month = months.at(-1);
    if (!month || month.key !== mKey) {
      const mi = Number(mKey.slice(5)) - 1;
      month = { key: mKey, label: `${capitalize(MONTHS[mi])} ${mKey.slice(0, 4)}`, days: [] };
      months.push(month);
    }
    let day: DayGroup | undefined = month.days.at(-1);
    if (!day || day.date !== local.date) {
      day = { date: local.date, label: dayLabel(local.date, today), entries: [] };
      month.days.push(day);
    }
    day.entries.push(entry);
  }

  const counts = { all: rows.length, sow: 0, harvest: 0, care: 0, observe: 0 } as Record<JournalType | "all", number>;
  for (const r of rows) counts[r.type]++;

  // Sidebar data
  const prevCandidates = (prevRes.data ?? []).map((r) => ({ ...r, date: isoToPragueLocal(r.occurred_at).date }));
  prevCandidates.sort((a, b) => Math.abs(diffDays(lastYear, a.date)) - Math.abs(diffDays(lastYear, b.date)));
  const prevRow = prevCandidates[0];
  const prev: PrevYear = prevRow ? { date: prevRow.date, weather: weatherText(prevRow.weather), text: prevRow.text } : null;

  const activeDays = new Set((monthRes.data ?? []).map((r) => isoToPragueLocal(r.occurred_at).date));

  const harvestMap = new Map<string, number>();
  for (const r of harvestRes.data ?? []) {
    const name = (r.crop_pk && cropMap.get(r.crop_pk)?.name) || "Bez plodiny";
    harvestMap.set(name, (harvestMap.get(name) ?? 0) + Number(r.harvest_kg ?? 0));
  }
  const harvest: HarvestRow[] = [...harvestMap.entries()].map(([name, kg]) => ({ name, kg })).sort((a, b) => b.kg - a.kg);

  const oldestYear = oldestRes.data ? isoToPragueLocal(oldestRes.data.occurred_at).date.slice(0, 4) : thisYear;
  const years: string[] = [];
  for (let y = Number(thisYear); y >= Number(oldestYear); y--) years.push(String(y));
  const usedCrops = [...new Set((cropUseRes.data ?? []).map((r) => r.crop_pk!))]
    .map((pk) => cropMap.get(pk))
    .filter((c): c is CropRef => Boolean(c))
    .sort((a, b) => a.name.localeCompare(b.name, "cs"));
  if (filters.plodina && !usedCrops.some((c) => String(c.cropPk) === filters.plodina)) {
    const c = cropMap.get(Number(filters.plodina));
    if (c) usedCrops.unshift(c);
  }

  // Prefill from ?z-ukolu= or ?plodina=
  const snap = weatherSnapshot(forecast);
  const weatherHint = snap ? `${formatTemp(snap.temp)}, ${snap.label.toLocaleLowerCase("cs-CZ")}` : null;
  let prefill: Draft | null = null;
  const now = nowLocal();
  // Keep the current time of day, also when the date comes from ?datum=.
  const base: Draft = { id: null, type: "care", date: datum ?? now.date, time: now.time, text: "", gardenItemId: null, crop: null, harvestKg: "", fromTaskId: null, fromTaskTitle: null, photos: [] };
  if (task) {
    const t = task.type as string;
    prefill = {
      ...base,
      type: (JOURNAL_TYPES as string[]).includes(t) ? (t as JournalType) : "care",
      text: task.title,
      gardenItemId: task.garden_item_id && itemMap.has(task.garden_item_id) ? task.garden_item_id : null,
      crop: task.crop_pk ? (cropMap.get(task.crop_pk) ?? null) : null,
      fromTaskId: task.id,
      fromTaskTitle: task.title,
    };
  } else if (filters.plodina && cropMap.get(Number(filters.plodina))) {
    prefill = { ...base, crop: cropMap.get(Number(filters.plodina))! };
  } else if (datum) {
    prefill = base;
  }

  const anyFilter = Boolean(filters.typ || filters.zahon || filters.plodina || filters.fotky || filters.rok);
  const nameDay = nameDayLine(today);

  return (
    <Page wide>
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_440px] flex-col gap-[18px]">
          <PageHeader
            eyebrow={
              <>
                <span className="min-[600px]:hidden">{formatCompact(today)}</span>
                <span className="max-[599px]:hidden">{formatWithWeekday(today)}</span>
                {nameDay ? ` · ${nameDay}` : ""}
              </>
            }
            title={
              <>
                <span className="min-[600px]:hidden">Deník</span>
                <span className="max-[599px]:hidden">Zahrádkářský deník</span>
              </>
            }
          />
          <div className="min-[600px]:hidden">
            <PrevYearCard prev={prev} compact headingId="ago-m-h" />
          </div>
          <JournalWorkspace
            key={`${fromTaskId ?? ""}|${datum ?? ""}|${filters.plodina ?? ""}`}
            userId={ctx.userId}
            gardenId={garden.id}
            canEdit={garden.role !== "viewer"}
            items={items}
            weatherHint={weatherHint}
            prefill={prefill}
            autoOpen={Boolean(task || datum)}
            months={months}
            truncated={rows.length >= LIMIT}
            emptyText={anyFilter ? "Pro tento filtr zatím nemáte žádné zápisy." : "Zatím tu nic není. Zapište, co jste dnes na zahradě dělali."}
            filters={<JournalFilters state={filters} counts={counts} items={items} crops={usedCrops} years={years} />}
          />
        </div>
        <JournalAside prev={prev} today={today} activeDays={activeDays} harvestYear={harvestYear} harvest={harvest} />
      </div>
    </Page>
  );
}
