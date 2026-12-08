import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, Page, PageHeader } from "@/components/ui";
import { getAppContext } from "@/lib/app-context";
import { GARDEN_ROLE_HINTS, GARDEN_ROLE_LABELS } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { AcceptInvite } from "./AcceptInvite";

export const metadata: Metadata = { title: "Pozvánka do zahrady" };

export default async function InvitePage(props: PageProps<"/pozvanka/[token]">) {
  const { token } = await props.params;
  // Signed in is enforced by the middleware; getAppContext also tells us if we already own/joined it.
  const ctx = await getAppContext();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_garden_invite", { p_token: token });
  const invite = data?.[0] ?? null;

  if (error || !invite) {
    return (
      <Page>
        <PageHeader eyebrow="Sdílení zahrady" title="Pozvánka" />
        <EmptyState icon="warning" title="Pozvánka nenalezena" action={<Link href="/prehled" className="btn btn-primary">Zpět na přehled</Link>}>
          Tento odkaz neexistuje. Zkontrolujte, že jste zkopírovali celou adresu.
        </EmptyState>
      </Page>
    );
  }

  const roleLabel = GARDEN_ROLE_LABELS[invite.role];
  const roleHint = GARDEN_ROLE_HINTS[invite.role];
  const alreadyMember = ctx.gardens.some((g) => g.id === invite.garden_id);

  return (
    <Page>
      <PageHeader eyebrow="Sdílení zahrady" title="Pozvánka do zahrady" />
      <div className="flex flex-col gap-4 rounded-2xl border border-border-strong bg-surface p-6">
        {alreadyMember ? (
          <>
            <p className="m-0 text-[15px]">
              Zahradu <strong>{invite.garden_name}</strong> už máte. Najdete ji v přepínači zahrad.
            </p>
            <Link href="/prehled" className="btn btn-primary self-start">
              Přejít na přehled
            </Link>
          </>
        ) : !invite.valid ? (
          <>
            <p className="m-0 text-[15px]">
              Pozvánka do zahrady <strong>{invite.garden_name}</strong> už není platná – nejspíš vypršela nebo už byla použita.
            </p>
            <p className="m-0 text-sm text-muted">Požádejte vlastníka zahrady o nový odkaz.</p>
            <Link href="/prehled" className="btn btn-secondary self-start">
              Zpět na přehled
            </Link>
          </>
        ) : (
          <>
            <p className="m-0 text-[15px]">
              <strong>{invite.owner_name}</strong> vás zve do zahrady <strong>{invite.garden_name}</strong>.
            </p>
            <p className="m-0 text-sm text-muted">
              Vaše role: <strong className="text-ink">{roleLabel}</strong> · {roleHint}.
            </p>
            <AcceptInvite token={token} />
          </>
        )}
      </div>
    </Page>
  );
}
