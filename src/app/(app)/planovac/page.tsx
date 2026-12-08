import type { Metadata } from "next";
import { requireOnboarded } from "@/lib/app-context";
import { seasonOfMonth, todayISO } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { Planner } from "./_components/Planner";
import { fetchCropContext } from "./_lib/crop-context";
import { CROP_COLS, toCropInfo } from "./_lib/crops";
import { normRotation } from "./_lib/geometry";
import type { DiaryEntry, PlanItem, PlanPlanting } from "./_lib/types";

export const metadata: Metadata = { title: "Plánovač zahrady" };

export default async function PlannerPage({ searchParams }: PageProps<"/planovac">) {
  const ctx = await requireOnboarded();
  const garden = ctx.garden;
  const sp = await searchParams;
  const rawCrop = Array.isArray(sp.plodina) ? sp.plodina[0] : sp.plodina;
  const pendingPk = rawCrop && /^\d+$/.test(rawCrop) ? Number(rawCrop) : null;

  const supabase = await createClient();
  const { data: itemRows } = await supabase.from("garden_items").select("*").eq("garden_id", garden.id).order("created_at");
  const items: PlanItem[] = (itemRows ?? []).map((r) => ({
    id: r.id,
    kind: r.kind,
    name: r.name,
    x: Number(r.x),
    y: Number(r.y),
    width: Number(r.width),
    length: Number(r.length),
    rotation: normRotation(Number(r.rotation)),
    plantable: r.plantable,
    source: r.source,
    confirmed: r.confirmed,
    needs_check: r.needs_check,
  }));

  const ids = items.map((i) => i.id);
  const [{ data: plantRows }, { data: diaryRows }, { data: commonRows }] = await Promise.all([
    ids.length
      ? supabase.from("plantings").select("id, garden_item_id, crop_pk, year, season, plant_count").in("garden_item_id", ids)
      : Promise.resolve({ data: [] as PlanPlanting[] }),
    supabase
      .from("journal_entries")
      .select("id, garden_item_id, occurred_at, text")
      .eq("garden_id", garden.id)
      .not("garden_item_id", "is", null)
      .order("occurred_at", { ascending: false })
      .limit(100),
    supabase.from("crops").select(CROP_COLS).eq("is_common", true).order("name").limit(40),
  ]);
  const plantings: PlanPlanting[] = (plantRows ?? []).map((p) => ({ ...p, crop_pk: Number(p.crop_pk) }));
  const diary: DiaryEntry[] = (diaryRows ?? []).map((d) => ({ id: d.id, itemId: d.garden_item_id!, date: d.occurred_at, text: d.text }));

  const pks = [...new Set(plantings.map((p) => p.crop_pk))];
  if (pendingPk) pks.push(pendingPk);
  const cropCtx = await fetchCropContext(pks);
  const common = (commonRows ?? []).map(toCropInfo).filter((c) => c !== null);

  const today = todayISO();
  const year = Number(today.slice(0, 4));
  const season = seasonOfMonth(Number(today.slice(5, 7)));

  return (
    <Planner
      garden={{
        id: garden.id,
        name: garden.name,
        width: Number(garden.width_m),
        length: Number(garden.length_m),
        northRotation: Number(garden.north_rotation),
        boundaryApproximate: garden.boundary_approximate,
        setupDismissed: garden.setup_dismissed,
        outline: garden.outline ?? null,
        origin: garden.origin ?? null,
      }}
      initialItems={items}
      initialPlantings={plantings}
      crops={[...cropCtx.crops, ...common]}
      rels={cropCtx.rels}
      commonCropPks={common.map((c) => c.crop_pk)}
      diary={diary}
      currentYear={year}
      currentSeason={season}
      pendingCropPk={pendingPk}
      readOnly={garden.role === "viewer"}
    />
  );
}
