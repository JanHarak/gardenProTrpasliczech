import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/public/LegalPage";

export const metadata: Metadata = {
  title: "Podmínky užívání",
  description: "Podmínky užívání aplikace GardenPro Trpasliczech (pracovní verze).",
};

export default function TermsPage() {
  return (
    <LegalPage title="Podmínky užívání" updated="7. 12. 2026">
      <section className="flex flex-col gap-3">
        <h2>1. O aplikaci</h2>
        <p>
          GardenPro Trpasliczech je webová aplikace pro hobby zahrádkáře: deník, plánovač zahrady, kalendář prací, katalog plodin a počasí s upozorněními. Používáním aplikace
          souhlasíte s těmito podmínkami.
        </p>
      </section>
      <section className="flex flex-col gap-3">
        <h2>2. Účet</h2>
        <ul>
          <li>Účet si založíte e-mailem a heslem, nebo přes svůj účet Google.</li>
          <li>Za bezpečnost hesla odpovídáte vy. Pokud máte podezření na zneužití účtu, změňte heslo a dejte nám vědět.</li>
          <li>Účet můžete kdykoli zrušit v Nastavení. Smažeme ho i se všemi zápisy, fotkami a plány zahrady.</li>
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <h2>3. Váš obsah</h2>
        <p>
          Zápisy, fotky a plány zahrady patří vám. Ukládáme je jen proto, abychom vám mohli aplikaci poskytovat. Sdílecí odkaz na plán zahrady vytvoříte jen vy a můžete ho
          kdykoli zrušit.
        </p>
      </section>
      <section className="flex flex-col gap-3">
        <h2>4. Rady a předpověď počasí</h2>
        <p>
          Doporučené práce, termíny výsevu a upozornění na mráz nebo sucho jsou orientační. Vycházejí z katalogu plodin a z předpovědi počasí, která se může mýlit. Za úrodu
          ani za škody způsobené počasím neodpovídáme.
        </p>
      </section>
      <section className="flex flex-col gap-3">
        <h2>5. Dostupnost a změny</h2>
        <p>
          Aplikaci průběžně vylepšujeme. Může se stát, že bude chvíli nedostupná nebo se některá funkce změní. O podstatných změnách podmínek vás předem informujeme
          e-mailem.
        </p>
      </section>
      <section className="flex flex-col gap-3">
        <h2>6. Osobní údaje</h2>
        <p>
          Jak zacházíme s osobními údaji, popisuje stránka <Link href="/ochrana-udaju">Ochrana osobních údajů</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
