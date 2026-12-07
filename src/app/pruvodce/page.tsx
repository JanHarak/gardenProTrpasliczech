import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAppContext, vocative } from "@/lib/app-context";
import { formatShort, greeting, todayISO, WEEKDAYS_SHORT, parseISO } from "@/lib/dates";
import { nameDayLine } from "@/lib/namedays";
import { createClient } from "@/lib/supabase/server";
import { Wizard, type WizardCrop } from "./Wizard";

export const metadata: Metadata = { title: "Nastavení zahrady", robots: { index: false } };

export default async function WizardPage() {
  const ctx = await getAppContext();
  if (ctx.profile.onboarding_completed && ctx.garden) redirect("/prehled");

  const supabase = await createClient();
  const cols = "crop_pk, name, category, is_common, sow_months, harvest_months";
  let { data: crops } = await supabase.from("crops").select(cols).eq("is_common", true).order("name").limit(150);
  if (!crops?.length) ({ data: crops } = await supabase.from("crops").select(cols).order("name").limit(80));
  const { data: mine } = await supabase.from("user_crops").select("crop_pk").eq("user_id", ctx.userId).eq("growing", true);

  const list: WizardCrop[] = (crops ?? [])
    .filter((c) => c.crop_pk != null && c.name)
    .map((c) => ({
      pk: c.crop_pk as number,
      name: c.name as string,
      category: c.category ?? "vegetable",
      sow: c.sow_months ?? [],
      harvest: c.harvest_months ?? [],
    }));

  const today = todayISO();
  const d = parseISO(today);
  const nd = nameDayLine(today);
  const dateLine = `${WEEKDAYS_SHORT[d.getDay()]} ${formatShort(today).replace(/ \d{4}$/, "")}${nd ? ` · ${nd.charAt(0).toLocaleLowerCase("cs-CZ")}${nd.slice(1)}` : ""}`;
  const g = ctx.garden;
  const p = ctx.profile;

  return (
    <Wizard
      firstName={p.first_name}
      greetingName={p.first_name ? vocative(p.first_name) : p.nickname ?? ""}
      initialNickname={p.nickname ?? p.first_name ?? ""}
      dateLine={dateLine}
      greeting={greeting()}
      month={d.getMonth() + 1}
      crops={list}
      initial={{
        location:
          g?.municipality && g.lat != null && g.lon != null
            ? { municipality: g.municipality, region: g.region, postcode: g.postcode, lat: g.lat, lon: g.lon }
            : null,
        gardenType: g?.garden_type ?? null,
        size: g?.size_category ?? null,
        cropPks: (mine ?? []).map((m) => m.crop_pk),
        experience: p.experience,
        notify: {
          frost: ctx.prefs.notify_frost,
          drought: ctx.prefs.notify_drought,
          tasks: ctx.prefs.notify_tasks,
          nameday: ctx.prefs.notify_nameday,
        },
        digestTime: ctx.prefs.digest_time.slice(0, 5),
      }}
    />
  );
}
