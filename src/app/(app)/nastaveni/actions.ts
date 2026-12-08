"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAppContext } from "@/lib/app-context";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { SUPABASE_URL } from "@/lib/supabase/env";
import type { Enums, Preferences } from "@/lib/types";
import { requestOrigin } from "../../auth/_lib/redirect";

export type Result = { ok: true; message?: string } | { error: string };

const fail = (error: string): Result => ({ error });

// ---------------------------------------------------------------------------
// Profil
// ---------------------------------------------------------------------------
const EXPERIENCE: Enums["experience_level"][] = ["beginner", "intermediate", "advanced"];

export async function saveProfile(input: { first_name: string; last_name: string; nickname: string; experience: string | null }): Promise<Result> {
  const ctx = await getAppContext();
  const first = input.first_name.trim().slice(0, 60);
  const last = input.last_name.trim().slice(0, 60);
  const nick = input.nickname.trim().slice(0, 40);
  const experience = EXPERIENCE.includes(input.experience as Enums["experience_level"]) ? (input.experience as Enums["experience_level"]) : null;
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ first_name: first, last_name: last, nickname: nick || null, experience, updated_at: new Date().toISOString() })
    .eq("id", ctx.userId);
  if (error) return fail("Profil se nepodařilo uložit. Zkuste to prosím znovu.");
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Avatar is uploaded from the browser to storage (avatars/<uid>/…); here we only store its public URL. */
export async function setAvatar(url: string | null): Promise<Result> {
  const ctx = await getAppContext();
  const prefix = `${SUPABASE_URL}/storage/v1/object/public/avatars/${ctx.userId}/`;
  if (url !== null && !url.startsWith(prefix)) return fail("Neplatná adresa fotky.");
  const supabase = await createClient();
  const old = ctx.profile.avatar_url;
  const { error } = await supabase.from("profiles").update({ avatar_url: url, updated_at: new Date().toISOString() }).eq("id", ctx.userId);
  if (error) return fail("Fotku se nepodařilo uložit.");
  // Remove the previous file (best effort).
  if (old && old.startsWith(prefix) && old !== url) {
    const path = old.slice(`${SUPABASE_URL}/storage/v1/object/public/avatars/`.length).split("?")[0];
    await supabase.storage.from("avatars").remove([path]);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Oznámení, jednotky (saved immediately)
// ---------------------------------------------------------------------------
type PrefPatch = Partial<
  Pick<
    Preferences,
    | "notify_frost"
    | "notify_drought"
    | "notify_storm"
    | "notify_tasks"
    | "notify_nameday"
    | "channel_push"
    | "channel_email"
    | "digest_time"
    | "quiet_hours_enabled"
    | "quiet_from"
    | "quiet_to"
    | "temp_unit"
    | "week_start"
  >
>;

const BOOL_KEYS = ["notify_frost", "notify_drought", "notify_storm", "notify_tasks", "notify_nameday", "channel_push", "channel_email", "quiet_hours_enabled"] as const;
const TIME_KEYS = ["digest_time", "quiet_from", "quiet_to"] as const;

export async function savePreferences(patch: PrefPatch): Promise<Result> {
  const ctx = await getAppContext();
  const clean: PrefPatch = {};
  for (const k of BOOL_KEYS) if (typeof patch[k] === "boolean") clean[k] = patch[k];
  for (const k of TIME_KEYS) {
    const v = patch[k];
    if (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)) clean[k] = v;
  }
  if (patch.temp_unit === "C" || patch.temp_unit === "F") clean.temp_unit = patch.temp_unit;
  if (patch.week_start === 0 || patch.week_start === 1) clean.week_start = patch.week_start;
  if (!Object.keys(clean).length) return fail("Nic ke změně.");
  const supabase = await createClient();
  const { error } = await supabase.from("preferences").update({ ...clean, updated_at: new Date().toISOString() }).eq("user_id", ctx.userId);
  if (error) return fail("Nastavení se nepodařilo uložit.");
  if ("temp_unit" in clean || "week_start" in clean) revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Vzhled: preferences + cookies read by the root layout (first paint)
// ---------------------------------------------------------------------------
const YEAR = 60 * 60 * 24 * 365;

export async function setAppearance(input: { theme?: string; font_size?: string }): Promise<Result> {
  const ctx = await getAppContext();
  const patch: Partial<Pick<Preferences, "theme" | "font_size">> = {};
  if (input.theme === "light" || input.theme === "dark" || input.theme === "system") patch.theme = input.theme;
  if (input.font_size === "normal" || input.font_size === "large" || input.font_size === "xlarge") patch.font_size = input.font_size;
  if (!Object.keys(patch).length) return fail("Nic ke změně.");

  const supabase = await createClient();
  const { error } = await supabase.from("preferences").update({ ...patch, updated_at: new Date().toISOString() }).eq("user_id", ctx.userId);
  if (error) return fail("Vzhled se nepodařilo uložit.");

  const store = await cookies();
  const opts = { path: "/", maxAge: YEAR, sameSite: "lax" as const };
  if (patch.theme) {
    if (patch.theme === "system") store.delete("zc-theme");
    else store.set("zc-theme", patch.theme, opts);
  }
  if (patch.font_size) {
    if (patch.font_size === "normal") store.delete("zc-font");
    else store.set("zc-font", patch.font_size, opts);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Zahrady
// ---------------------------------------------------------------------------
async function ownGarden(gardenId: string) {
  const ctx = await getAppContext();
  const garden = ctx.gardens.find((g) => g.id === gardenId);
  return { ctx, garden };
}

export async function renameGarden(gardenId: string, name: string): Promise<Result> {
  const { garden } = await ownGarden(gardenId);
  if (!garden) return fail("Zahrada nenalezena.");
  if (garden.role === "viewer") return fail("Na úpravy této zahrady nemáte oprávnění.");
  const clean = name.trim().slice(0, 80);
  if (!clean) return fail("Zadejte název zahrady.");
  const supabase = await createClient();
  const { error } = await supabase.from("gardens").update({ name: clean, updated_at: new Date().toISOString() }).eq("id", gardenId);
  if (error) return fail("Název se nepodařilo uložit.");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteGarden(gardenId: string, confirmName: string): Promise<Result> {
  const { ctx, garden } = await ownGarden(gardenId);
  if (!garden) return fail("Zahrada nenalezena.");
  if (garden.role !== "owner") return fail("Smazat zahradu může jen její vlastník.");
  if (confirmName.trim() !== garden.name.trim()) return fail("Název zahrady nesouhlasí.");
  const supabase = await createClient();
  const { error } = await supabase.from("gardens").delete().eq("id", gardenId);
  if (error) return fail("Zahradu se nepodařilo smazat.");
  // selected_garden_id is set null by the FK; pick the next garden if there is one.
  const next = ctx.gardens.find((g) => g.id !== gardenId);
  if (ctx.prefs.selected_garden_id === gardenId && next) {
    await supabase.from("preferences").update({ selected_garden_id: next.id }).eq("user_id", ctx.userId);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Sharing a garden plan by link (Data a soukromí). Returns the token or null. */
export async function setGardenShare(gardenId: string, on: boolean): Promise<{ ok: true; token: string | null } | { error: string }> {
  const { garden } = await ownGarden(gardenId);
  if (!garden) return { error: "Zahrada nenalezena." };
  if (garden.role !== "owner") return { error: "Veřejný odkaz může spravovat jen vlastník zahrady." };
  const token = on ? garden.share_token ?? randomBytes(15).toString("base64url") : null;
  const supabase = await createClient();
  const { error } = await supabase.from("gardens").update({ share_token: token, updated_at: new Date().toISOString() }).eq("id", gardenId);
  if (error) return { error: on ? "Odkaz se nepodařilo vytvořit." : "Sdílení se nepodařilo zrušit." };
  revalidatePath("/nastaveni");
  return { ok: true, token };
}

/** New link: the old one stops working. */
export async function regenerateShare(gardenId: string): Promise<{ ok: true; token: string } | { error: string }> {
  const { garden } = await ownGarden(gardenId);
  if (!garden) return { error: "Zahrada nenalezena." };
  if (garden.role !== "owner") return { error: "Veřejný odkaz může spravovat jen vlastník zahrady." };
  const token = randomBytes(15).toString("base64url");
  const supabase = await createClient();
  const { error } = await supabase.from("gardens").update({ share_token: token }).eq("id", gardenId);
  if (error) return { error: "Nový odkaz se nepodařilo vytvořit." };
  revalidatePath("/nastaveni");
  return { ok: true, token };
}

// ---------------------------------------------------------------------------
// Účet a zabezpečení
// ---------------------------------------------------------------------------
function authError(code: string | undefined, fallback: string) {
  switch (code) {
    case "weak_password":
      return "Heslo je příliš slabé. Použijte aspoň 8 znaků, velká písmena a číslice.";
    case "same_password":
      return "Nové heslo musí být jiné než současné.";
    case "reauthentication_needed":
    case "reauthentication_not_valid":
      return "Z bezpečnostních důvodů se prosím odhlaste, přihlaste znovu a heslo změňte hned potom.";
    case "email_exists":
    case "email_address_invalid":
      return code === "email_exists" ? "Tento e-mail už používá jiný účet." : "Zadejte platný e-mail.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Příliš mnoho pokusů. Zkuste to prosím za chvíli.";
    default:
      return fallback;
  }
}

export async function changeEmail(email: string): Promise<Result> {
  const ctx = await getAppContext();
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return fail("Zadejte platný e-mail.");
  if (clean === ctx.email) return fail("To je váš současný e-mail.");
  const supabase = await createClient();
  const origin = await requestOrigin();
  const { error } = await supabase.auth.updateUser(
    { email: clean },
    { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/nastaveni?sekce=ucet")}` },
  );
  if (error) return fail(authError(error.code, "E-mail se nepodařilo změnit."));
  return { ok: true, message: `Na ${clean} jsme poslali odkaz pro potvrzení. Změna se projeví po kliknutí na něj.` };
}

export async function changePassword(password: string, confirm: string): Promise<Result> {
  await getAppContext();
  if (password.length < 8) return fail("Heslo musí mít aspoň 8 znaků.");
  if (password !== confirm) return fail("Hesla se neshodují.");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password, data: { zc_password_set: true } });
  if (error) return fail(authError(error.code, "Heslo se nepodařilo uložit."));
  return { ok: true, message: "Heslo je uložené." };
}

export async function unlinkGoogle(): Promise<Result> {
  await getAppContext();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUserIdentities();
  const identities = data?.identities ?? [];
  const google = identities.find((i) => i.provider === "google");
  if (!google) return fail("Účet Google není propojený.");
  const { data: userData } = await supabase.auth.getUser();
  const hasPassword = identities.some((i) => i.provider === "email") || Boolean(userData.user?.user_metadata?.zc_password_set);
  if (!hasPassword) return fail("Nejdřív si nastavte heslo, jinak byste se nemohli přihlásit.");
  if (identities.length < 2) return fail("Účet Google je jediný způsob přihlášení, nejde ho odpojit.");
  const { error } = await supabase.auth.unlinkIdentity(google);
  if (error) return fail("Účet Google se nepodařilo odpojit. Ruční propojování účtů musí být v Supabase zapnuté.");
  revalidatePath("/nastaveni");
  return { ok: true, message: "Účet Google je odpojený." };
}

async function currentSessionId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return (data?.claims as { session_id?: string } | undefined)?.session_id ?? null;
}

export async function revokeSession(sessionId: string): Promise<Result> {
  await getAppContext();
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return fail("Neplatné zařízení.");
  if (sessionId === (await currentSessionId())) return fail("Toto zařízení odhlásíte tlačítkem Odhlásit se.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_session", { session_id: sessionId });
  if (error) return fail("Zařízení se nepodařilo odhlásit.");
  revalidatePath("/nastaveni");
  return { ok: true };
}

export async function signOutHere() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/prihlaseni");
}

export async function signOutEverywhere() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "global" });
  redirect("/prihlaseni");
}

// ---------------------------------------------------------------------------
// Smazání účtu (two-step confirmation in the UI, re-checked here)
// ---------------------------------------------------------------------------
async function listAll(admin: ReturnType<typeof createAdminClient>, bucket: string, prefix: string, depth = 0): Promise<string[]> {
  if (depth > 3) return [];
  const out: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000, offset });
    if (error || !data?.length) break;
    for (const f of data) {
      const path = `${prefix}/${f.name}`;
      if (f.id) out.push(path);
      else out.push(...(await listAll(admin, bucket, path, depth + 1)));
    }
    if (data.length < 1000) break;
  }
  return out;
}

export async function deleteAccount(confirmation: string): Promise<Result> {
  if (confirmation !== "SMAZAT") return fail("Pro potvrzení napište SMAZAT velkými písmeny.");
  // Re-check the user against the auth server (not just the cookie JWT).
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  const userId = data.user?.id;
  if (error || !userId) return fail("Platnost přihlášení vypršela. Přihlaste se prosím znovu.");

  const admin = createAdminClient();
  try {
    for (const bucket of ["avatars", "journal-photos"]) {
      const files = await listAll(admin, bucket, userId);
      for (let i = 0; i < files.length; i += 100) await admin.storage.from(bucket).remove(files.slice(i, i + 100));
    }
  } catch (err) {
    console.error("delete account storage", err);
  }
  // Rows in public.* cascade from auth.users.
  const { error: delError } = await admin.auth.admin.deleteUser(userId);
  if (delError) {
    console.error("delete account", delError.message);
    return fail("Účet se nepodařilo smazat. Zkuste to prosím znovu nebo nám napište.");
  }
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  const store = await cookies();
  store.delete("zc-theme");
  store.delete("zc-font");
  redirect("/?ucet=smazan");
}
