"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";
import { insertGardenRow, type NewGardenInput } from "./_lib/create";

export type { NewGardenInput };

/** Creates a garden (from the cadastre or entered manually), selects it and opens the planner. */
export async function createGarden(input: NewGardenInput): Promise<{ error: string }> {
  const ctx = await getAppContext();
  const supabase = await createClient();
  const res = await insertGardenRow(supabase, ctx.userId, input);
  if ("error" in res) return { error: res.error };
  await supabase.from("preferences").update({ selected_garden_id: res.id }).eq("user_id", ctx.userId);
  revalidatePath("/", "layout");
  redirect("/planovac");
}
