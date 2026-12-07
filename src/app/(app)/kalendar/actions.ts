"use server";

import { revalidatePath } from "next/cache";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";
import { ALL_LAYER_KEYS } from "./_lib/layers";

type Result = { ok: true } | { error: string };

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (s: string) => ISO.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`));

function revalidate() {
  revalidatePath("/kalendar");
  revalidatePath("/prehled");
}

/** Persist calendar layer toggles to preferences.calendar_layers. */
export async function saveCalendarLayers(layers: string[]): Promise<Result> {
  const ctx = await getAppContext();
  const clean = [...new Set(layers.filter((l) => (ALL_LAYER_KEYS as readonly string[]).includes(l)))];
  const supabase = await createClient();
  const { error } = await supabase.from("preferences").update({ calendar_layers: clean }).eq("user_id", ctx.userId);
  if (error) return { error: "Nastavení vrstev se nepodařilo uložit." };
  return { ok: true };
}

/** Tick off / untick any of the user's tasks. */
export async function setTaskDone(id: string, done: boolean): Promise<Result> {
  const ctx = await getAppContext();
  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .update({ done, done_at: done ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("user_id", ctx.userId);
  if (error) return { error: "Úkol se nepodařilo uložit." };
  revalidate();
  return { ok: true };
}

/** New own task (type custom, source custom) in the selected garden. */
export async function addOwnTask(date: string, title: string): Promise<Result> {
  const t = title.trim();
  if (!t) return { error: "Napište, co je potřeba udělat." };
  if (t.length > 200) return { error: "Název úkolu je příliš dlouhý (nejvýše 200 znaků)." };
  if (!validDate(date)) return { error: "Neplatné datum." };
  const ctx = await getAppContext();
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").insert({
    user_id: ctx.userId,
    garden_id: ctx.garden?.id ?? null,
    date,
    title: t,
    type: "custom",
    source: "custom",
  });
  if (error) return { error: "Úkol se nepodařilo přidat." };
  revalidate();
  return { ok: true };
}

/** Edit own task (only source = custom). */
export async function updateOwnTask(id: string, date: string, title: string): Promise<Result> {
  const t = title.trim();
  if (!t) return { error: "Napište, co je potřeba udělat." };
  if (t.length > 200) return { error: "Název úkolu je příliš dlouhý (nejvýše 200 znaků)." };
  if (!validDate(date)) return { error: "Neplatné datum." };
  const ctx = await getAppContext();
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").update({ date, title: t }).eq("id", id).eq("user_id", ctx.userId).eq("source", "custom");
  if (error) return { error: "Úkol se nepodařilo uložit." };
  revalidate();
  return { ok: true };
}

/** Delete own task (only source = custom; generated tasks would be recreated). */
export async function deleteOwnTask(id: string): Promise<Result> {
  const ctx = await getAppContext();
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").delete().eq("id", id).eq("user_id", ctx.userId).eq("source", "custom");
  if (error) return { error: "Úkol se nepodařilo smazat." };
  revalidate();
  return { ok: true };
}
