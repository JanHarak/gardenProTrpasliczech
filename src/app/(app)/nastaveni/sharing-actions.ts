"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";
import type { Enums } from "@/lib/types";
import { requestOrigin } from "../../auth/_lib/redirect";

type InviteRole = Enums["garden_role"]; // 'viewer' | 'editor'

function isRole(v: unknown): v is InviteRole {
  return v === "viewer" || v === "editor";
}

/** Owner creates an invite link for a garden. Returns the full URL to share. */
export async function createInvite(gardenId: string, role: string): Promise<{ ok: true; url: string; token: string } | { error: string }> {
  if (!isRole(role)) return { error: "Neplatná role." };
  const ctx = await getAppContext();
  const garden = ctx.gardens.find((g) => g.id === gardenId);
  if (!garden || garden.role !== "owner") return { error: "Pozvat může jen vlastník zahrady." };

  const supabase = await createClient();
  const { data: token, error } = await supabase.rpc("create_garden_invite", { p_garden: gardenId, p_role: role });
  if (error || !token) {
    console.error("create_garden_invite", error?.message);
    return { error: "Pozvánku se nepodařilo vytvořit." };
  }
  const origin = await requestOrigin();
  revalidatePath("/nastaveni");
  return { ok: true, token, url: `${origin}/pozvanka/${token}` };
}

/** Owner cancels a pending invite. */
export async function revokeInvite(inviteId: string): Promise<{ ok: true } | { error: string }> {
  await getAppContext();
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_garden_invite", { p_id: inviteId });
  if (error) {
    console.error("revoke_garden_invite", error.message);
    return { error: "Pozvánku se nepodařilo zrušit." };
  }
  revalidatePath("/nastaveni");
  return { ok: true };
}

/** Owner removes a member's access to their garden. */
export async function removeMember(gardenId: string, userId: string): Promise<{ ok: true } | { error: string }> {
  const ctx = await getAppContext();
  const garden = ctx.gardens.find((g) => g.id === gardenId);
  if (!garden || garden.role !== "owner") return { error: "Odebrat člena může jen vlastník." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_garden_member", { p_garden: gardenId, p_user: userId });
  if (error) {
    console.error("remove_garden_member", error.message);
    return { error: "Člena se nepodařilo odebrat." };
  }
  revalidatePath("/nastaveni");
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Accept an invite: join the garden, make it the current one, go to the dashboard. */
export async function acceptInvite(token: string): Promise<{ error: string }> {
  const ctx = await getAppContext();
  const supabase = await createClient();
  const { data: gardenId, error } = await supabase.rpc("accept_garden_invite", { p_token: token });
  if (error || !gardenId) {
    console.error("accept_garden_invite", error?.message);
    return { error: "Pozvánku se nepodařilo přijmout. Možná vypršela nebo už byla použita." };
  }
  await supabase.from("preferences").update({ selected_garden_id: gardenId }).eq("user_id", ctx.userId);
  revalidatePath("/", "layout");
  redirect("/prehled");
}

/** A member leaves a garden shared with them. */
export async function leaveGarden(gardenId: string): Promise<{ ok: true } | { error: string }> {
  const ctx = await getAppContext();
  const garden = ctx.gardens.find((g) => g.id === gardenId);
  if (!garden || garden.role === "owner") return { error: "Vlastník nemůže opustit vlastní zahradu." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("leave_garden", { p_garden: gardenId });
  if (error) {
    console.error("leave_garden", error.message);
    return { error: "Zahradu se nepodařilo opustit." };
  }
  // If the left garden was selected, fall back to another one.
  if (ctx.prefs.selected_garden_id === gardenId) {
    const next = ctx.gardens.find((g) => g.id !== gardenId);
    await supabase.from("preferences").update({ selected_garden_id: next?.id ?? null }).eq("user_id", ctx.userId);
  }
  revalidatePath("/nastaveni");
  revalidatePath("/", "layout");
  return { ok: true };
}
