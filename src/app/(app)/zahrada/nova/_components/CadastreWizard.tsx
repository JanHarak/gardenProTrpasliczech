"use client";

import { useEffect, useId, useMemo, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { Segmented } from "@/components/ui-client";
import type { ParcelDTO } from "@/app/api/katastr/_lib/cuzk";
import { createGarden, type NewGardenInput } from "../actions";
import { computeFrame, localBox, localOutline, pointInRing, ringCentroid, type LonLat } from "../_lib/geo";
import { OrthoMap, type MapShape } from "./OrthoMap";

type Suggestion = { text: string; magicKey: string; type: string | null };
type Place = { lat: number; lon: number; address: string; municipality: string | null; postcode: string | null };
type Building = { id: string; ring: LonLat[]; keep: boolean };

async function getJson<T>(url: string): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) return { ok: false, error: data.error ?? "Služba ČÚZK teď neodpovídá." };
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Služba ČÚZK teď neodpovídá. Zkuste to za chvíli, nebo zadejte rozměry ručně." };
  }
}

const fmt = (n: number, d = 1) => new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: d }).format(n);
const parseNum = (s: string) => {
  const n = Number(s.replace(",", ".").trim());
  return Number.isFinite(n) ? n : NaN;
};

function parcelCount(n: number) {
  return n === 1 ? "1 parcela" : n >= 2 && n <= 4 ? `${n} parcely` : `${n} parcel`;
}

export function CadastreWizard({ defaultName }: { defaultName: string }) {
  const uid = useId();
  const [mode, setMode] = useState<"mapa" | "adresa" | "parcela" | "rucne">("mapa");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, startSave] = useTransition();

  // address search
  const [q, setQ] = useState("");
  const [sugs, setSugs] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);

  // parcel number search
  const [kuQ, setKuQ] = useState("");
  const [kuOpts, setKuOpts] = useState<{ code: number; name: string }[]>([]);
  const [ku, setKu] = useState<{ code: number; name: string } | null>(null);
  const [num, setNum] = useState("");
  const [druh, setDruh] = useState<"p" | "st">("p");

  const [place, setPlace] = useState<Place | null>(null);
  const [parcels, setParcels] = useState<ParcelDTO[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [fit, setFit] = useState<{ key: string; rings: LonLat[][] } | null>(null);

  const [name, setName] = useState(defaultName);
  const [wText, setWText] = useState("");
  const [lText, setLText] = useState("");

  // ----- address autocomplete -----
  useEffect(() => {
    const s = q.trim();
    if (s.length < 3) return;
    const t = setTimeout(async () => {
      const r = await getJson<{ suggestions: Suggestion[] }>(`/api/katastr/hledat?q=${encodeURIComponent(s)}`);
      if (r.ok) {
        setSugs(r.data.suggestions);
        setActive(-1);
        setOpen(true);
      } else setError(r.error);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const s = kuQ.trim();
    if (s.length < 2 || (ku && ku.name === s)) return;
    const t = setTimeout(async () => {
      const r = await getJson<{ items: { code: number; name: string }[] }>(`/api/katastr/ku?q=${encodeURIComponent(s)}`);
      if (r.ok) setKuOpts(r.data.items);
    }, 300);
    return () => clearTimeout(t);
  }, [kuQ, ku]);

  const addParcel = (p: ParcelDTO, refit: boolean) => {
    setParcels((prev) => {
      if (prev.some((x) => x.id === p.id)) return prev;
      const next = [...prev, p];
      if (refit) setFit({ key: next.map((x) => x.id).join(","), rings: next.flatMap((x) => x.rings) });
      return next;
    });
  };

  const parcelAt = async (lat: number, lon: number, refit: boolean) => {
    setBusy(true);
    const r = await getJson<{ parcel: ParcelDTO }>(`/api/katastr/parcela?lat=${lat}&lon=${lon}`);
    setBusy(false);
    if (r.ok) {
      setError(null);
      addParcel(r.data.parcel, refit);
      return r.data.parcel;
    }
    setError(r.error);
    return null;
  };

  const pickSuggestion = async (s: Suggestion, selectParcel = mode === "adresa") => {
    setOpen(false);
    setQ(s.text);
    setBusy(true);
    setError(null);
    const r = await getJson<Place>(`/api/katastr/poloha?text=${encodeURIComponent(s.text)}&magicKey=${encodeURIComponent(s.magicKey)}`);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    if (!selectParcel) {
      // "Na mapě": only fly there, the user clicks the parcels
      setFit({ key: `go${r.data.lat},${r.data.lon}`, rings: [[[r.data.lon - 0.0012, r.data.lat - 0.0008], [r.data.lon + 0.0012, r.data.lat + 0.0008]]] });
      if (!place) setPlace(r.data);
      if (r.data.municipality && !parcels.length) setName(`Zahrada ${r.data.municipality}`);
      return;
    }
    setPlace(r.data);
    setParcels([]);
    setBuildings([]);
    if (r.data.municipality) setName(`Zahrada ${r.data.municipality}`);
    const p = await parcelAt(r.data.lat, r.data.lon, true);
    if (!p) setFit({ key: `pt${r.data.lat},${r.data.lon}`, rings: [[[r.data.lon - 0.0008, r.data.lat - 0.0005], [r.data.lon + 0.0008, r.data.lat + 0.0005]]] });
  };

  const searchNumber = async () => {
    if (!ku) {
      setError("Vyberte katastrální území ze seznamu.");
      return;
    }
    setBusy(true);
    setError(null);
    const r = await getJson<{ parcel: ParcelDTO }>(`/api/katastr/parcela?ku=${ku.code}&cislo=${encodeURIComponent(num)}&druh=${druh}`);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    const c = ringCentroid(r.data.parcel.rings[0]);
    setPlace({ lat: c[1], lon: c[0], address: `${ku.name}, parc. č. ${r.data.parcel.number}`, municipality: ku.name, postcode: null });
    setName(`Zahrada ${ku.name}`);
    setParcels([]);
    setBuildings([]);
    addParcel(r.data.parcel, true);
  };

  const goToMyLocation = () => {
    if (!navigator.geolocation) {
      setError("Prohlížeč neumí zjistit polohu. Najděte místo podle adresy.");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBusy(false);
        setError(null);
        const { latitude: lat, longitude: lon } = coords;
        setFit({ key: `me${lat},${lon}`, rings: [[[lon - 0.0012, lat - 0.0008], [lon + 0.0012, lat + 0.0008]]] });
      },
      () => {
        setBusy(false);
        setError("Polohu se nepodařilo zjistit. Najděte místo podle adresy.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const onMapPick = async ([lon, lat]: LonLat) => {
    const hit = parcels.find((p) => p.rings.some((ring) => pointInRing([lon, lat], ring)));
    if (hit) {
      setParcels((prev) => prev.filter((p) => p.id !== hit.id));
      return;
    }
    if (!place) setPlace({ lat, lon, address: "Vybráno na mapě", municipality: null, postcode: null });
    await parcelAt(lat, lon, false);
  };

  // Buildings (RÚIAN) on the selected parcels → suggested objects.
  const parcelKey = parcels.map((p) => p.id).join(",");
  useEffect(() => {
    if (!parcels.length) return;
    const all = parcels.flatMap((p) => p.rings.flat());
    const bbox = [Math.min(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[0])), Math.max(...all.map((p) => p[1]))];
    if (bbox[2] - bbox[0] > 0.02 || bbox[3] - bbox[1] > 0.02) return;
    let cancelled = false;
    void getJson<{ buildings: { id: string; ring: LonLat[] }[] }>(`/api/katastr/budovy?bbox=${bbox.map((n) => n.toFixed(6)).join(",")}`).then((r) => {
      if (cancelled || !r.ok) return;
      const inside = r.data.buildings.filter((b) => parcels.some((p) => p.rings.some((ring) => pointInRing(ringCentroid(b.ring), ring))));
      setBuildings((prev) => inside.map((b) => ({ ...b, keep: prev.find((x) => x.id === b.id)?.keep ?? true })));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parcelKey]);

  const shownSugs = q.trim().length >= 3 ? sugs : [];
  const shownBuildings = parcels.length ? buildings : [];
  const rings = useMemo(() => parcels.flatMap((p) => p.rings), [parcels]);
  const frame = useMemo(() => computeFrame(rings), [rings]);
  const approx = parcels.some((p) => p.accuracy !== "DKM");
  const autoW = frame ? Math.ceil(frame.width * 10) / 10 : null;
  const autoL = frame ? Math.ceil(frame.length * 10) / 10 : null;
  const tooBig = !!frame && (frame.width > 999 || frame.length > 999);

  const shapes: MapShape[] = [
    ...parcels.map((p) => ({ id: p.id, rings: p.rings, kind: "parcel" as const })),
    ...shownBuildings.map((b) => ({ id: `b${b.id}`, rings: [b.ring], kind: b.keep ? ("building" as const) : ("building-off" as const) })),
  ];

  const submit = (input: NewGardenInput) =>
    startSave(async () => {
      setError(null);
      const res = await createGarden(input);
      if (res?.error) setError(res.error);
    });

  const saveCadastre = () => {
    if (!frame || !place) return;
    const W = Number.isFinite(parseNum(wText)) && wText ? parseNum(wText) : autoW!;
    const L = Number.isFinite(parseNum(lText)) && lText ? parseNum(lText) : autoL!;
    if (!(W >= 1 && W <= 999 && L >= 1 && L <= 999)) {
      setError("Rozměr pozemku musí být 1–999 m.");
      return;
    }
    const boxes = shownBuildings
      .filter((b) => b.keep)
      .map((b) => {
        const box = localBox(frame, b.ring, W, L);
        if (!box) return null;
        // Non-rectangular or rotated buildings fill their box poorly → "Ověřte".
        const pts = b.ring.map((p) => p);
        let a = 0;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
        const areaM2 = Math.abs(a / 2) * 111320 * Math.cos((frame.lat0 * Math.PI) / 180) * 110574;
        return { x: box.x, y: box.y, width: box.w, length: box.h, needsCheck: areaM2 / (box.w * box.h) < 0.8 };
      })
      .filter((b) => b !== null);
    submit({
      name,
      width: W,
      length: L,
      lat: frame.center.lat,
      lon: frame.center.lon,
      municipality: place.municipality,
      postcode: place.postcode,
      parcels: parcels.map((p) => ({ ku: p.kuName, kuCode: p.kuCode, number: p.number, accuracy: p.accuracy })),
      outline: localOutline(frame, rings),
      origin: frame.origin,
      northRotation: frame.northRotation,
      boundaryApproximate: approx,
      buildings: boxes,
    });
  };

  const saveManual = () => {
    const W = parseNum(wText);
    const L = parseNum(lText);
    if (!(W >= 1 && W <= 999 && L >= 1 && L <= 999)) {
      setError("Zadejte šířku a délku pozemku v metrech (1–999).");
      return;
    }
    submit({ name, width: W, length: L, lat: place?.lat ?? null, lon: place?.lon ?? null, municipality: place?.municipality ?? null, postcode: place?.postcode ?? null });
  };

  const listId = `${uid}-list`;

  return (
    <div className="flex flex-col gap-5">
      <Segmented
        label="Jak najít pozemek"
        value={mode}
        onChange={(m) => {
          setMode(m);
          setError(null);
        }}
        options={[
          { value: "mapa", label: "Na mapě" },
          { value: "adresa", label: "Adresa" },
          { value: "parcela", label: "Číslo parcely" },
          { value: "rucne", label: "Zadat ručně" },
        ]}
      />

      {error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[14px] border border-warning-border bg-warning-bg px-4 py-3 text-sm text-warning-text">
          <Icon name="warning" size={18} />
          <span className="flex-1">{error}</span>
          {mode !== "rucne" ? (
            <button type="button" className="btn btn-secondary min-h-10!" onClick={() => setMode("rucne")}>
              Zadat rozměry ručně
            </button>
          ) : null}
        </div>
      ) : null}

      {mode === "adresa" || mode === "mapa" ? (
        <div className="relative flex max-w-[640px] flex-col gap-1.5">
          <label htmlFor={`${uid}-q`} className="field-label">
            {mode === "mapa" ? "Přejít na místo (adresa nebo obec)" : "Adresa nebo obec"}
          </label>
          <input
            id={`${uid}-q`}
            className="input"
            role="combobox"
            aria-expanded={open && shownSugs.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            autoComplete="off"
            placeholder="např. Krátká 12, Chotěboř"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(shownSugs.length - 1, a + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === "Enter" && shownSugs.length) {
                e.preventDefault();
                void pickSuggestion(shownSugs[Math.max(0, active)]);
              } else if (e.key === "Escape") setOpen(false);
            }}
          />
          {open && shownSugs.length > 0 ? (
            <ul id={listId} role="listbox" aria-label="Návrhy adres" className="absolute top-full z-10 m-0 mt-1 w-full list-none overflow-hidden rounded-xl border border-border bg-surface p-1 shadow-lg">
              {shownSugs.map((s, i) => (
                <li
                  key={s.magicKey}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => void pickSuggestion(s)}
                  className={`flex min-h-11 cursor-pointer items-center rounded-lg px-3 text-sm ${i === active ? "bg-primary-tint" : ""}`}
                >
                  {s.text}
                </li>
              ))}
            </ul>
          ) : null}
          {mode === "mapa" ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <button type="button" className="btn btn-secondary min-h-10!" onClick={goToMyLocation} disabled={busy}>
                <Icon name="pin" size={16} />
                Moje poloha
              </button>
              <p className="m-0 flex-1 text-[13px] text-muted">Mapu přibližte, až uvidíte hranice a čísla parcel, a klepnutím vyberte všechny části svého pozemku.</p>
            </div>
          ) : (
            <p className="m-0 text-[13px] text-muted">Adresy z RÚIAN. Po výběru se načte parcela v místě adresy; další parcely přidáte klepnutím do mapy.</p>
          )}
        </div>
      ) : null}

      {mode === "parcela" ? (
        <form
          className="grid max-w-[760px] grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            void searchNumber();
          }}
        >
          <div className="relative flex flex-col">
            <label htmlFor={`${uid}-ku`} className="field-label">
              Katastrální území
            </label>
            <input
              id={`${uid}-ku`}
              className="input"
              autoComplete="off"
              list={`${uid}-kulist`}
              value={kuQ}
              onChange={(e) => {
                setKuQ(e.target.value);
                const m = kuOpts.find((o) => `${o.name} (${o.code})` === e.target.value || o.name === e.target.value);
                setKu(m ?? null);
                if (m) setKuQ(m.name);
              }}
              placeholder="např. Chotěboř"
            />
            <datalist id={`${uid}-kulist`}>
              {kuOpts.map((o) => (
                <option key={o.code} value={`${o.name} (${o.code})`} />
              ))}
            </datalist>
          </div>
          <div className="flex flex-col">
            <label htmlFor={`${uid}-num`} className="field-label">
              Číslo parcely
            </label>
            <input id={`${uid}-num`} className="input" value={num} onChange={(e) => setNum(e.target.value)} placeholder="1234/5" inputMode="text" />
          </div>
          <div className="flex flex-col">
            <label htmlFor={`${uid}-druh`} className="field-label">
              Druh
            </label>
            <select id={`${uid}-druh`} className="input" value={druh} onChange={(e) => setDruh(e.target.value as "p" | "st")}>
              <option value="p">pozemková</option>
              <option value="st">stavební (st.)</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy || !num.trim()}>
            Najít
          </button>
        </form>
      ) : null}

      {mode === "rucne" ? (
        <form
          className="flex max-w-[640px] flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            saveManual();
          }}
        >
          <p className="m-0 text-sm text-muted">Zadejte rozměr pozemku; obrys a objekty pak nakreslíte v plánovači.</p>
          <div className="flex flex-col">
            <label htmlFor={`${uid}-mn`} className="field-label">
              Název zahrady
            </label>
            <input id={`${uid}-mn`} className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col">
              <label htmlFor={`${uid}-mw`} className="field-label">
                Šířka (m)
              </label>
              <input id={`${uid}-mw`} className="input" inputMode="decimal" value={wText} onChange={(e) => setWText(e.target.value)} placeholder="12" required />
            </div>
            <div className="flex flex-col">
              <label htmlFor={`${uid}-ml`} className="field-label">
                Délka (m)
              </label>
              <input id={`${uid}-ml`} className="input" inputMode="decimal" value={lText} onChange={(e) => setLText(e.target.value)} placeholder="8" required />
            </div>
          </div>
          <button type="submit" className="btn btn-primary self-start" disabled={saving}>
            {saving ? "Ukládám…" : "Vytvořit zahradu"}
          </button>
        </form>
      ) : null}

      {mode !== "rucne" ? (
        <div className="flex flex-wrap items-start gap-5">
          <section aria-label="Mapa pozemku" className="flex min-w-0 flex-[999_1_480px] flex-col gap-2">
            <OrthoMap shapes={shapes} fit={fit} onPick={(p) => void onMapPick(p)} busy={busy} />
            <p role="status" aria-live="polite" className="m-0 text-sm text-muted">
              {busy ? "Načítám data z katastru…" : parcels.length ? `Vybráno parcel: ${parcels.length}. Klepnutím do mapy přidáte sousední parcelu, klepnutím na vybranou ji odeberete.` : mode === "mapa" ? "Přibližte mapu na svůj pozemek a klepnutím vyberte jednu nebo více parcel." : place ? "Klepněte do mapy na svůj pozemek." : "Nejdřív vyhledejte adresu nebo parcelu."}
            </p>
          </section>

          <aside aria-labelledby={`${uid}-sum`} className="card flex min-w-0 flex-[1_1_300px] flex-col gap-4">
            <h2 id={`${uid}-sum`} className="card-title">
              Potvrdit hranice
            </h2>
            {parcels.length === 0 ? (
              <p className="m-0 text-sm text-muted">Zatím není vybraná žádná parcela. Klepněte do mapy na část svého pozemku.</p>
            ) : (
              <>
              <p className="m-0 text-sm">
                <strong>{parcelCount(parcels.length)}</strong>
                {parcels.some((p) => p.areaM2) ? ` · celkem ${fmt(parcels.reduce((a, p) => a + (p.areaM2 ?? 0), 0), 0)} m²` : ""}
              </p>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {parcels.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 rounded-xl bg-surface-alt px-3 py-2">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <strong className="text-sm">
                        {p.kuName} · parc. č. {p.number}
                      </strong>
                      <span className="text-[13px] text-muted">
                        {p.areaM2 ? `${fmt(p.areaM2, 0)} m²` : "výměra neuvedena"} · mapa {p.accuracy}
                      </span>
                    </span>
                    <button type="button" aria-label={`Odebrat parcelu ${p.number}`} className="flex size-11 cursor-pointer items-center justify-center rounded-[10px] border-0 bg-transparent text-muted hover:text-danger" onClick={() => setParcels((prev) => prev.filter((x) => x.id !== p.id))}>
                      <Icon name="x" size={18} />
                    </button>
                  </li>
                ))}
              </ul>
              </>
            )}
            {approx ? (
              <div role="alert" className="rounded-xl border border-warning-border bg-warning-bg p-3 text-sm text-warning-text">
                Hranice jsou orientační. Část parcel nemá digitální katastrální mapu (DKM), obrys může být posunutý o několik metrů.
              </div>
            ) : null}

            {shownBuildings.length ? (
              <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
                <legend className="mb-1 text-sm font-bold">Navržené stavby z RÚIAN</legend>
                {shownBuildings.map((b, i) => (
                  <label key={b.id} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
                    <input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={b.keep} onChange={(e) => setBuildings((prev) => prev.map((x) => (x.id === b.id ? { ...x, keep: e.target.checked } : x)))} />
                    Ponechat stavbu {i + 1}
                  </label>
                ))}
                <p className="m-0 text-[12px] text-muted">Stavby se v plánovači zobrazí jako dům nebo kůlna; polohu a rozměr pak upravíte.</p>
              </fieldset>
            ) : null}

            {frame ? (
              <>
                <p className="m-0 text-sm">
                  Pozemek přibližně <strong>{fmt(autoW!)} × {fmt(autoL!)} m</strong>, natočení k severu {fmt(frame.northRotation, 0)}°.
                </p>
                {tooBig ? <p className="field-error">Pozemek je větší než 999 m, zmenšete výběr parcel.</p> : null}
                <div className="flex flex-col">
                  <label htmlFor={`${uid}-n`} className="field-label">
                    Název zahrady
                  </label>
                  <input id={`${uid}-n`} className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col">
                    <label htmlFor={`${uid}-w`} className="field-label">
                      Šířka (m)
                    </label>
                    <input id={`${uid}-w`} className="input" inputMode="decimal" value={wText} onChange={(e) => setWText(e.target.value)} placeholder={fmt(autoW!)} />
                  </div>
                  <div className="flex flex-col">
                    <label htmlFor={`${uid}-l`} className="field-label">
                      Délka (m)
                    </label>
                    <input id={`${uid}-l`} className="input" inputMode="decimal" value={lText} onChange={(e) => setLText(e.target.value)} placeholder={fmt(autoL!)} />
                  </div>
                </div>
                <button type="button" className="btn btn-primary" disabled={saving || tooBig || !name.trim()} onClick={saveCadastre}>
                  {saving ? "Ukládám…" : "Pokračovat v plánovači"}
                </button>
              </>
            ) : null}
            <p className="m-0 text-[12px] text-muted">Data: © ČÚZK, CC BY 4.0 (RÚIAN, katastrální mapa, ortofoto ČR). Údaje o vlastnících se nenačítají.</p>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
