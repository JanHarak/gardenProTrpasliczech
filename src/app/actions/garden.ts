"use server";

import { revalidatePath } from "next/cache";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

/** Header garden switcher: remembers the selected garden in preferences. */
export async function selectGarden(gardenId: string) {
  const ctx = await getAppContext();
  if (!ctx.gardens.some((g) => g.id === gardenId)) return { error: "Zahrada nenalezena." };
  const supabase = await createClient();
  const { error } = await supabase.from("preferences").update({ selected_garden_id: gardenId }).eq("user_id", ctx.userId);
  if (error) return { error: "Zahradu se nepodařilo přepnout." };
  revalidatePath("/", "layout");
  return { ok: true };
}
