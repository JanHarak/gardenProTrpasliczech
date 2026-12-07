import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Page, PageHeader } from "@/components/ui";
import { getAppContext } from "@/lib/app-context";
import { CadastreWizard } from "./_components/CadastreWizard";

export const metadata: Metadata = { title: "Nová zahrada z katastru" };

export default async function NewGardenPage() {
  const ctx = await getAppContext();
  const n = ctx.gardens.length;
  return (
    <Page wide>
      <PageHeader
        eyebrow="Založení zahrady"
        title="Nová zahrada z katastru"
        description="Najděte pozemek podle adresy nebo čísla parcely, zkontrolujte hranice na leteckém snímku a pokračujte v plánovači. Když služba katastru nefunguje, zadejte rozměry ručně."
        actions={
          ctx.garden ? (
            <Link href="/planovac" className="btn btn-secondary">
              <Icon name="arrowLeft" size={18} />
              Zpět do plánovače
            </Link>
          ) : null
        }
      />
      <CadastreWizard defaultName={n ? `Zahrada ${n + 1}` : "Moje zahrada"} />
    </Page>
  );
}
