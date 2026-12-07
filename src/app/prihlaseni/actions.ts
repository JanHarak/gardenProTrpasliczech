"use server";

import { createServerClient } from "@supabase/ssr";
import type { AuthError } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { requestOrigin, safeNext } from "../auth/_lib/redirect";
import { hasErrors, validateLogin, validateRegister, validateReset, type FieldErrors } from "./validation";

export type AuthState = {
  errors?: FieldErrors;
  /** Form-level error (role=alert) */
  message?: string;
  /** Success screen to show instead of the form */
  done?: "confirm" | "resetSent";
  email?: string;
};

export type GoogleState = { error?: string };

const str = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

/** Supabase auth errors → a sentence a gardener understands. */
function authMessage(error: AuthError, context: "login" | "register" | "reset"): string {
  switch (error.code) {
    case "invalid_credentials":
      return "E-mail nebo heslo nesedí. Zkontrolujte je, nebo si nechte poslat nové heslo.";
    case "email_not_confirmed":
      return "E-mail ještě není potvrzený. Klikněte na odkaz, který jsme vám poslali při registraci.";
    case "user_already_exists":
    case "email_exists":
      return "Účet s tímto e-mailem už existuje. Přihlaste se, nebo si nechte poslat nové heslo.";
    case "weak_password":
      return "Heslo je příliš slabé. Přidejte velká písmena, číslice nebo další znaky.";
    case "email_address_invalid":
      return "Na tento e-mail nejde účet založit. Zkuste jinou adresu.";
    case "signup_disabled":
      return "Registrace je teď vypnutá. Zkuste to prosím později.";
    case "over_email_send_rate_limit":
      return "Poslali jsme už hodně e-mailů. Zkuste to prosím za pár minut.";
    case "over_request_rate_limit":
      return "Příliš mnoho pokusů. Počkejte chvíli a zkuste to znovu.";
    default:
      if (error.status === 0 || /fetch/i.test(error.message)) return "Nepodařilo se spojit se serverem. Zkontrolujte připojení k internetu.";
      return context === "login"
        ? "Přihlášení se nepodařilo. Zkuste to prosím znovu."
        : context === "register"
          ? "Účet se nepodařilo vytvořit. Zkuste to prosím znovu."
          : "Odkaz se nepodařilo poslat. Zkuste to prosím znovu.";
  }
}

/**
 * Sign in with e-mail and password. "Zůstat přihlášen" unchecked → the
 * session cookies are written as browser-session cookies (no max-age).
 */
export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = str(formData, "email").trim();
  const password = str(formData, "password");
  const remember = formData.get("remember") === "on";
  const errors = validateLogin({ email, password });
  if (hasErrors(errors)) return { errors };

  const store = await cookies();
  const supabase = createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        for (const { name, value, options } of list) {
          store.set(name, value, remember ? options : { ...options, maxAge: undefined, expires: undefined });
        }
      },
    },
  });

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { message: authMessage(error, "login") };

  redirect(safeNext(str(formData, "next")));
}

/** Register with e-mail. Without e-mail confirmation the user goes straight to the wizard. */
export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const name = str(formData, "name").trim();
  const email = str(formData, "email").trim();
  const password = str(formData, "password");
  const agree = formData.get("agree") === "on";
  const errors = validateRegister({ name, email, password, agree });
  if (hasErrors(errors)) return { errors };

  const origin = await requestOrigin();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/pruvodce")}`,
      data: { first_name: name.slice(0, 60) },
    },
  });
  if (error) return { message: authMessage(error, "register") };

  // With confirmations on, an existing address returns a user without identities (no error, no e-mail).
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return { message: "Účet s tímto e-mailem už existuje. Přihlaste se, nebo si nechte poslat nové heslo." };
  }

  if (data.session) redirect("/pruvodce");
  return { done: "confirm", email };
}

/** "Zapomenuté heslo": always reports success so the form does not reveal which e-mails exist. */
export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = str(formData, "email").trim();
  const errors = validateReset({ email });
  if (hasErrors(errors)) return { errors };

  const origin = await requestOrigin();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/auth/nove-heslo")}`,
  });
  if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
    return { message: authMessage(error, "reset") };
  }
  if (error) console.error("reset password", error.message);
  return { done: "resetSent", email };
}

/** Is the Google provider switched on in Supabase Auth? (public settings endpoint) */
async function googleEnabled(): Promise<boolean | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const settings = (await res.json()) as { external?: Record<string, boolean> };
    return Boolean(settings.external?.google);
  } catch {
    return null;
  }
}

const GOOGLE_DISABLED_MESSAGE = "Přihlášení přes Google zatím není zapnuté. Použijte prosím e-mail a heslo.";

/** "Pokračovat přes Google" → Supabase OAuth (PKCE) → /auth/callback */
export async function signInWithGoogle(_prev: GoogleState, formData: FormData): Promise<GoogleState> {
  if ((await googleEnabled()) === false) return { error: GOOGLE_DISABLED_MESSAGE };

  const next = safeNext(str(formData, "next"));
  const origin = await requestOrigin();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data?.url) return { error: "Přihlášení přes Google se nepodařilo spustit. Zkuste to prosím znovu." };
  redirect(data.url);
}

/** Sign out (used by the wizard header and anywhere a plain form is enough). */
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
