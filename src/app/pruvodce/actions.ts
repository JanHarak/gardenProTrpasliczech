"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAppContext } from "@/lib/app-context";
import { formatTemp } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import { getForecastSafe } from "@/lib/weather";
import type { CadastreSelection } from "@/app/(app)/zahrada/nova/_lib/geo";
import { insertGardenRow } from "@/app/(app)/zahrada/nova/_lib/create";
import { gardenDimensions, starterItems } from "./starter";

type GardenType = Database["public"]["Enums"]["garden_type"];
type GardenSize = Database["public"]["Enums"]["garden_size"];
type Experience = Database["public"]["Enums"]["experience_level"];

export type WizardInput = {
  location: { municipality: string; region: string | null; postcode: string | null; lat: number; lon: number } | null;
  gardenType: GardenType | null;
  size: GardenSize | null;
  cropPks: number[];
  unsure: boolean;
  experience: Experience | null;
  nickname: string;
  notify: { frost: boolean; drought: boolean; tasks: boolean; nameday: boolean };
  digestTime: string;
  /** 1–4: last step the user reached */
  step: number;
  /** When set, the garden is founded from this cadastre selection instead of a generic rectangle. */
  cadastre: CadastreSelection | null;
};

export type WizardResult = { ok: true } | { ok: false; error: string };

const GARDEN_TYPES: GardenType[] = ["house", "cottage", "allotment", "balcony"];
const SIZES: GardenSize[] = ["lt50", "50_200", "200_500", "gt500"];
const LEVELS: Experience[] = ["beginner", "intermediate", "advanced"];
const TIMES = ["06:00", "07:00", "08:00", "18:00"];

/** Short weather line for the live preview ("4 °C, Zataženo · v úterý mráz −4 °C"). */
export async function previewWeather(lat: number, lon: number): Promise<string | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const f = await getForecastSafe(lat, lon);
  if (!f) return null;
  let line = `${formatTemp(f.current.temp)}, ${f.current.label.toLocaleLowerCase("cs-CZ")}`;
  const frost = f.upcoming.slice(1, 7).find((d) => d.min <= -1);
  if (frost) {
    const wd = ["v neděli", "v pondělí", "v úterý", "ve středu", "ve čtvrtek", "v pátek", "v sobotu"][new Date(frost.date + "T12:00:00").getDay()];
    line += ` · ${wd} mráz ${formatTemp(frost.min)}`;
  }
  return line;
}

function sanitize(input: WizardInput) {
  const loc = input.location;
  const location =
    loc && typeof loc.municipality === "string" && loc.municipality.trim() && Number.isFinite(loc.lat) && Number.isFinite(loc.lon) && Math.abs(loc.lat) <= 90 && Math.abs(loc.lon) <= 180
      ? {
          municipality: loc.municipality.trim().slice(0, 120),
          region: loc.region?.trim().slice(0, 120) || null,
          postcode: loc.postcode?.replace(/\s+/g, "").slice(0, 10) || null,
          lat: loc.lat,
          lon: loc.lon,
        }
      : null;
  return {
    location,
    gardenType: input.gardenType && GARDEN_TYPES.includes(input.gardenType) ? input.gardenType : null,
    size: input.size && SIZES.includes(input.size) ? input.size : null,
    cropPks: Array.from(new Set((input.cropPks ?? []).filter((n) => Number.isInteger(n) && n > 0))).slice(0, 200),
    experience: input.experience && LEVELS.includes(input.experience) ? input.experience : null,
    nickname: (input.nickname ?? "").trim().slice(0, 60),
    notify: {
      frost: Boolean(input.notify?.frost),
      drought: Boolean(input.notify?.drought),
      tasks: Boolean(input.notify?.tasks),
      nameday: Boolean(input.notify?.nameday),
    },
    digestTime: TIMES.includes(input.digestTime) ? input.digestTime : "07:00",
    step: Math.max(0, Math.min(5, Math.round(input.step || 0))),
    cadastre: sanitizeCadastre(input.cadastre),
  };
}

/** Gate the cadastre selection; detailed clamping happens in insertGardenRow. */
function sanitizeCadastre(c: CadastreSelection | null): CadastreSelection | null {
  if (!c) return null;
  const ok = Number.isFinite(c.width) && c.width >= 1 && c.width <= 999 && Number.isFinite(c.length) && c.length >= 1 && c.length <= 999 && Number.isFinite(c.lat) && Number.isFinite(c.lon);
  return ok ? c : null;
}

/**
 * Writes the wizard answers: garden (+ starter objects when new), profile,
 * preferences and crops. `complete` = the user pressed "Dokončit";
 * otherwise "Dokončit později" saves what is known so far.
 */
async function save(input: WizardInput, complete: boolean): Promise<WizardResult> {
  const ctx = await getAppContext();
  const v = sanitize(input);
  if (complete) {
    if (!v.location) return { ok: false, error: "Vyberte obec ze seznamu, nebo použijte svou polohu." };
    if (!v.gardenType) return { ok: false, error: "Vyberte, jakou máte zahradu." };
    if (!v.experience) return { ok: false, error: "Vyberte, jak vám máme radit." };
  }

  const supabase = await createClient();
  const dims = gardenDimensions(v.gardenType, v.size);
  const gardenFields = {
    municipality: v.location?.municipality ?? null,
    region: v.location?.region ?? null,
    postcode: v.location?.postcode ?? null,
    lat: v.location?.lat ?? null,
    lon: v.location?.lon ?? null,
    garden_type: v.gardenType,
    size_category: v.size,
  };

  let gardenId = ctx.garden?.id ?? null;
  if (gardenId) {
    // Wizard re-run after "Dokončit později": fill in the existing garden, keep the drawn plan.
    const patch: Database["public"]["Tables"]["gardens"]["Update"] = {};
    for (const [k, val] of Object.entries(gardenFields)) if (val !== null) (patch as Record<string, unknown>)[k] = val;
    if (Object.keys(patch).length) {
      const { error } = await supabase.from("gardens").update(patch).eq("id", gardenId);
      if (error) return { ok: false, error: "Zahradu se nepodařilo uložit. Zkuste to prosím znovu." };
    }
  } else if (v.cadastre) {
    // Garden founded from a real cadastre plot: real outline, dimensions and
    // buildings. No starterItems — their coordinates target the generic canvas
    // and would land off the real outline.
    const res = await insertGardenRow(supabase, ctx.userId, {
      name: "Moje zahrada",
      width: v.cadastre.width,
      length: v.cadastre.length,
      lat: v.cadastre.lat,
      lon: v.cadastre.lon,
      municipality: v.cadastre.municipality,
      region: v.cadastre.region,
      postcode: v.cadastre.postcode,
      gardenType: v.gardenType,
      parcels: v.cadastre.parcels,
      outline: v.cadastre.outline,
      origin: v.cadastre.origin,
      northRotation: v.cadastre.northRotation,
      boundaryApproximate: v.cadastre.boundaryApproximate,
      buildings: v.cadastre.buildings,
    });
    if ("error" in res) {
      console.error("wizard garden (cadastre)");
      return { ok: false, error: "Zahradu se nepodařilo založit. Zkuste to prosím znovu." };
    }
    gardenId = res.id;
  } else {
    const { data: garden, error } = await supabase
      .from("gardens")
      .insert({ user_id: ctx.userId, name: "Moje zahrada", ...gardenFields, width_m: dims.width, length_m: dims.length })
      .select("id")
      .single();
    if (error || !garden) {
      console.error("wizard garden", error?.message);
      return { ok: false, error: "Zahradu se nepodařilo založit. Zkuste to prosím znovu." };
    }
    gardenId = garden.id;
    const items = starterItems(v.gardenType, v.size).map((it) => ({ ...it, garden_id: garden.id }));
    if (items.length) {
      const { error: itemsError } = await supabase.from("garden_items").insert(items);
      if (itemsError) console.error("wizard items", itemsError.message);
    }
  }

  // Profile: experience, nickname (or first name when it is still empty), onboarding flags
  const profilePatch: Database["public"]["Tables"]["profiles"]["Update"] = {
    onboarding_completed: complete || ctx.profile.onboarding_completed,
    onboarding_step: complete ? 5 : Math.max(ctx.profile.onboarding_step, v.step),
  };
  if (v.experience) profilePatch.experience = v.experience;
  if (v.nickname) {
    if (!ctx.profile.first_name) profilePatch.first_name = v.nickname;
    else if (v.nickname !== ctx.profile.first_name) profilePatch.nickname = v.nickname;
  }
  const { error: profileError } = await supabase.from("profiles").update(profilePatch).eq("id", ctx.userId);
  if (profileError) console.error("wizard profile", profileError.message);

  const prefsPatch: Database["public"]["Tables"]["preferences"]["Update"] = { selected_garden_id: gardenId };
  if (complete || v.step >= 4) {
    Object.assign(prefsPatch, {
      notify_frost: v.notify.frost,
      notify_drought: v.notify.drought,
      notify_tasks: v.notify.tasks,
      notify_nameday: v.notify.nameday,
      digest_time: v.digestTime,
    });
  }
  const { error: prefsError } = await supabase.from("preferences").update(prefsPatch).eq("user_id", ctx.userId);
  if (prefsError) console.error("wizard preferences", prefsError.message);

  if (v.cropPks.length) {
    const { error: cropsError } = await supabase
      .from("user_crops")
      .upsert(
        v.cropPks.map((crop_pk) => ({ user_id: ctx.userId, crop_pk, growing: true })),
        { onConflict: "user_id,crop_pk" },
      );
    if (cropsError) console.error("wizard crops", cropsError.message);
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/** "Dokončit" on step 4. The client then shows the Hotovo step. */
export async function completeOnboarding(input: WizardInput): Promise<WizardResult> {
  return save(input, true);
}

/** "Dokončit později": keep what we have and go to the dashboard (finish in Nastavení). */
export async function finishLater(input: WizardInput): Promise<WizardResult> {
  const res = await save(input, false);
  if (!res.ok) return res;
  redirect("/prehled");
}
