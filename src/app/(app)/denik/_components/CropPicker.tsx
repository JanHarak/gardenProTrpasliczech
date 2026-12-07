"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { searchCrops, type CropOption } from "../actions";
import type { CropRef } from "./model";

/**
 * Crop picker: search field over the crops view with a list of results.
 * Simple, robust pattern (text field + list of buttons) instead of an ARIA combobox.
 */
export function CropPicker({ value, onChange }: { value: CropRef | null; onChange: (v: CropRef | null) => void }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CropOption[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    if (!open) return;
    const n = ++seq.current;
    const t = setTimeout(
      async () => {
        setLoading(true);
        try {
          const r = await searchCrops(query);
          if (n === seq.current) {
            setResults(r);
            setFailed(false);
          }
        } catch {
          if (n === seq.current) setFailed(true);
        } finally {
          if (n === seq.current) setLoading(false);
        }
      },
      query ? 250 : 0,
    );
    return () => clearTimeout(t);
  }, [query, open]);

  if (value) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-ink-soft" id={`${id}-l`}>
          Plodina
        </span>
        <div className="flex min-h-11 items-center justify-between gap-2 rounded-[10px] border border-border-strong bg-surface pr-1 pl-3.5" aria-labelledby={`${id}-l`} role="group">
          <span className="flex items-center gap-2 text-[15px] font-semibold">
            <Icon name="sprout" size={18} className="text-primary" />
            {value.name}
          </span>
          <button type="button" onClick={() => onChange(null)} className="flex size-11 cursor-pointer items-center justify-center rounded-[10px] border-0 bg-transparent text-muted hover:bg-surface-alt" aria-label={`Odebrat plodinu ${value.name}`}>
            <Icon name="x" size={18} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${id}-q`} className="text-[13px] font-semibold text-ink-soft">
        Plodina <span className="font-normal text-muted">(nepovinné)</span>
      </label>
      <input
        id={`${id}-q`}
        type="search"
        className="input min-h-11"
        placeholder="Hledat plodinu, např. rajče"
        value={query}
        autoComplete="off"
        aria-controls={`${id}-list`}
        aria-describedby={`${id}-status`}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      />
      <span id={`${id}-status`} className="sr-only" aria-live="polite">
        {open && !loading ? (failed ? "Hledání se nepodařilo." : `${results.length} výsledků`) : ""}
      </span>
      {open ? (
        <ul id={`${id}-list`} className="m-0 flex max-h-56 list-none flex-col overflow-y-auto rounded-[10px] border border-border bg-surface p-1">
          {failed ? (
            <li className="px-3 py-2 text-sm text-muted">Plodiny se nepodařilo načíst. Jste online?</li>
          ) : results.length === 0 && !loading ? (
            <li className="px-3 py-2 text-sm text-muted">Nic nenalezeno.</li>
          ) : (
            results.map((c) => (
              <li key={c.cropPk}>
                <button
                  type="button"
                  className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent px-3 text-left text-[15px] text-ink hover:bg-surface-alt"
                  onClick={() => {
                    onChange({ cropPk: c.cropPk, name: c.name });
                    setOpen(false);
                    setQuery("");
                  }}
                >
                  <Icon name="sprout" size={16} className="text-primary" />
                  {c.name}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
