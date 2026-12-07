import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { handlerOrigin, safeNext } from "../_lib/redirect";

const TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * E-mail links built from a custom template:
 *   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup
 *   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery
 * Works in any browser (no PKCE verifier cookie needed).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = handlerOrigin(request);
  const tokenHash = searchParams.get("token_hash");
  const typeParam = searchParams.get("type") as EmailOtpType | null;
  const type = typeParam && TYPES.includes(typeParam) ? typeParam : null;

  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      if (type === "recovery") return NextResponse.redirect(`${origin}/auth/nove-heslo`);
      const fallback = type === "signup" || type === "email" ? "/pruvodce" : "/prehled";
      return NextResponse.redirect(`${origin}${safeNext(searchParams.get("next"), fallback)}`);
    }
    console.error("auth confirm", error.message);
  }

  return NextResponse.redirect(`${origin}/prihlaseni?chyba=odkaz`);
}
