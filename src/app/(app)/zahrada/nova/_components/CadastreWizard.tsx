"use client";

import { useId, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { Segmented } from "@/components/ui-client";
import { createGarden, type NewGardenInput } from "../actions";
import { buildCadastreSelection, type PickerValue } from "../_lib/geo";
import { CadastrePicker, fmt } from "./CadastrePicker";

const parseNum = (s: string) => {
  const n = Number(s.replace(",", ".").trim());
  return Number.isFinite(n) ? n : NaN;
};

export function CadastreWizard({ defaultName }: { defaultName: string }) {
  const uid = useId();
  const [mode, setMode] = useState<"mapa" | "adresa" | "parcela" | "rucne">("mapa");
  const [error, setError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();

  const [value, setValue] = useState<PickerValue | null>(null);
  const [name, setName] = useState(defaultName);
  const [wText, setWText] = useState("");
  const [lText, setLText] = useState("");

  const submit = (input: NewGardenInput) =>
    startSave(async () => {
      setError(null);
      const res = await createGarden(input);
      if (res?.error) setError(res.error);
    });

  const saveCadastre = () => {
    if (!value) return;
    const W = wText && Number.isFinite(parseNum(wText)) ? parseNum(wText) : value.autoW;
    const L = lText && Number.isFinite(parseNum(lText)) ? parseNum(lText) : value.autoL;
    if (!(W >= 1 && W <= 999 && L >= 1 && L <= 999)) {
      setError("Rozměr pozemku musí být 1–999 m.");
      return;
    }
    const sel = buildCadastreSelection(value, W, L);
    submit({
      name,
      width: W,
      length: L,
      lat: sel.lat,
      lon: sel.lon,
      municipality: sel.municipality,
      postcode: sel.postcode,
      parcels: sel.parcels,
      outline: sel.outline,
      origin: sel.origin,
      northRotation: sel.northRotation,
      boundaryApproximate: sel.boundaryApproximate,
      buildings: sel.buildings,
    });
  };

  const saveManual = () => {
    const W = parseNum(wText);
    const L = parseNum(lText);
    if (!(W >= 1 && W <= 999 && L >= 1 && L <= 999)) {
      setError("Zadejte šířku a délku pozemku v metrech (1–999).");
      return;
    }
    submit({ name, width: W, length: L, lat: value?.place.lat ?? null, lon: value?.place.lon ?? null, municipality: value?.place.municipality ?? null, postcode: value?.place.postcode ?? null });
  };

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

      {mode !== "rucne" ? (
        <CadastrePicker
          mode={mode}
          onValueChange={setValue}
          onError={setError}
          renderActions={(v) => (
            <>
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
                  <input id={`${uid}-w`} className="input" inputMode="decimal" value={wText} onChange={(e) => setWText(e.target.value)} placeholder={fmt(v.autoW)} />
                </div>
                <div className="flex flex-col">
                  <label htmlFor={`${uid}-l`} className="field-label">
                    Délka (m)
                  </label>
                  <input id={`${uid}-l`} className="input" inputMode="decimal" value={lText} onChange={(e) => setLText(e.target.value)} placeholder={fmt(v.autoL)} />
                </div>
              </div>
              <button type="button" className="btn btn-primary" disabled={saving || v.autoW > 999 || v.autoL > 999 || !name.trim()} onClick={saveCadastre}>
                {saving ? "Ukládám…" : "Pokračovat v plánovači"}
              </button>
            </>
          )}
        />
      ) : (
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
      )}
    </div>
  );
}
