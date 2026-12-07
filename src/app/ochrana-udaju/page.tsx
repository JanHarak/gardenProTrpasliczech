import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/public/LegalPage";

export const metadata: Metadata = {
  title: "Ochrana osobních údajů",
  description: "Jak aplikace GardenPro Trpasliczech zpracovává osobní údaje (pracovní verze).",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Ochrana osobních údajů" updated="7. 12. 2026">
      <p>
        Na této stránce vysvětlujeme, jaké údaje o vás aplikace GardenPro Trpasliczech zpracovává, proč a jak dlouho. Údaje zpracováváme v souladu s nařízením GDPR.
      </p>
      <section className="flex flex-col gap-3">
        <h2>Jaké údaje zpracováváme</h2>
        <ul>
          <li>
            <strong>Účet:</strong> jméno, příjmení nebo přezdívka, e-mail a profilová fotka. Při přihlášení přes Google od Googlu dostaneme jen jméno, e-mail a profilovou
            fotku.
          </li>
          <li>
            <strong>Zahrada:</strong> obec, kraj a přibližné souřadnice zahrady (kvůli předpovědi počasí), typ a velikost zahrady, plán záhonů a objektů.
          </li>
          <li>
            <strong>Deník:</strong> zápisy, fotky a sklizně. Z fotek před uložením odstraňujeme údaje o poloze (EXIF).
          </li>
          <li>
            <strong>Nastavení:</strong> upozornění, čas denního souhrnu, motiv a velikost písma.
          </li>
          <li>
            <strong>Technické údaje:</strong> přihlašovací relace (zařízení, prohlížeč, čas poslední aktivity) a odběr webových notifikací.
          </li>
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <h2>Proč je zpracováváme</h2>
        <p>
          Jen abychom vám mohli aplikaci poskytovat: ukázat počasí a upozornění pro vaši zahradu, sestavit kalendář prací a uchovat váš deník. Údaje neprodáváme a
          nepoužíváme je k reklamě.
        </p>
      </section>
      <section className="flex flex-col gap-3">
        <h2>Kdo údaje zpracovává za nás</h2>
        <ul>
          <li>Supabase – databáze, přihlášení a úložiště fotek.</li>
          <li>Open-Meteo – předpověď počasí a vyhledání obce; posíláme jen souřadnice nebo název obce, nikoli vaše jméno či e-mail.</li>
          <li>OpenStreetMap (Nominatim) – jen když v průvodci zvolíte „Použít moji polohu“; převede souřadnice na název obce.</li>
          <li>Google – pouze pokud se přihlásíte přes Google.</li>
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <h2>Jak dlouho údaje uchováváme</h2>
        <p>Po dobu existence účtu. Když účet zrušíte v Nastavení, smažeme všechny vaše údaje včetně fotek nejpozději do 30 dnů.</p>
      </section>
      <section className="flex flex-col gap-3">
        <h2>Vaše práva</h2>
        <p>
          Máte právo na přístup ke svým údajům, jejich opravu, výmaz, omezení zpracování a přenositelnost a můžete podat stížnost u Úřadu pro ochranu osobních údajů
          (uoou.gov.cz). Většinu údajů upravíte nebo smažete sami v Nastavení.
        </p>
      </section>
      <p>
        Viz také <Link href="/podminky">Podmínky užívání</Link>.
      </p>
    </LegalPage>
  );
}
