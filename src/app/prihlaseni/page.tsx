import { ThemeToggle } from "@/components/ThemeToggle";
import { BrandName } from "@/components/BrandName";
import type { Metadata } from "next";
import Link from "next/link";
import { Icon, LogoMark } from "@/components/icons";
import { formatWithWeekday, todayISO } from "@/lib/dates";
import { nameDayOn } from "@/lib/namedays";
import { safeNext } from "../auth/_lib/redirect";
import { AuthPanel, type AuthView } from "./AuthPanel";

export const metadata: Metadata = {
  title: "Přihlášení",
  description: "Přihlaste se ke své zahradě, nebo si vytvořte účet e-mailem či přes Google.",
};

const NOTICES: Record<string, string> = {
  google: "Přihlášení přes Google zatím není zapnuté. Použijte prosím e-mail a heslo.",
  odkaz: "Odkaz z e-mailu je neplatný nebo už vypršel. Pokud jste potvrzovali účet, zkuste se přihlásit; jinak si nechte poslat nový odkaz.",
  profil: "Váš účet se nepodařilo načíst. Přihlaste se prosím znovu.",
  heslo: "Heslo je změněné. Přihlaste se novým heslem.",
};

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export default async function LoginPage({ searchParams }: PageProps<"/prihlaseni">) {
  const sp = await searchParams;
  const next = safeNext(first(sp.next), "");
  const mode = first(sp.rezim);
  const initialView: AuthView = mode === "registrace" ? "register" : mode === "heslo" ? "reset" : "login";
  const notice = NOTICES[first(sp.chyba) ?? ""];

  const today = todayISO();
  const nameDay = nameDayOn(today);
  const dateLine = [formatWithWeekday(today, false), nameDay].filter(Boolean).join(" · ");

  return (
    <div className="flex min-h-dvh flex-wrap bg-surface text-ink">
      <main id="obsah" className="flex min-w-0 flex-[1_1_460px] flex-col gap-7 px-[clamp(20px,5vw,64px)] pt-4 pb-10 sm:pt-7">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="flex min-h-11 items-center gap-2.5 no-underline">
            <LogoMark size={32} />
            <BrandName className="text-[21px]" />
          </Link>
          <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold no-underline">
            <Icon name="arrowLeft" size={16} className="sm:hidden" />
            Zpět na úvod
          </Link>
          </div>
        </div>

        <div className="m-auto flex w-full max-w-[420px] flex-col gap-5">
          <AuthPanel initialView={initialView} next={next} notice={notice} />
        </div>

        <p className="m-0 text-center text-[13px] text-muted">Přihlášením přes Google sdílíte jen jméno, e-mail a profilovou fotku.</p>
      </main>

      <aside aria-hidden="true" className="hidden min-h-[520px] flex-[1_1_420px] flex-col justify-center gap-7 overflow-hidden bg-[#2E7D32] p-[clamp(28px,5vw,64px)] text-white lg:flex">
        <div className="flex max-w-[460px] flex-col gap-2.5">
          <span className="text-sm font-bold tracking-[0.06em] text-[#CFE8D1] uppercase">{dateLine}</span>
          <span className="text-[clamp(28px,3vw,38px)] leading-[1.15] font-extrabold tracking-[-0.02em]">{seasonLine(today)}</span>
        </div>
        <div className="flex max-w-[460px] -rotate-2 flex-col gap-3 rounded-[20px] bg-white p-[18px] text-[#17251A] shadow-[0_20px_50px_rgba(0,0,0,0.18)]">
          <div className="flex justify-between text-sm font-bold">
            <span>Moje zahrada</span>
            <span className="text-[#2E7D32]">3D</span>
          </div>
          <div className="grid grid-cols-12 grid-rows-[repeat(5,22px)] gap-1 rounded-xl bg-[#F2F7F1] p-2.5">
            <span className="col-[1/5] row-[1/3] rounded-[5px] bg-[#9FD0A3]" />
            <span className="col-[5/8] row-[1/3] rounded-[5px] bg-[#B5DCB4]" />
            <span className="col-[8/13] row-[1/3] rounded-[5px] border-2 border-[#A9875A] bg-[#EAD9BC]" />
            <span className="col-[1/13] row-[3/4] my-[5px] bg-[#E8E1D3]" />
            <span className="col-[1/4] row-[4/6] rounded-[5px] bg-[#7FBF84]" />
            <span className="col-[5/10] row-[4/6] rounded-[5px] border-2 border-[#6FA8CC] bg-[#C4E2F3]" />
            <span className="col-[10/13] row-[4/6] rounded-[5px] border-2 border-[#9DBFA2] bg-[#E3EFE4]" />
          </div>
          <span className="text-sm text-[#3D4D40]">Záhony, skleník, altán i bazén na jednom plánu</span>
        </div>
        <div className="flex max-w-[460px] flex-wrap gap-2">
          {["Deník", "Plánovač 2D a 3D", "Počasí a upozornění", "Úkoly na dnes"].map((t) => (
            <span key={t} className="rounded-full bg-[#3C8C40] px-3.5 py-2 text-sm font-semibold">
              {t}
            </span>
          ))}
        </div>
      </aside>
    </div>
  );
}

/** Seasonal headline for the green panel. */
function seasonLine(iso: string) {
  const m = Number(iso.slice(5, 7));
  if (m === 12 || m <= 2) return "Zima je ideální čas naplánovat jaro.";
  if (m <= 5) return "Jaro je tady. Co letos vysejete?";
  if (m <= 8) return "Léto na zahradě: zalévat, sklízet, zapisovat.";
  return "Podzim je čas sklizně a přípravy na zimu.";
}
