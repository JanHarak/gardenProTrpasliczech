/** Shared (client + server) validation for the sign-in screen. Messages follow docs/podklady.md. */

export type AuthField = "name" | "email" | "password" | "agree";
export type FieldErrors = Partial<Record<AuthField, string>>;

export const MIN_PASSWORD = 8;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailError(email: string): string | undefined {
  const e = email.trim();
  if (!e) return "Vyplňte e-mail.";
  if (!EMAIL_RE.test(e)) return "E-mail nevypadá správně, zkontrolujte zavináč a tečku.";
  return undefined;
}

export function passwordError(password: string, mode: "login" | "new"): string | undefined {
  if (!password) return "Vyplňte heslo.";
  if (mode === "new" && password.length < MIN_PASSWORD) return `Heslo musí mít aspoň ${MIN_PASSWORD} znaků.`;
  return undefined;
}

export function validateLogin(v: { email: string; password: string }): FieldErrors {
  return clean({ email: emailError(v.email), password: passwordError(v.password, "login") });
}

export function validateRegister(v: { name: string; email: string; password: string; agree: boolean }): FieldErrors {
  return clean({
    name: v.name.trim() ? undefined : "Napište, jak vám máme říkat.",
    email: emailError(v.email),
    password: passwordError(v.password, "new"),
    agree: v.agree ? undefined : "Pro vytvoření účtu je potřeba souhlas.",
  });
}

export function validateReset(v: { email: string }): FieldErrors {
  return clean({ email: emailError(v.email) });
}

function clean(e: FieldErrors): FieldErrors {
  const out: FieldErrors = {};
  for (const [k, v] of Object.entries(e)) if (v) out[k as AuthField] = v;
  return out;
}

export function hasErrors(e: FieldErrors) {
  return Object.keys(e).length > 0;
}

/** 0–4 points: length ≥ 8, mixed case, digit, symbol or length ≥ 12 */
export function passwordScore(p: string): number {
  let score = 0;
  if (p.length >= 8) score++;
  if (p !== p.toLocaleLowerCase("cs-CZ") && p !== p.toLocaleUpperCase("cs-CZ")) score++;
  if (/\d/.test(p)) score++;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) score++;
  return score;
}

export const STRENGTH_TEXTS = ["Použijte aspoň 8 znaků, velká písmena a číslici.", "Slabé heslo", "Ujde to", "Dobré heslo", "Silné heslo"];
export const STRENGTH_COLORS = ["#C2410C", "#D97706", "#65A30D", "#2E7D32"];
