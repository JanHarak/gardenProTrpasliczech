import Link from "next/link";
import { Icon } from "@/components/icons";
import { MonthBars } from "@/components/ui";
import { CATEGORY_TINT, categoryLabel, cropIcon, difficultyLabel, monthRangeText, shortText } from "../_lib/crop-format";
import type { CatalogCrop } from "../_lib/queries";
import { CropFlagButton } from "./CropFlagButton";

/**
 * Catalog card. ≥600 px: tile on top, details below (design A-plodiny);
 * <600 px: compact row with a 52 px tile (design A-plodiny-mobil).
 */
export function CropCard({ crop, month, favorite, where }: { crop: CatalogCrop; month: number; favorite: boolean; where: string[] | undefined }) {
  const tint = CATEGORY_TINT[crop.category];
  const sowNow = crop.sow.includes(month);
  const harvestNow = crop.harvest.includes(month);
  const badge = sowNow ? { text: "Sázet teď", fg: "var(--type-sow-fg)", bg: "var(--type-sow-bg)" } : harvestNow ? { text: "Sklízet teď", fg: "var(--type-harvest-fg)", bg: "var(--type-harvest-bg)" } : null;
  const diff = difficultyLabel(crop.difficulty);
  const site = shortText(crop.site, 22);
  const hasDates = crop.sow.length + crop.harvest.length > 0;

  return (
    <article className="relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface">
      <Link
        href={`/plodiny/${crop.slug}`}
        className="flex flex-1 flex-row items-center gap-3 p-2.5 pr-14 text-ink no-underline hover:text-ink min-[600px]:flex-col min-[600px]:items-stretch min-[600px]:gap-0 min-[600px]:p-0"
      >
        <span
          className="relative flex size-[52px] shrink-0 items-center justify-center rounded-xl min-[600px]:h-24 min-[600px]:w-full min-[600px]:rounded-none"
          style={{ background: tint.bg, color: tint.fg }}
        >
          <Icon name={cropIcon(crop.icon, crop.category)} size={46} strokeWidth={1.4} className="hidden min-[600px]:block" />
          <Icon name={cropIcon(crop.icon, crop.category)} size={28} strokeWidth={1.6} className="min-[600px]:hidden" />
          {badge ? (
            <span className="absolute top-3 left-3 hidden rounded-full bg-surface px-2.5 py-1 text-xs font-bold min-[600px]:inline" style={{ color: badge.fg }}>
              {badge.text}
            </span>
          ) : null}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 min-[600px]:gap-2.5 min-[600px]:px-4 min-[600px]:pt-3.5 min-[600px]:pb-4">
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex items-center justify-between gap-1.5">
              <strong className="truncate text-[15px] min-[600px]:text-[17px]">{crop.name}</strong>
              {badge ? (
                <span className="badge shrink-0 min-[600px]:hidden" style={{ background: badge.bg, color: badge.fg }}>
                  {badge.text}
                </span>
              ) : null}
            </span>
            {crop.latin_name ? <span className="hidden truncate text-[13px] text-muted italic min-[600px]:block">{crop.latin_name}</span> : null}
          </span>
          <span className="text-xs text-muted min-[600px]:hidden">{[categoryLabel(crop.category), diff].filter(Boolean).join(" · ")}</span>
          <span className="hidden flex-wrap gap-1.5 text-xs font-semibold min-[600px]:flex">
            <span className="rounded-full bg-segment px-2.5 py-0.5 text-ink-soft">{categoryLabel(crop.category)}</span>
            {diff ? <span className="rounded-full bg-segment px-2.5 py-0.5 text-ink-soft">{diff}</span> : null}
            {site ? <span className="max-w-full truncate rounded-full bg-segment px-2.5 py-0.5 text-ink-soft">{site}</span> : null}
          </span>
          {hasDates ? (
            <div aria-hidden="true">
              <MonthBars sow={crop.sow} harvest={crop.harvest} current={month} compact />
            </div>
          ) : (
            <span className="text-xs text-muted">Termíny doplníme</span>
          )}
          <span className="sr-only">
            {hasDates ? `Výsev: ${monthRangeText(crop.sow) ?? "–"}. Sklizeň: ${monthRangeText(crop.harvest) ?? "–"}.` : ""}
          </span>
          {where?.length ? <span className="text-[13px] font-semibold text-primary-dark">Roste u vás: {where.join(", ")}</span> : null}
        </div>
      </Link>
      <CropFlagButton
        cropPk={crop.crop_pk}
        cropName={crop.name}
        field="favorite"
        initial={favorite}
        variant="heart"
        className="absolute top-1/2 right-2 -translate-y-1/2 min-[600px]:top-2.5 min-[600px]:right-2.5 min-[600px]:translate-y-0"
      />
    </article>
  );
}
