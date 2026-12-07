"use server";

import { revalidatePath } from "next/cache";
import { getAppContext } from "@/lib/app-context";
import { addDays, formatCompact, todayISO } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type { TaskType } from "@/lib/types";
import { getForecastSafe, weatherSnapshot } from "@/lib/weather";

type Result = { ok: true; message?: string } | { error: string };

const UUID = /^[0-9a-f-]{36}$/i;

async function loadTip(tipId: string) {
  if (typeof tipId !== "string" || !UUID.test(tipId)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("tips").select("id, slug, title, topic").eq("id", tipId).maybeSingle();
  return data;
}

/** Save / unsave a tip (user_tips.saved). */
export async function setTipSaved(tipId: string, saved: boolean): Promise<Result> {
  const ctx = await getAppContext();
  const tip = await loadTip(tipId);
  if (!tip) return { error: "Tip nenalezen." };
  const supabase = await createClient();
  const { error } = await supabase.from("user_tips").upsert({ user_id: ctx.userId, tip_id: tip.id, saved: Boolean(saved) }, { onConflict: "user_id,tip_id" });
  if (error) return { error: "Uložení se nepodařilo." };
  revalidatePath("/tipy");
  revalidatePath(`/tipy/${tip.slug}`);
  return { ok: true, message: saved ? "Tip je uložený." : "Tip byl odebrán z uložených." };
}

/** "Vyzkoušel jsem": marks user_tips.tried and writes a Péče entry into the journal. */
export async function markTipTried(tipId: string): Promise<Result> {
  const ctx = await getAppContext();
  const tip = await loadTip(tipId);
  if (!tip) return { error: "Tip nenalezen." };
  const supabase = await createClient();
  const { error } = await supabase.from("user_tips").upsert({ user_id: ctx.userId, tip_id: tip.id, tried: true }, { onConflict: "user_id,tip_id" });
  if (error) return { error: "Uložení se nepodařilo." };
  const forecast = ctx.garden ? await getForecastSafe(ctx.garden.lat, ctx.garden.lon) : null;
  const type = tip.topic === "harvest" ? "harvest" : tip.topic === "sowing" ? "sow" : "care";
  const { error: jErr } = await supabase.from("journal_entries").insert({
    user_id: ctx.userId,
    garden_id: ctx.garden?.id ?? null,
    type,
    text: `Vyzkoušel jsem tip: ${tip.title}`,
    weather: weatherSnapshot(forecast),
  });
  revalidatePath("/tipy");
  revalidatePath(`/tipy/${tip.slug}`);
  revalidatePath("/denik");
  revalidatePath("/prehled");
  if (jErr) return { ok: true, message: "Označeno jako vyzkoušené. Zápis do deníku se nepodařil." };
  return { ok: true, message: `Zapsáno do deníku jako ${type === "harvest" ? "Sklizeň" : type === "sow" ? "Výsev" : "Péče"}.` };
}

/** "Přidat jako úkol": own task for tomorrow in the selected garden. */
export async function addTipAsTask(tipId: string): Promise<Result> {
  const ctx = await getAppContext();
  const tip = await loadTip(tipId);
  if (!tip) return { error: "Tip nenalezen." };
  const supabase = await createClient();
  const date = addDays(todayISO(), 1);
  const type: TaskType = tip.topic === "harvest" ? "harvest" : tip.topic === "sowing" ? "sow" : "care";
  const { error } = await supabase.from("tasks").insert({
    user_id: ctx.userId,
    garden_id: ctx.garden?.id ?? null,
    date,
    title: tip.title,
    meta: "Z tipů a triků",
    type,
    source: "custom",
  });
  if (error) return { error: "Úkol se nepodařilo přidat." };
  revalidatePath("/kalendar");
  revalidatePath("/prehled");
  return { ok: true, message: `Přidáno do kalendáře na zítra (${formatCompact(date)}).` };
}
