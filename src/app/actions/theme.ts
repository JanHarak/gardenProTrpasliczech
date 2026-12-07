"use server";

import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export type ThemeChoice = "light" | "dark" | "system";

/**
 * Theme switch available everywhere (also signed out): mirrors the choice into
 * the `zc-theme` cookie read by the root layout, and into preferences.theme
 * when someone is signed in.
 */
export async function setTheme(theme: ThemeChoice): Promise<void> {
  if (theme !== "light" && theme !== "dark" && theme !== "system") return;
  const store = await cookies();
  if (theme === "system") store.delete("zc-theme");
  else store.set("zc-theme", theme, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (userId) {
    await supabase.from("preferences").update({ theme, updated_at: new Date().toISOString() }).eq("user_id", userId);
  }
}
