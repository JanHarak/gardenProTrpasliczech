import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { Page } from "@/components/ui";
import { requireOnboarded } from "@/lib/app-context";
import { MONTHS_LOC, todayISO } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getForecastSafe } from "@/lib/weather";
import { SaveTipButton, TipActions } from "../_components/TipButtons";
import { loadTipContext } from "../_lib/tip-context";
import { monthsLabel, readLabel, tipReason, tipSteps, topicInfo } from "../_lib/tips";

const DIFFICULTY = { easy: "Snadné", medium: "Středně náročné", hard: "Náročné" } as const;

export async function generateMetadata(props: PageProps<"/tipy/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const supabase = await createClient();
  const { data } = await supabase.from("tips").select("title, perex").eq("slug", slug).maybeSingle();
  return data ? { title: data.title, description: data.perex } : { title: "Tip nenalezen" };
}

export default async function TipDetailPage(props: PageProps<"/tipy/[slug]">) {
  const ctx = await requireOnboarded();
  const { slug } = await props.params;
  const supabase = await createClient();
  const { data: tip } = await supabase.from("tips").select("*").eq("slug", slug).maybeSingle();
  if (!tip) notFound();

  const [forecast, userTipRes, cropsRes, relatedRes] = await Promise.all([
    getForecastSafe(ctx.garden.lat, ctx.garden.lon),
    supabase.from("user_tips").select("saved, tried").eq("user_id", ctx.userId).eq("tip_id", tip.id).maybeSingle(),
    tip.crop_pks.length ? supabase.from("crops").select("crop_pk, name, slug").in("crop_pk", tip.crop_pks) : Promise.resolve({ data: [] as { crop_pk: number | null; name: string | null; slug: string | null }[] }),
    supabase.from("tips").select("id, slug, title, topic, read_minutes").eq("topic", tip.topic).neq("id", tip.id).limit(3),
  ]);
  const tipCtx = await loadTipContext(ctx, forecast);
  const ti = topicInfo(tip.topic);
  const steps = tipSteps(tip.steps);
  const month = Number(todayISO().slice(5, 7));
  const ut = userTipRes.data;

  return (
    <Page>
      <div className="flex w-full max-w-[960px] flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/tipy" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold no-underline">
          <Icon name="arrowLeft" size={18} />
          Zpět na tipy
        </Link>
        <SaveTipButton tipId={tip.id} title={tip.title} saved={!!ut?.saved} />
      </div>

      <article aria-labelledby="tip-h" className="card flex flex-col gap-4 p-[clamp(18px,3vw,32px)]">
        <span className="flex flex-wrap gap-1.5">
          <span className="badge" style={{ background: ti.bg, color: ti.fg }}>
            {ti.label} · {monthsLabel(tip.months)}
          </span>
          <span className="badge" style={{ background: "var(--color-segment)", color: "var(--color-ink-soft)" }}>
            {readLabel(tip.read_minutes)} · {DIFFICULTY[tip.difficulty]}
          </span>
        </span>
        <h1 id="tip-h" className="page-title">
          {tip.title}
        </h1>
        <p className="m-0 text-[17px] leading-[1.55] text-ink-soft">{tip.perex}</p>
        <p className="m-0 rounded-[10px] bg-primary-tint px-3.5 py-3 text-[15px] text-ink">
          <strong>Proč vám:</strong> {tipReason(tip, tipCtx, MONTHS_LOC[month - 1])}
        </p>
        {tip.body ? <p className="m-0 text-[15px] leading-[1.6]">{tip.body}</p> : null}

        {steps.length ? (
          <section aria-labelledby="steps-h" className="flex flex-col gap-2.5">
            <h2 id="steps-h" className="card-title">
              Postup
            </h2>
            <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
              {steps.map((s, i) => (
                <li key={i} className="flex gap-3 text-[15px] leading-[1.5]">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-tint text-[13px] font-extrabold text-primary-dark">{i + 1}</span>
                  <span className="pt-0.5">{s}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        <dl className="m-0 grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]">
          <div className="rounded-[10px] bg-surface-alt px-3 py-2.5">
            <dt className="text-xs text-muted">Kdy</dt>
            <dd className="m-0 mt-0.5 text-[15px] font-bold">{monthsLabel(tip.months)}</dd>
          </div>
          <div className="rounded-[10px] bg-surface-alt px-3 py-2.5">
            <dt className="text-xs text-muted">Téma</dt>
            <dd className="m-0 mt-0.5 text-[15px] font-bold">{ti.label}</dd>
          </div>
          {tip.source ? (
            <div className="rounded-[10px] bg-surface-alt px-3 py-2.5">
              <dt className="text-xs text-muted">Zdroj</dt>
              <dd className="m-0 mt-0.5 text-[15px] font-bold">{tip.source}</dd>
            </div>
          ) : null}
        </dl>

        {cropsRes.data?.length ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-bold">Související plodiny:</span>
            {cropsRes.data.map((c) => (
              <Link key={c.crop_pk} href={c.slug ? `/plodiny/${c.slug}` : "/plodiny"} className="chip min-h-11">
                {c.name}
              </Link>
            ))}
          </div>
        ) : null}

        <div className="pb-safe sticky bottom-[72px] -mx-1 rounded-xl bg-surface px-1 pt-2 min-[600px]:static">
          <TipActions tipId={tip.id} tried={!!ut?.tried} />
        </div>
      </article>

      {relatedRes.data?.length ? (
        <section aria-labelledby="rel-h" className="flex flex-col gap-2.5">
          <h2 id="rel-h" className="card-title">
            Další tipy z tématu {ti.label}
          </h2>
          <ul className="m-0 grid list-none gap-3 p-0 [grid-template-columns:repeat(auto-fill,minmax(230px,1fr))]">
            {relatedRes.data.map((r) => (
              <li key={r.id}>
                <Link href={`/tipy/${r.slug}`} className="card flex h-full flex-col gap-1.5 text-ink no-underline hover:text-ink">
                  <strong className="text-[15px] leading-[1.3]">{r.title}</strong>
                  <span className="caption">{readLabel(r.read_minutes)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      </div>
    </Page>
  );
}
