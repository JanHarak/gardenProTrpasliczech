"use server";

import { revalidatePath } from "next/cache";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

/** Tick off / un-tick a recommended task ("Doporučeno na dnes"). */
export async function setTaskDone(taskId: string, done: boolean): Promise<{ ok: true } | { error: string }> {
  if (typeof taskId !== "string" || !/^[0-9a-f-]{36}$/i.test(taskId)) return { error: "Neplatný úkol." };
  const ctx = await getAppContext();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .update({ done: Boolean(done), done_at: done ? new Date().toISOString() : null })
    .eq("id", taskId)
    .eq("user_id", ctx.userId)
    .select("id")
    .maybeSingle();
  if (error || !data) return { error: "Úkol se nepodařilo uložit. Zkuste to znovu." };
  revalidatePath("/prehled");
  revalidatePath("/kalendar");
  return { ok: true };
}
