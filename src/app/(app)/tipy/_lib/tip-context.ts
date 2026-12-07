import "server-only";

import type { AppContext } from "@/lib/app-context";
import { todayISO } from "@/lib/dates";
import { gardenCrops } from "@/lib/tasks";
import { gardenAlerts, type Forecast } from "@/lib/weather";
import type { TipContext, WeatherTrigger } from "./tips";

/** Month, active weather triggers and the user's crops for tip ranking. */
export async function loadTipContext(ctx: AppContext, forecast: Forecast | null, crops?: Awaited<ReturnType<typeof gardenCrops>>): Promise<TipContext> {
  const list = crops ?? (await gardenCrops(ctx));
  const sensitive = list.filter((c) => c.frost_sensitive).map((c) => c.name);
  const triggers = new Set<WeatherTrigger>(forecast ? gardenAlerts(forecast, { protectedCrops: sensitive }).map((a) => a.kind) : []);
  return {
    month: Number(todayISO().slice(5, 7)),
    triggers,
    cropNames: new Map(list.map((c) => [c.crop_pk, c.name])),
  };
}
