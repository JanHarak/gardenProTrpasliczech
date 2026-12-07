import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { createClient } from "@/lib/supabase/server";
import { PublicShell } from "@/components/public/PublicShell";
import { NewPasswordForm } from "./NewPasswordForm";

export const metadata: Metadata = { title: "Nové heslo", robots: { index: false } };

/** Landing page of the password recovery link (session already created by /auth/callback or /auth/confirm). */
export default async function NewPasswordPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const email = (data?.claims?.email as string | undefined) ?? null;

  return (
    <PublicShell narrow auth={false}>
      <div className="mx-auto flex w-full max-w-[420px] flex-col gap-5 py-6">
        {signedIn ? (
          <>
            <div className="flex flex-col gap-1.5">
              <h1 className="m-0 text-[clamp(28px,4vw,32px)] font-extrabold tracking-[-0.02em]">Nastavte si nové heslo</h1>
              <p className="m-0 text-base text-muted">{email ? <>Pro účet {email}.</> : "Pak vás rovnou přihlásíme."}</p>
            </div>
            <NewPasswordForm />
          </>
        ) : (
          <div className="flex flex-col items-start gap-4">
            <span className="flex size-16 items-center justify-center rounded-full bg-warning-bg text-warning-text">
              <Icon name="lock" size={30} />
            </span>
            <h1 className="m-0 text-[30px] font-extrabold tracking-[-0.02em]">Odkaz už neplatí</h1>
            <p className="m-0 text-base leading-relaxed text-ink-soft">
              Odkaz pro obnovu hesla vypršel, nebo už byl použit. Nechte si poslat nový, platí jednu hodinu.
            </p>
            <Link href="/prihlaseni?rezim=heslo" className="btn btn-primary min-h-[52px] rounded-xl px-6 text-base font-extrabold">
              Poslat nový odkaz
            </Link>
          </div>
        )}
      </div>
    </PublicShell>
  );
}
