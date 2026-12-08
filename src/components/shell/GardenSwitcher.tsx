"use client";

import { useTransition } from "react";
import { selectGarden } from "@/app/actions/garden";

/** Header garden switcher (Zahrada u domu / Chata). Data on every screen follow the selected garden. */
export function GardenSwitcher({ gardens, selectedId }: { gardens: { id: string; name: string; shared?: boolean }[]; selectedId: string | null }) {
  const [pending, start] = useTransition();
  if (gardens.length < 2) return null;
  return (
    <label className="flex min-h-11 items-center gap-2 rounded-[10px] border border-border-strong bg-surface px-3 text-sm font-semibold">
      <span className="sr-only">Vybraná zahrada</span>
      <select
        value={selectedId ?? ""}
        disabled={pending}
        onChange={(e) => start(() => void selectGarden(e.target.value))}
        className="min-h-10 cursor-pointer bg-transparent pr-1 font-semibold text-ink outline-none"
      >
        {gardens.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
            {g.shared ? " · sdílená" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
