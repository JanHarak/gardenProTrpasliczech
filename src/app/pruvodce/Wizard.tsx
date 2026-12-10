"use client";

import { ThemeToggle } from "@/components/ThemeToggle";
import { BrandName } from "@/components/BrandName";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Icon, LogoMark } from "@/components/icons";
import { Segmented, Switch } from "@/components/ui-client";
import { WORK_CALENDAR } from "@/data/work-calendar";
import { GARDEN_SIZE_LABELS } from "@/lib/labels";
import type { Database } from "@/lib/supabase/database.types";
import { completeOnboarding, finishLater, previewWeather, type WizardInput } from "./actions";
import { reverseGeocode, searchPlaces, type Place } from "./geo";
import { CadastrePicker, fmt, type PickerMode } from "@/app/(app)/zahrada/nova/_components/CadastrePicker";
import { buildCadastreSelection, type CadastreSelection, type PickerValue } from "@/app/(app)/zahrada/nova/_lib/geo";

type GardenType = Database["public"]["Enums"]["garden_type"];
type GardenSize = Database["public"]["Enums"]["garden_size"];
type Experience = Database["public"]["Enums"]["experience_level"];
type Category = Database["public"]["Enums"]["app_category"];

export type WizardCrop = { pk: number; name: string; category: Category; sow: number[]; harvest: number[] };

type Initial = Omit<WizardInput, "unsure" | "nickname" | "step" | "cadastre">;

const STEP_LABELS = ["Poloha", "Zahrada", "Plodiny", "Rady a upozornění", "Hotovo"];

const TYPES: { value: GardenType; label: string; hint: string; icon: string }[] = [
  { value: "house", label: "Zahrada u domu", hint: "Celoročně po ruce", icon: "M3 11l9-7 9 7v9H3zM9 20v-6h6v6" },
  { value: "cottage", label: "Chata nebo chalupa", hint: "Jezdíte hlavně o víkendech", icon: "M4 20V10l8-6 8 6v10zM2 20h20M10 20v-5h4v5" },
  { value: "allotment", label: "Zahrádkářská osada", hint: "Parcela v kolonii", icon: "M3 6h8v6H3zM13 6h8v6h-8zM3 14h8v6H3zM13 14h8v6h-8z" },
  { value: "balcony", label: "Balkon nebo terasa", hint: "Truhlíky a květináče", icon: "M4 12h16M6 12v8M10 12v8M14 12v8M18 12v8M4 20h16M8 12V6h8v6" },
];
const TYPE_LABEL = Object.fromEntries(TYPES.map((t) => [t.value, t.label])) as Record<GardenType, string>;

const SIZES: GardenSize[] = ["lt50", "50_200", "200_500", "gt500"];

const LEVELS: { value: Experience; label: string; hint: string }[] = [
  { value: "beginner", label: "Začínám", hint: "Vysvětlíme každý krok a proč ho dělat" },
  { value: "intermediate", label: "Něco už umím", hint: "Připomeneme termíny a tipy" },
  { value: "advanced", label: "Zkušený zahrádkář", hint: "Jen to podstatné, bez vysvětlování" },
];

const NOTIFS: { key: keyof WizardInput["notify"]; label: string; hint: string; short: string }[] = [
  { key: "frost", label: "Mráz a přízemní mrazíky", hint: "Večer předem, abyste stihli zakrýt rostliny", short: "mráz" },
  { key: "drought", label: "Sucho a zálivka", hint: "Když delší dobu neprší", short: "sucho" },
  { key: "tasks", label: "Denní úkoly", hint: "Souhrn doporučených prací", short: "úkoly" },
  { key: "nameday", label: "Svátek a datum", hint: "Kdo má dnes svátek", short: "svátek" },
];

const TIMES = ["06:00", "07:00", "08:00", "18:00"];
const timeLabel = (t: string) => t.replace(/^0/, "");

const GROUPS: { label: string; cats: Category[] }[] = [
  { label: "Zelenina", cats: ["vegetable"] },
  { label: "Ovoce", cats: ["fruit"] },
  { label: "Bylinky a květiny", cats: ["herb", "flower"] },
];
const GROUP_PREVIEW = 12;

export function Wizard({
  firstName,
  greetingName,
  initialNickname,
  dateLine,
  greeting,
  month,
  crops,
  initial,
}: {
  firstName: string;
  greetingName: string;
  initialNickname: string;
  dateLine: string;
  greeting: string;
  month: number;
  crops: WizardCrop[];
  initial: Initial;
}) {
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const [location, setLocation] = useState<Place | null>(initial.location);
  const [gardenType, setGardenType] = useState<GardenType | null>(initial.gardenType);
  const [size, setSize] = useState<GardenSize | null>(initial.size);
  const [chosen, setChosen] = useState<Set<number>>(() => new Set(initial.cropPks));
  const [unsure, setUnsure] = useState(false);
  const [experience, setExperience] = useState<Experience | null>(initial.experience);
  const [nickname, setNickname] = useState(initialNickname);
  const [notify, setNotify] = useState(initial.notify);
  const [digestTime, setDigestTime] = useState(TIMES.includes(initial.digestTime) ? initial.digestTime : "07:00");
  const [cadastre, setCadastre] = useState<CadastreSelection | null>(null);
  const [locMode, setLocMode] = useState<"katastr" | "obec">(initial.location ? "obec" : "katastr");
  const [pickerMode, setPickerMode] = useState<PickerMode>("mapa");
  const geoToken = useRef(0);
  const geoCache = useRef<{ key: string; municipality: string | null; region: string | null; postcode: string | null } | null>(null);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const input = (): WizardInput => ({
    location,
    gardenType,
    size,
    cropPks: [...chosen],
    unsure,
    experience,
    nickname,
    notify,
    digestTime,
    step,
    cadastre,
  });

  // Cadastre selection → garden + location. Fills obec/kraj/PSČ by reverse-geocoding
  // the plot centre (ČÚZK gives obec/PSČ but no kraj, and a map-only pick has no obec).
  const onCadastre = (v: PickerValue | null) => {
    setError("");
    if (!v) {
      setCadastre(null);
      setLocation(null);
      return;
    }
    const base = buildCadastreSelection(v, v.autoW, v.autoL);
    const key = `${base.lat.toFixed(3)},${base.lon.toFixed(3)}`;
    const cache = geoCache.current;
    const apply = (municipality: string | null, region: string | null, postcode: string | null) => {
      setCadastre({ ...base, municipality, region, postcode });
      setLocation(municipality ? { municipality, region, postcode, lat: base.lat, lon: base.lon } : null);
    };
    // Optimistic: obec from ČÚZK, else the last resolved area — avoids blanking on parcel/building toggles.
    apply(base.municipality ?? cache?.municipality ?? null, base.region ?? cache?.region ?? null, base.postcode ?? cache?.postcode ?? null);
    // Reverse-geocode (kraj + obec for a map-only pick) once per plot area, not on every toggle.
    if (cache?.key === key) return;
    const token = ++geoToken.current;
    reverseGeocode(base.lat, base.lon)
      .then((rev) => {
        if (token !== geoToken.current) return;
        const municipality = base.municipality ?? rev.municipality ?? null;
        const region = rev.region ?? base.region ?? null;
        const postcode = base.postcode ?? rev.postcode ?? null;
        geoCache.current = { key, municipality, region, postcode };
        apply(municipality, region, postcode);
      })
      .catch(() => {});
  };

  const validate = (): string => {
    if (step === 1 && !location) return "Vyberte obec ze seznamu, nebo použijte svou polohu.";
    if (step === 2 && !gardenType) return "Vyberte, jakou máte zahradu.";
    if (step === 3 && !chosen.size && !unsure) return "Vyberte aspoň jednu plodinu, nebo zvolte „Zatím nevím“.";
    if (step === 4 && !experience) return "Vyberte, jak vám máme radit.";
    return "";
  };

  const next = () => {
    const e = validate();
    if (e) {
      setError(e);
      return;
    }
    setError("");
    if (step < 4) {
      setStep(step + 1);
      return;
    }
    startTransition(async () => {
      const res = await completeOnboarding(input());
      if (res.ok) setStep(5);
      else setError(res.error);
    });
  };

  const later = () => {
    setError("");
    startTransition(async () => {
      const res = await finishLater(input());
      if (res && !res.ok) setError(res.error);
    });
  };

  // Live preview
  const [weather, setWeather] = useState<{ key: string; text: string | null } | null>(null);
  const locKey = location ? `${location.lat},${location.lon}` : "";
  useEffect(() => {
    if (!location) return;
    let cancelled = false;
    const key = `${location.lat},${location.lon}`;
    previewWeather(location.lat, location.lon)
      .then((text) => {
        if (!cancelled) setWeather({ key, text });
      })
      .catch(() => {
        if (!cancelled) setWeather({ key, text: null });
      });
    return () => {
      cancelled = true;
    };
  }, [location]);
  const weatherText = weather && weather.key === locKey ? (weather.text ?? "Počasí se nepodařilo načíst") : "Načítáme počasí…";

  const chosenCrops = crops.filter((c) => chosen.has(c.pk));
  const previewTasks = (() => {
    const t: string[] = [];
    for (const c of chosenCrops) if (c.sow.includes(month)) t.push(`Vysít nebo vysadit: ${c.name.toLocaleLowerCase("cs-CZ")}`);
    for (const c of chosenCrops) if (c.harvest.includes(month)) t.push(`Sklidit: ${c.name.toLocaleLowerCase("cs-CZ")}`);
    for (const w of WORK_CALENDAR[month] ?? []) if (w.main) t.push(w.title);
    return t.slice(0, 3);
  })();

  const summary = [
    { k: "Poloha", v: location ? location.municipality : "–" },
    { k: "Zahrada", v: gardenType ? `${TYPE_LABEL[gardenType]}${size ? `, ${GARDEN_SIZE_LABELS[size]}` : ""}` : "–" },
    { k: "Plodiny", v: chosen.size ? `${chosen.size} ${chosen.size === 1 ? "vybraná" : chosen.size < 5 ? "vybrané" : "vybraných"}` : unsure ? "poradíme podle sezóny" : "–" },
    {
      k: "Upozornění",
      v: NOTIFS.some((n) => notify[n.key]) ? `${NOTIFS.filter((n) => notify[n.key]).map((n) => n.short).join(", ")} · ${timeLabel(digestTime)}` : "vypnutá",
    },
  ];

  const h1 = "m-0 text-[clamp(24px,3vw,30px)] font-extrabold tracking-[-0.02em] outline-none";
  const lead = "m-0 text-base leading-relaxed text-ink-soft";

  return (
    <div className="flex min-h-dvh flex-col bg-background text-ink">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-3 px-[clamp(16px,3vw,32px)] py-3 sm:py-3.5">
          <span className="flex items-center gap-2.5">
            <LogoMark size={32} />
            <BrandName className="text-[19px] sm:text-[21px]" />
          </span>
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            {step < 5 ? (
              <button type="button" onClick={later} disabled={pending} className="btn btn-ghost min-h-11 px-2 text-sm font-semibold">
                Dokončit později
              </button>
            ) : null}
          </div>
        </div>
        {/* Mobile stepper */}
        <div className="px-4 pb-3 sm:hidden">
          <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
            {STEP_LABELS.map((l, i) => (
              <span key={l} className="h-1.5 rounded-[3px]" style={{ background: i + 1 <= step ? "var(--color-primary)" : "var(--color-border)" }} />
            ))}
          </div>
          <p className="m-0 mt-2 text-[13px] font-bold text-primary">
            Krok {step} z 5 · {STEP_LABELS[step - 1]}
          </p>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1120px] flex-1 flex-wrap items-start gap-7 px-[clamp(16px,3vw,32px)] pt-5 pb-32 sm:pt-7 sm:pb-10">
        <main id="obsah" className="flex min-w-0 flex-[999_1_520px] flex-col gap-6">
          <ol aria-label="Kroky průvodce" className="m-0 hidden list-none grid-cols-5 gap-2 p-0 sm:grid">
            {STEP_LABELS.map((l, i) => {
              const n = i + 1;
              return (
                <li key={l} aria-current={n === step ? "step" : undefined} className="flex flex-col gap-2">
                  <span className="h-1.5 rounded-[3px]" style={{ background: n <= step ? "var(--color-primary)" : "var(--color-border)" }} />
                  <span className={`text-[13px] ${n === step ? "font-extrabold" : "font-semibold"} ${n <= step ? "text-ink" : "text-muted"}`}>{l}</span>
                </li>
              );
            })}
          </ol>

          <section aria-live="polite" className="flex flex-col gap-5 rounded-[20px] border border-border bg-surface p-[clamp(18px,3vw,32px)]">
            <span className="hidden text-[13px] font-bold text-primary sm:block">Krok {step} z 5</span>

            {step === 1 ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <h1 ref={headingRef} tabIndex={-1} className={h1}>
                    {greetingName ? `Vítejte, ${greetingName}! ` : "Vítejte! "}Kde je vaše zahrada?
                  </h1>
                  <p className={lead}>Podle místa hlídáme mráz a sucho a doporučujeme termíny výsevu pro váš kraj.</p>
                </div>
                {locMode === "katastr" ? (
                  <div className="flex flex-col gap-4">
                    <Segmented
                      label="Jak najít pozemek"
                      value={pickerMode}
                      onChange={setPickerMode}
                      options={[
                        { value: "mapa", label: "Na mapě" },
                        { value: "adresa", label: "Adresa" },
                        { value: "parcela", label: "Číslo parcely" },
                      ]}
                    />
                    <CadastrePicker mode={pickerMode} onValueChange={onCadastre} onError={(m) => setError(m ?? "")} />
                    <button
                      type="button"
                      className="btn btn-ghost min-h-11 self-start px-2 text-sm font-semibold"
                      onClick={() => {
                        setLocMode("obec");
                        setCadastre(null);
                        setError("");
                      }}
                    >
                      Zadat jen obec a PSČ
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    <LocationStep
                      location={location}
                      onPick={(p) => {
                        setLocation(p);
                        setCadastre(null);
                        setError("");
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost min-h-11 self-start px-2 text-sm font-semibold"
                      onClick={() => {
                        setLocMode("katastr");
                        setError("");
                      }}
                    >
                      Najít pozemek přesně v katastru
                    </button>
                  </div>
                )}
              </>
            ) : null}

            {step === 2 ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <h1 ref={headingRef} tabIndex={-1} className={h1}>
                    Jakou máte zahradu?
                  </h1>
                  <p className={lead}>Připravíme vám plánovač ve správné velikosti.</p>
                </div>
                <fieldset className="m-0 border-0 p-0">
                  <legend className="sr-only">Typ zahrady</legend>
                  <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5">
                    {TYPES.map((t) => (
                      <RadioCard
                        key={t.value}
                        name="garden-type"
                        checked={gardenType === t.value}
                        onChange={() => {
                          setGardenType(t.value);
                          setError("");
                        }}
                      >
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-primary">
                          <path d={t.icon} />
                        </svg>
                        <strong className="text-[15px]">{t.label}</strong>
                        <span className="text-[13px] leading-snug text-muted">{t.hint}</span>
                      </RadioCard>
                    ))}
                  </div>
                </fieldset>
                {gardenType !== "balcony" ? (
                  cadastre ? (
                    <p className="m-0 rounded-xl bg-surface-alt px-3.5 py-3 text-sm">
                      Rozměr z katastru: <strong>{fmt(cadastre.width)} × {fmt(cadastre.length)} m</strong>
                    </p>
                  ) : (
                    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
                      <legend className="mb-2 p-0 text-sm font-bold">
                        Přibližná velikost <span className="font-normal text-muted">(nepovinné)</span>
                      </legend>
                      <div className="flex flex-wrap gap-2">
                        {SIZES.map((z) => (
                          <PillRadio key={z} name="garden-size" checked={size === z} onChange={() => setSize(z)}>
                            {GARDEN_SIZE_LABELS[z]}
                          </PillRadio>
                        ))}
                      </div>
                    </fieldset>
                  )
                ) : null}
              </>
            ) : null}

            {step === 3 ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <h1 ref={headingRef} tabIndex={-1} className={h1}>
                    Co pěstujete, nebo chcete pěstovat?
                  </h1>
                  <p className={lead}>Vyberte libovolný počet. Podle toho sestavíme kalendář a denní úkoly.</p>
                </div>
                <CropStep
                  crops={crops}
                  chosen={chosen}
                  toggle={(pk) => {
                    setChosen((prev) => {
                      const s = new Set(prev);
                      if (s.has(pk)) s.delete(pk);
                      else s.add(pk);
                      return s;
                    });
                    setUnsure(false);
                    setError("");
                  }}
                />
                <button
                  type="button"
                  aria-pressed={unsure}
                  onClick={() => {
                    setUnsure(!unsure);
                    if (!unsure) setChosen(new Set());
                    setError("");
                  }}
                  className={`min-h-11 cursor-pointer self-start rounded-[10px] border border-dashed px-3.5 text-sm font-semibold text-ink ${unsure ? "border-primary bg-primary-tint" : "border-checkbox bg-surface"}`}
                >
                  Zatím nevím, poraďte mi podle sezóny
                </button>
              </>
            ) : null}

            {step === 4 ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <h1 ref={headingRef} tabIndex={-1} className={h1}>
                    Jak vám máme radit?
                  </h1>
                  <p className={lead}>Začátečníkům vysvětlíme každý krok, zkušeným ukážeme jen to podstatné.</p>
                </div>
                <fieldset className="m-0 border-0 p-0">
                  <legend className="sr-only">Zkušenosti</legend>
                  <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-2.5">
                    {LEVELS.map((l) => (
                      <RadioCard
                        key={l.value}
                        name="experience"
                        checked={experience === l.value}
                        onChange={() => {
                          setExperience(l.value);
                          setError("");
                        }}
                      >
                        <strong className="text-[15px]">{l.label}</strong>
                        <span className="text-[13px] leading-snug text-muted">{l.hint}</span>
                      </RadioCard>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label htmlFor="wz-nickname" className="field-label">
                    Jak vám máme říkat? <span className="font-normal text-muted">(nepovinné)</span>
                  </label>
                  <input
                    id="wz-nickname"
                    type="text"
                    autoComplete="nickname"
                    maxLength={60}
                    placeholder={firstName || "Jana"}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    className="input max-w-[360px] rounded-xl text-base"
                  />
                </div>
                <div className="flex flex-col">
                  <span className="mb-1 text-sm font-bold">Upozornění</span>
                  {NOTIFS.map((n) => (
                    <div key={n.key} className="border-b border-border py-1.5">
                      <Switch label={n.label} description={n.hint} checked={notify[n.key]} onChange={(v) => setNotify((s) => ({ ...s, [n.key]: v }))} />
                    </div>
                  ))}
                </div>
                <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
                  <legend className="mb-2 p-0 text-sm font-bold">Denní souhrn posílat v</legend>
                  <div className="flex flex-wrap gap-2">
                    {TIMES.map((t) => (
                      <PillRadio key={t} name="digest-time" checked={digestTime === t} onChange={() => setDigestTime(t)} square>
                        {timeLabel(t)}
                      </PillRadio>
                    ))}
                  </div>
                </fieldset>
              </>
            ) : null}

            {step === 5 ? (
              <div className="flex flex-col items-start gap-3.5">
                <span className="flex size-16 items-center justify-center rounded-full bg-primary-tint text-primary">
                  <Icon name="check" size={32} strokeWidth={2.5} />
                </span>
                <h1 ref={headingRef} tabIndex={-1} className={h1}>
                  Hotovo, zahrada je připravená
                </h1>
                <p className={lead}>
                  Na přehledu už máte počasí pro {location?.municipality ?? "vaši obec"} a první doporučené úkoly. Teď je dobrý čas zakreslit zahradu.
                </p>
                <dl className="m-0 grid w-full grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-2.5">
                  {summary.map((r) => (
                    <div key={r.k} className="flex flex-col gap-0.5 rounded-xl bg-surface-alt px-3.5 py-3">
                      <dt className="text-[13px] text-muted">{r.k}</dt>
                      <dd className="m-0 text-[15px] font-bold">{r.v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="flex flex-wrap gap-2.5">
                  <Link href="/planovac" className="btn btn-primary min-h-[52px] rounded-xl px-[22px] text-base font-extrabold">
                    Zakreslit zahradu
                  </Link>
                  <Link href="/prehled" className="btn btn-secondary min-h-[52px] rounded-xl px-5 text-base">
                    Přejít na přehled
                  </Link>
                </div>
                <span className="caption">Vše můžete kdykoli změnit v nastavení.</span>
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="m-0 text-sm font-semibold text-danger">
                {error}
              </p>
            ) : null}
          </section>

          {step < 5 ? (
            <div className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface px-4 pt-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
              <div className="flex items-center justify-between gap-3 pb-3 sm:pb-0">
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setStep(Math.max(1, step - 1));
                  }}
                  className={`btn btn-secondary min-h-12 rounded-xl ${step === 1 ? "invisible" : ""}`}
                >
                  Zpět
                </button>
                <div className="flex items-center gap-2.5">
                  {step === 3 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setUnsure(true);
                        setChosen(new Set());
                        setError("");
                        setStep(4);
                      }}
                      className="btn btn-ghost min-h-12 px-3 font-semibold"
                    >
                      Přeskočit
                    </button>
                  ) : null}
                  <button type="button" onClick={next} disabled={pending} className="btn btn-primary min-h-12 rounded-xl px-6 font-extrabold">
                    {pending && step === 4 ? "Ukládáme…" : step === 4 ? "Dokončit" : "Pokračovat"}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </main>

        <aside aria-label="Náhled vašeho přehledu" className="hidden min-w-0 flex-[1_1_300px] flex-col gap-3.5 rounded-[20px] border border-border bg-surface p-5 lg:flex">
          <span className="text-[13px] font-bold tracking-[0.06em] text-primary uppercase">Náhled vašeho přehledu</span>
          <div className="flex flex-col gap-0.5">
            <strong className="text-lg">{nickname.trim() || greetingName ? `${greeting}, ${nickname.trim() || greetingName}` : greeting}</strong>
            <span className="caption">{dateLine}</span>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-surface-alt p-3">
            <Icon name="cloud" size={32} strokeWidth={1.8} className="shrink-0 text-primary" />
            <span className="flex flex-col">
              <strong className="text-[15px]">{location?.municipality ?? "Vaše obec"}</strong>
              <span className="caption">{location ? weatherText : "Počasí ukážeme po výběru místa"}</span>
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-bold">Zahrada</span>
            <span className={`text-sm ${gardenType ? "text-ink" : "text-muted"}`}>
              {gardenType ? `${TYPE_LABEL[gardenType]}${size && gardenType !== "balcony" ? `, ${GARDEN_SIZE_LABELS[size]}` : ""}` : "Vyberete ve 2. kroku"}
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-bold">Pěstujete</span>
            <div className="flex flex-wrap gap-1.5">
              {chosenCrops.length ? (
                <>
                  {chosenCrops.slice(0, 8).map((c) => (
                    <span key={c.pk} className="rounded-full bg-primary-tint px-2.5 py-1 text-[13px] font-semibold text-primary-dark">
                      {c.name}
                    </span>
                  ))}
                  {chosenCrops.length > 8 ? <span className="caption self-center">a další {chosenCrops.length - 8}</span> : null}
                </>
              ) : (
                <span className="text-sm text-muted">{unsure ? "Poradíme podle sezóny" : "Vyberete ve 3. kroku"}</span>
              )}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-bold">Úkoly na dnes</span>
            {previewTasks.map((t) => (
              <span key={t} className="flex items-center gap-2 text-sm">
                <span className="size-4 shrink-0 rounded-[5px] border-2 border-checkbox" />
                {t}
              </span>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

/** Card-style native radio (keyboard arrows work out of the box). */
function RadioCard({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label
      className={`flex min-h-[110px] cursor-pointer flex-col items-start gap-2 rounded-[14px] border-2 p-4 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${
        checked ? "border-primary bg-primary-tint" : "border-border bg-surface hover:border-border-strong"
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      {children}
    </label>
  );
}

function PillRadio({ name, checked, onChange, children, square = false }: { name: string; checked: boolean; onChange: () => void; children: ReactNode; square?: boolean }) {
  return (
    <label
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center border px-4 text-sm has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${
        square ? "min-w-[72px] rounded-[10px] font-bold" : "rounded-full font-semibold"
      } ${checked ? "border-primary bg-primary text-on-primary" : "border-border-strong bg-surface text-ink-soft"}`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      {children}
    </label>
  );
}

/** Step 1: municipality / PSČ search (Open-Meteo geocoding) + browser geolocation. */
function LocationStep({ location, onPick }: { location: Place | null; onPick: (p: Place) => void }) {
  const [query, setQuery] = useState(location?.municipality ?? "");
  const [results, setResults] = useState<Place[]>([]);
  const [status, setStatus] = useState<"" | "loading" | "empty" | "error">("");
  const [gpsState, setGpsState] = useState<"" | "loading" | "error" | "denied">("");

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      ctrl.current?.abort();
    },
    [],
  );

  const onQuery = (value: string) => {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    ctrl.current?.abort();
    const q = value.trim();
    if (q.length < 2) {
      setResults([]);
      setStatus("");
      return;
    }
    timer.current = setTimeout(() => {
      const c = new AbortController();
      ctrl.current = c;
      setStatus("loading");
      searchPlaces(q, c.signal)
        .then((r) => {
          setResults(r);
          setStatus(r.length ? "" : "empty");
        })
        .catch((e) => {
          if ((e as Error).name !== "AbortError") setStatus("error");
        });
    }, 250);
  };

  const pick = (p: Place) => {
    if (timer.current) clearTimeout(timer.current);
    ctrl.current?.abort();
    setQuery(p.municipality);
    setResults([]);
    setStatus("");
    onPick(p);
  };

  const useGps = () => {
    if (!("geolocation" in navigator)) {
      setGpsState("error");
      return;
    }
    setGpsState("loading");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const place = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
        setGpsState("");
        pick(place);
      },
      (err) => setGpsState(err.code === err.PERMISSION_DENIED ? "denied" : "error"),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label htmlFor="wz-place" className="field-label">
          Obec nebo PSČ
        </label>
        <input
          id="wz-place"
          type="text"
          autoComplete="address-level2"
          placeholder="Začněte psát, třeba Chotěboř"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          aria-describedby="wz-place-status"
          className="input min-h-[50px] rounded-xl text-base"
        />
        <p id="wz-place-status" className="caption m-0 mt-1.5" aria-live="polite">
          {status === "loading"
            ? "Hledáme…"
            : status === "empty"
              ? "Nic jsme nenašli. Zkuste jiný název nebo PSČ."
              : status === "error"
                ? "Vyhledávání teď nefunguje. Zkuste to za chvíli, nebo použijte svou polohu."
                : results.length
                  ? `${results.length} ${results.length === 1 ? "návrh" : results.length < 5 ? "návrhy" : "návrhů"}, vyberte ze seznamu.`
                  : ""}
        </p>
        {results.length ? (
          <ul aria-label="Návrhy obcí" className="m-0 mt-1 flex list-none flex-col gap-1 rounded-xl border border-border p-1.5">
            {results.map((p) => (
              <li key={`${p.municipality}-${p.lat}-${p.lon}`}>
                <button
                  type="button"
                  onClick={() => pick(p)}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg border-0 bg-surface px-2.5 text-left text-[15px] text-ink hover:bg-surface-alt"
                >
                  <span className="font-semibold">
                    {p.municipality}
                    {p.postcode ? <span className="ml-2 font-normal text-muted">{p.postcode.replace(/^(\d{3})(\d{2})$/, "$1 $2")}</span> : null}
                  </span>
                  <span className="text-[13px] text-muted">{[p.district, p.region].filter(Boolean).join(", ")}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <button type="button" onClick={useGps} disabled={gpsState === "loading"} className="btn btn-secondary self-start text-sm text-primary-dark">
          <Icon name="locate" size={18} className="text-primary" />
          {gpsState === "loading" ? "Zjišťujeme polohu…" : "Použít moji polohu"}
        </button>
        {gpsState === "denied" || gpsState === "error" ? (
          <p role="alert" className="field-error m-0">
            {gpsState === "denied" ? "Přístup k poloze je v prohlížeči zakázaný. Napište prosím obec nebo PSČ." : "Polohu se nepodařilo zjistit. Napište prosím obec nebo PSČ."}
          </p>
        ) : null}
      </div>

      {location ? (
        <div className="flex items-center gap-3 rounded-[14px] bg-primary-tint p-3.5">
          <Icon name="check" size={22} strokeWidth={2.5} className="shrink-0 text-primary" />
          <span className="text-[15px]">
            <strong>{location.municipality}</strong>
            {location.region ? `, ${location.region}` : ""}. Počasí a upozornění nastavíme pro toto místo.
          </span>
        </div>
      ) : null}
    </div>
  );
}

/** Step 3: crops in groups, common ones first, with a quick filter. */
function CropStep({ crops, chosen, toggle }: { crops: WizardCrop[]; chosen: Set<number>; toggle: (pk: number) => void }) {
  const [filter, setFilter] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const q = filter.trim().toLocaleLowerCase("cs-CZ");

  return (
    <div className="flex flex-col gap-5">
      {crops.length > 24 ? (
        <div className="relative max-w-[360px]">
          <label htmlFor="wz-crop-filter" className="sr-only">
            Hledat plodinu
          </label>
          <Icon name="search" size={18} className="pointer-events-none absolute top-[15px] left-3.5 text-muted" />
          <input id="wz-crop-filter" type="search" placeholder="Hledat plodinu" value={filter} onChange={(e) => setFilter(e.target.value)} className="input rounded-xl pl-10 text-base" />
        </div>
      ) : null}
      {GROUPS.map((g) => {
        const all = crops.filter((c) => g.cats.includes(c.category) && (!q || c.name.toLocaleLowerCase("cs-CZ").includes(q)));
        if (!all.length) return null;
        const open = expanded[g.label] || Boolean(q);
        // Always show selected ones even when collapsed
        const shown = open ? all : [...all.slice(0, GROUP_PREVIEW), ...all.slice(GROUP_PREVIEW).filter((c) => chosen.has(c.pk))];
        const hidden = all.length - shown.length;
        return (
          <div key={g.label} role="group" aria-labelledby={`grp-${g.label}`} className="flex flex-col gap-2">
            <span id={`grp-${g.label}`} className="text-sm font-bold">
              {g.label}
            </span>
            <div className="flex flex-wrap gap-2">
              {shown.map((c) => {
                const on = chosen.has(c.pk);
                return (
                  <button key={c.pk} type="button" aria-pressed={on} onClick={() => toggle(c.pk)} className="chip min-h-11">
                    {on ? <Icon name="check" size={14} strokeWidth={3.5} /> : null}
                    {c.name}
                  </button>
                );
              })}
              {hidden > 0 ? (
                <button type="button" onClick={() => setExpanded((s) => ({ ...s, [g.label]: true }))} className="btn btn-ghost min-h-11 px-2 text-sm">
                  Zobrazit další ({hidden})
                </button>
              ) : null}
            </div>
          </div>
        );
      })}
      {q && !crops.some((c) => c.name.toLocaleLowerCase("cs-CZ").includes(q)) ? <p className="caption m-0">Takovou plodinu v nabídce nemáme. Další najdete později v katalogu.</p> : null}
    </div>
  );
}
