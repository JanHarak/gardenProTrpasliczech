import { BrandName } from "@/components/BrandName";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { LogoMark } from "@/components/icons";
import { footprint } from "@/app/(app)/planovac/_lib/geometry";
import { GARDEN_SIZE_LABELS, GARDEN_TYPE_LABELS, ITEM_KINDS } from "@/lib/labels";
import { SEASON_LABELS, todayISO } from "@/lib/dates";
import { createAdminClient } from "@/lib/supabase/server";

/**
 * Public read-only garden plan shared by link (gardens.share_token).
 * Shows only the plan: no journal, no location, no e-mail; the owner's
 * nickname only if they set one ("Přezdívka – zobrazí se při sdílení").
 */
const load = cache(async (token: string) => {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  const admin = createAdminClient();
  const { data: garden } = await admin
    .from("gardens")
    .select("id, user_id, name, garden_type, size_category, width_m, length_m")
    .eq("share_token", token)
    .maybeSingle();
  if (!garden) return null;
  const year = Number(todayISO().slice(0, 4));
  const [{ data: items }, { data: owner }] = await Promise.all([
    admin.from("garden_items").select("id, kind, name, x, y, width, length, rotation, plantable").eq("garden_id", garden.id).order("created_at"),
    admin.from("profiles").select("nickname").eq("id", garden.user_id).maybeSingle(),
  ]);
  const itemIds = (items ?? []).map((i) => i.id);
  const { data: plantings } = itemIds.length
    ? await admin.from("plantings").select("garden_item_id, crop_pk, season, plant_count").in("garden_item_id", itemIds).eq("year", year)
    : { data: [] as { garden_item_id: string; crop_pk: number; season: keyof typeof SEASON_LABELS; plant_count: number | null }[] };
  const pks = [...new Set((plantings ?? []).map((p) => p.crop_pk))];
  const { data: crops } = pks.length ? await admin.from("crops").select("crop_pk, name").in("crop_pk", pks) : { data: [] as { crop_pk: number | null; name: string | null }[] };
  const cropName = new Map((crops ?? []).map((c) => [c.crop_pk, c.name ?? ""]));
  const byItem = new Map<string, { name: string; season: string; count: number | null }[]>();
  for (const p of plantings ?? []) {
    byItem.set(p.garden_item_id, [...(byItem.get(p.garden_item_id) ?? []), { name: cropName.get(p.crop_pk) ?? "", season: SEASON_LABELS[p.season] ?? "", count: p.plant_count }]);
  }
  return { garden, items: items ?? [], byItem, nickname: owner?.nickname ?? null, year };
});

export async function generateMetadata({ params }: PageProps<"/sdileni/[token]">): Promise<Metadata> {
  const data = await load((await params).token);
  return {
    title: data ? `Zahrada ${data.garden.name}` : "Sdílená zahrada",
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

export default async function SharedGardenPage({ params }: PageProps<"/sdileni/[token]">) {
  const data = await load((await params).token);
  if (!data) notFound();
  const { garden, items, byItem, nickname, year } = data;
  const W = Number(garden.width_m) || 12;
  const L = Number(garden.length_m) || 8;
  const crops = new Set([...byItem.values()].flat().map((c) => c.name).filter(Boolean));

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-3 px-[clamp(16px,3vw,40px)] py-3">
          <Link href="/" className="flex items-center gap-2.5 no-underline">
            <LogoMark />
            <BrandName className="text-[19px]" />
          </Link>
          <Link href="/prihlaseni" className="btn btn-secondary text-sm">
            Založit vlastní zahradu
          </Link>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1100px] flex-col gap-6 px-[clamp(16px,3vw,40px)] py-8">
        <div className="flex flex-col gap-1.5">
          <p className="eyebrow">Sdílený plán zahrady{nickname ? ` · ${nickname}` : ""}</p>
          <h1 className="page-title">{garden.name}</h1>
          <p className="m-0 text-[15px] text-muted">
            {[
              garden.garden_type ? GARDEN_TYPE_LABELS[garden.garden_type] : null,
              `${W.toLocaleString("cs-CZ")} × ${L.toLocaleString("cs-CZ")} m`,
              garden.size_category ? GARDEN_SIZE_LABELS[garden.size_category] : null,
              `${items.length} ${items.length === 1 ? "prvek" : items.length >= 2 && items.length <= 4 ? "prvky" : "prvků"}`,
              crops.size ? `${crops.size} ${crops.size === 1 ? "plodina" : crops.size <= 4 ? "plodiny" : "plodin"} v roce ${year}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>

        <section aria-labelledby="plan-h" className="card flex flex-col gap-3">
          <h2 id="plan-h" className="card-title">
            Plán
          </h2>
          <div className="overflow-x-auto">
            <svg
              viewBox={`-0.5 -0.5 ${W + 1} ${L + 1}`}
              role="img"
              aria-label={`Plán zahrady ${garden.name}, ${items.length} prvků`}
              className="h-auto w-full min-w-[480px]"
              style={{ maxHeight: "70vh" }}
            >
              <rect x={0} y={0} width={W} height={L} rx={0.2} fill="#EAF3E6" stroke="#9BBF9E" strokeWidth={0.05} />
              {items.map((it) => {
                const k = ITEM_KINDS[it.kind];
                const x = Number(it.x);
                const y = Number(it.y);
                const w = Number(it.width);
                const l = Number(it.length);
                // x, y = top-left of the rotated footprint
                const fp = footprint({ width: w, length: l, rotation: Number(it.rotation) || 0 });
                const cx = x + fp.w / 2;
                const cy = y + fp.h / 2;
                const fs = Math.max(0.22, Math.min(0.45, Math.min(w, l) / 3));
                return (
                  <g key={it.id} transform={it.rotation ? `rotate(${it.rotation} ${cx} ${cy})` : undefined}>
                    {k?.round ? (
                      <ellipse cx={cx} cy={cy} rx={w / 2} ry={l / 2} fill={k.fill} stroke="rgb(0 0 0 / 0.15)" strokeWidth={0.03} />
                    ) : (
                      <rect x={cx - w / 2} y={cy - l / 2} width={w} height={l} rx={0.08} fill={k?.fill ?? "#ccc"} stroke="rgb(0 0 0 / 0.15)" strokeWidth={0.03} />
                    )}
                    {Math.min(w, l) >= 0.7 ? (
                      <text x={cx} y={cy} fontSize={fs} textAnchor="middle" dominantBaseline="middle" fill={k?.text ?? "#000"} fontWeight={700} transform={it.rotation ? `rotate(${-it.rotation} ${cx} ${cy})` : undefined}>
                        {it.name.length > 18 ? it.name.slice(0, 17) + "…" : it.name}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        <section aria-labelledby="items-h" className="card flex flex-col gap-2">
          <h2 id="items-h" className="card-title">
            Záhony a prvky
          </h2>
          {items.length ? (
            <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-3 p-0">
              {items.map((it) => {
                const plants = byItem.get(it.id) ?? [];
                return (
                  <li key={it.id} className="flex flex-col gap-1 rounded-xl border border-border p-3">
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true" className="size-3 shrink-0 rounded-sm" style={{ background: ITEM_KINDS[it.kind]?.fill }} />
                      <strong className="text-[15px]">{it.name}</strong>
                    </span>
                    <span className="text-[13px] text-muted">
                      {ITEM_KINDS[it.kind]?.label} · {Number(it.width).toLocaleString("cs-CZ")} × {Number(it.length).toLocaleString("cs-CZ")} m
                    </span>
                    {plants.length ? (
                      <span className="text-sm">
                        {plants.map((p) => `${p.name}${p.count ? ` (${p.count} ks)` : ""}${p.season ? `, ${p.season.toLowerCase()}` : ""}`).join(" · ")}
                      </span>
                    ) : it.plantable ? (
                      <span className="text-[13px] text-muted">Letos zatím bez výsadby</span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="m-0 text-sm text-muted">Plán je zatím prázdný.</p>
          )}
        </section>

        <p className="m-0 text-[13px] text-muted">Plán je jen pro čtení. Majitel může sdílení kdykoli zrušit.</p>
      </main>
    </div>
  );
}
