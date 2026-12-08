import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { handlerOrigin, safeNext } from "../_lib/redirect";

/**
 * OAuth (Google) and PKCE e-mail links land here with ?code=…
 * The code is exchanged for a session cookie, then the user continues to
 * `next` (default /prehled, which sends new users on to the wizard).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = handlerOrigin(request);
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");
  const providerError = searchParams.get("error_description") ?? searchParams.get("error");

  if (providerError) {
    const reason = /provider is not enabled|unsupported provider/i.test(providerError) ? "google" : "odkaz";
    return NextResponse.redirect(`${origin}/prihlaseni?chyba=${reason}`);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    // Pojistka: jednorazovy kod lze smenit jen jednou. Pokud dojde k druhemu
    // (soubeznemu) pozadavku na callback, prvni session uz je nastavena a druha
    // smena selze. Nez ukazeme chybu, overime, zda uzivatel uz prihlasen neni.
    const { data } = await supabase.auth.getClaims();
    if (data?.claims?.sub) return NextResponse.redirect(`${origin}${next}`);
    console.error("auth callback", error.message);
  }

  return NextResponse.redirect(`${origin}/prihlaseni?chyba=odkaz`);
}
