"use server";

import { revalidatePath } from "next/cache";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

/**
 * Toggle "oblíbené" (favorite) or "pěstuji" (growing) for a crop in user_crops.
 * Rows with both flags false are deleted to keep the table small.
 */
export async function setUserCropFlag(cropPk: number, field: "favorite" | "growing", value: boolean): Promise<{ ok: true } | { error: string }> {
  if (!Number.isInteger(cropPk) || cropPk <= 0) return { error: "Neplatná plodina." };
  if (field !== "favorite" && field !== "growing") return { error: "Neplatná volba." };
  const ctx = await getAppContext();
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("user_crops")
    .select("favorite, growing")
    .eq("user_id", ctx.userId)
    .eq("crop_pk", cropPk)
    .maybeSingle();

  const next = { favorite: existing?.favorite ?? false, growing: existing?.growing ?? false, [field]: value };
  const { error } =
    !next.favorite && !next.growing
      ? await supabase.from("user_crops").delete().eq("user_id", ctx.userId).eq("crop_pk", cropPk)
      : await supabase.from("user_crops").upsert({ user_id: ctx.userId, crop_pk: cropPk, ...next }, { onConflict: "user_id,crop_pk" });

  if (error) return { error: "Změnu se nepodařilo uložit. Zkuste to znovu." };
  revalidatePath("/plodiny", "layout");
  if (field === "growing") {
    // "pěstuji" feeds recommended tasks on the dashboard and in the calendar
    revalidatePath("/prehled");
    revalidatePath("/kalendar");
  }
  return { ok: true };
}
