"use client";

import { ITEM_KINDS } from "@/lib/labels";
import { formatDims, formatM } from "../_lib/geometry";
import { hasWarning, type ItemWarnings } from "../_lib/rules";
import type { CropInfo, PlanItem, PlanPlanting } from "../_lib/types";

/** Accessible alternative to the map: every object as a table row. */
export function ObjectList({
  items,
  seasonPlantings,
  crops,
  warnings,
  selectedId,
  onSelect,
}: {
  items: PlanItem[];
  seasonPlantings: PlanPlanting[];
  crops: Map<number, CropInfo>;
  warnings: Map<string, ItemWarnings>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <details className="rounded-2xl border border-border bg-surface p-4">
      <summary className="flex min-h-11 cursor-pointer items-center text-[15px] font-bold">Seznam objektů ({items.length})</summary>
      {items.length === 0 ? (
        <p className="m-0 mt-2 text-sm text-muted">Na plánu zatím nic není. Přidejte objekt z knihovny.</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Objekty na plánu zahrady</caption>
            <thead>
              <tr className="border-b border-border text-[13px] text-muted">
                <th scope="col" className="py-2 pr-3 font-semibold">Název</th>
                <th scope="col" className="py-2 pr-3 font-semibold">Typ</th>
                <th scope="col" className="py-2 pr-3 font-semibold">Rozměr</th>
                <th scope="col" className="py-2 pr-3 font-semibold">Poloha (zleva, shora)</th>
                <th scope="col" className="py-2 pr-3 font-semibold">Plodiny</th>
                <th scope="col" className="py-2 font-semibold">Stav</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => {
                const d = ITEM_KINDS[it.kind];
                const w = warnings.get(it.id);
                const names = seasonPlantings
                  .filter((p) => p.garden_item_id === it.id)
                  .map((p) => crops.get(p.crop_pk)?.name)
                  .filter(Boolean)
                  .join(", ");
                return (
                  <tr key={it.id} className="border-b border-border last:border-0">
                    <th scope="row" className="py-1.5 pr-3 font-semibold">
                      <button
                        type="button"
                        aria-pressed={selectedId === it.id}
                        onClick={() => onSelect(it.id)}
                        className="min-h-11 cursor-pointer rounded-lg border-0 bg-transparent px-1 text-left font-semibold text-primary underline-offset-2 hover:underline"
                      >
                        {it.name}
                      </button>
                    </th>
                    <td className="py-1.5 pr-3">{d.label}</td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">{formatDims(it.width, it.length, d.round)}</td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">
                      {formatM(it.x)} m, {formatM(it.y)} m
                    </td>
                    <td className="py-1.5 pr-3">{it.plantable ? names || "volno" : "–"}</td>
                    <td className="py-1.5">
                      {hasWarning(w) ? <span className="font-semibold text-warning-text">Upozornění</span> : it.needs_check ? <span className="font-semibold text-frost">Ověřte</span> : "V pořádku"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
}
