import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { GardenWithRole, Preferences, Profile } from "./types";

export type AppContext = {
  userId: string;
  email: string | null;
  provider: string | null;
  profile: Profile;
  prefs: Preferences;
  /** Owned gardens first, then gardens shared with the user; each carries the user's role. */
  gardens: GardenWithRole[];
  /** Currently selected garden (preferences.selected_garden_id, else the first) or null before onboarding */
  garden: GardenWithRole | null;
};

/**
 * Loads the signed-in user's profile, preferences and gardens once per
 * request (React cache). Redirects to /prihlaseni when signed out.
 */
export const getAppContext = cache(async (): Promise<AppContext> => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) redirect("/prihlaseni");

  const userId = claims.sub;
  // RLS returns owned gardens plus any shared with the user; garden_members tells us the role.
  const [{ data: profile }, { data: prefs }, { data: gardens }, { data: memberships }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("preferences").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("gardens").select("*").order("created_at"),
    supabase.from("garden_members").select("garden_id, role").eq("user_id", userId),
  ]);

  // The auth trigger creates both rows; if they are missing the account is broken.
  if (!profile || !prefs) redirect("/prihlaseni?chyba=profil");

  const roleByGarden = new Map((memberships ?? []).map((m) => [m.garden_id, m.role]));
  const list: GardenWithRole[] = (gardens ?? [])
    .map((g) => {
      const owned = g.user_id === userId;
      const role: GardenWithRole["role"] = owned ? "owner" : (roleByGarden.get(g.id) ?? "viewer");
      return { ...g, role, shared: !owned };
    })
    // Owned gardens first, then shared; stable within each group (already ordered by created_at).
    .sort((a, b) => Number(a.shared) - Number(b.shared));
  const garden = list.find((g) => g.id === prefs.selected_garden_id) ?? list[0] ?? null;
  const appMeta = (claims as { app_metadata?: { provider?: string } }).app_metadata;

  return {
    userId,
    email: (claims.email as string | undefined) ?? null,
    provider: appMeta?.provider ?? null,
    profile,
    prefs,
    gardens: list,
    garden,
  };
});

/** Same as getAppContext, but sends users without a finished onboarding to the wizard. */
export async function requireOnboarded(): Promise<AppContext & { garden: GardenWithRole }> {
  const ctx = await getAppContext();
  if (!ctx.garden) redirect("/pruvodce");
  return ctx as AppContext & { garden: GardenWithRole };
}

export function displayName(p: Pick<Profile, "first_name" | "last_name" | "nickname">) {
  return [p.first_name, p.last_name].filter(Boolean).join(" ") || p.nickname || "Zahrádkář";
}

export function initials(p: Pick<Profile, "first_name" | "last_name" | "nickname">) {
  const a = p.first_name?.[0] ?? p.nickname?.[0] ?? "Z";
  const b = p.last_name?.[0] ?? "";
  return (a + b).toUpperCase();
}

/**
 * Czech vocative for the greeting ("Dobré ráno, Jano"). Covers the common
 * patterns; unknown names are returned unchanged.
 */
export function vocative(name: string): string {
  if (!name) return name;
  const n = name.trim();
  const lower = n.toLowerCase();
  if (/(ie|e|i|í|y|ý|o|u)$/.test(lower)) return n;
  if (lower.endsWith("ka") || lower.endsWith("ga") || lower.endsWith("ha") || lower.endsWith("ca") || lower.endsWith("ra")) return n.slice(0, -1) + "o";
  if (lower.endsWith("a")) return n.slice(0, -1) + "o";
  if (lower.endsWith("ek")) return n.slice(0, -2) + "ku";
  if (lower.endsWith("el")) return n.slice(0, -2) + "le";
  if (/[^aeiouyáéíóúůý]r$/.test(lower)) return n.slice(0, -1) + "ře";
  if (lower.endsWith("k") || lower.endsWith("h") || lower.endsWith("g")) return n + "u";
  if (lower.endsWith("š") || lower.endsWith("ž") || lower.endsWith("č") || lower.endsWith("ř") || lower.endsWith("c") || lower.endsWith("j") || lower.endsWith("x") || lower.endsWith("s") || lower.endsWith("z")) return n + "i";
  return n + "e";
}
