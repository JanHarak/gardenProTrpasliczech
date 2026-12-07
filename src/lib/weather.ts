import "server-only";

import { todayISO } from "./dates";

/**
 * Weather from ČHMÚ model ALADIN through the Open-Meteo API
 * (models=chmi_aladin_seamless: ALADIN 1 km/2 km for days 1–3, then ECMWF IFS).
 * Free for non-commercial use, no key. Commercial use needs an Open-Meteo
 * API key (set OPEN_METEO_API_KEY; the customer host is used automatically).
 * Responses are cached per location for 30 minutes by the Next.js fetch cache.
 */

export type WeatherKind = "clear" | "partly" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm";

export type CurrentWeather = {
  time: string;
  temp: number;
  feelsLike: number;
  humidity: number;
  precipitation: number;
  windKmh: number;
  gustKmh: number;
  code: number;
  kind: WeatherKind;
  label: string;
};

export type DailyWeather = {
  date: string;
  code: number;
  kind: WeatherKind;
  label: string;
  max: number;
  min: number;
  precipitation: number;
  windMaxKmh: number;
  gustMaxKmh: number;
  sunrise: string;
  sunset: string;
  et0: number;
};

export type HourlyWeather = {
  time: string; // "2026-12-07T14:00" local
  temp: number;
  precipitation: number;
  code: number;
  windKmh: number;
  et0: number;
  soilTemp: number | null;
  isNight: boolean;
};

export type Forecast = {
  lat: number;
  lon: number;
  fetchedAt: string;
  current: CurrentWeather;
  /** past 3 days + today + 6 days ahead; use `upcoming` for the 7-day view */
  daily: DailyWeather[];
  /** today and the next 6 days */
  upcoming: DailyWeather[];
  /** past 3 days (for the watering balance) */
  past: DailyWeather[];
  /** next 48 hours from now */
  hourly: HourlyWeather[];
};

const LABELS: Record<number, [WeatherKind, string]> = {
  0: ["clear", "Jasno"],
  1: ["partly", "Skoro jasno"],
  2: ["partly", "Polojasno"],
  3: ["cloudy", "Zataženo"],
  45: ["fog", "Mlha"],
  48: ["fog", "Mlha s námrazou"],
  51: ["drizzle", "Slabé mrholení"],
  53: ["drizzle", "Mrholení"],
  55: ["drizzle", "Silné mrholení"],
  56: ["drizzle", "Mrznoucí mrholení"],
  57: ["drizzle", "Mrznoucí mrholení"],
  61: ["rain", "Slabý déšť"],
  63: ["rain", "Déšť"],
  65: ["rain", "Silný déšť"],
  66: ["rain", "Mrznoucí déšť"],
  67: ["rain", "Mrznoucí déšť"],
  71: ["snow", "Slabé sněžení"],
  73: ["snow", "Sněžení"],
  75: ["snow", "Silné sněžení"],
  77: ["snow", "Sněhová zrna"],
  80: ["rain", "Přeháňky"],
  81: ["rain", "Přeháňky"],
  82: ["rain", "Silné přeháňky"],
  85: ["snow", "Sněhové přeháňky"],
  86: ["snow", "Sněhové přeháňky"],
  95: ["storm", "Bouřka"],
  96: ["storm", "Bouřka s krupobitím"],
  99: ["storm", "Bouřka s krupobitím"],
};

export function describeCode(code: number): { kind: WeatherKind; label: string } {
  const [kind, label] = LABELS[code] ?? ["cloudy", "Oblačno"];
  return { kind, label };
}

/** Icon name (src/components/icons.tsx) for a weather kind */
export function weatherIcon(kind: WeatherKind) {
  return ({ clear: "sun", partly: "partly", cloudy: "cloud", fog: "fog", drizzle: "rain", rain: "rain", snow: "snow", storm: "storm" } as const)[kind];
}

type OpenMeteoResponse = {
  current: Record<string, number | string>;
  hourly: Record<string, (number | string | null)[]>;
  daily: Record<string, (number | string)[]>;
};

export async function getForecast(lat: number, lon: number): Promise<Forecast> {
  const key = process.env.OPEN_METEO_API_KEY;
  const host = key ? "https://customer-api.open-meteo.com" : "https://api.open-meteo.com";
  const params = new URLSearchParams({
    latitude: lat.toFixed(3),
    longitude: lon.toFixed(3),
    models: "chmi_aladin_seamless",
    timezone: "Europe/Prague",
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_gusts_10m",
    hourly: "temperature_2m,precipitation,weather_code,wind_speed_10m,et0_fao_evapotranspiration,soil_temperature_6cm,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,sunrise,sunset,wind_speed_10m_max,wind_gusts_10m_max,et0_fao_evapotranspiration",
    past_days: "3",
    forecast_days: "7",
  });
  if (key) params.set("apikey", key);

  const res = await fetch(`${host}/v1/forecast?${params}`, { next: { revalidate: 1800 } });
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const data = (await res.json()) as OpenMeteoResponse;

  const c = data.current;
  const currentCode = Number(c.weather_code);
  const current: CurrentWeather = {
    time: String(c.time),
    temp: Number(c.temperature_2m),
    feelsLike: Number(c.apparent_temperature),
    humidity: Number(c.relative_humidity_2m),
    precipitation: Number(c.precipitation),
    windKmh: Number(c.wind_speed_10m),
    gustKmh: Number(c.wind_gusts_10m),
    code: currentCode,
    ...describeCode(currentCode),
  };

  const d = data.daily;
  const daily: DailyWeather[] = (d.time as string[]).map((date, i) => {
    const code = Number(d.weather_code[i]);
    return {
      date,
      code,
      ...describeCode(code),
      max: Number(d.temperature_2m_max[i]),
      min: Number(d.temperature_2m_min[i]),
      precipitation: Number(d.precipitation_sum[i] ?? 0),
      windMaxKmh: Number(d.wind_speed_10m_max[i] ?? 0),
      gustMaxKmh: Number(d.wind_gusts_10m_max[i] ?? 0),
      sunrise: String(d.sunrise[i]),
      sunset: String(d.sunset[i]),
      et0: Number(d.et0_fao_evapotranspiration[i] ?? 0),
    };
  });

  const today = todayISO();
  const h = data.hourly;
  const nowHour = current.time.slice(0, 13);
  const hourlyAll: HourlyWeather[] = (h.time as string[]).map((time, i) => ({
    time,
    temp: Number(h.temperature_2m[i]),
    precipitation: Number(h.precipitation[i] ?? 0),
    code: Number(h.weather_code[i]),
    windKmh: Number(h.wind_speed_10m[i] ?? 0),
    et0: Number(h.et0_fao_evapotranspiration[i] ?? 0),
    soilTemp: h.soil_temperature_6cm?.[i] == null ? null : Number(h.soil_temperature_6cm[i]),
    isNight: Number(h.is_day?.[i] ?? 1) === 0,
  }));
  const start = Math.max(0, hourlyAll.findIndex((x) => x.time.slice(0, 13) >= nowHour));

  return {
    lat,
    lon,
    fetchedAt: new Date().toISOString(),
    current,
    daily,
    upcoming: daily.filter((x) => x.date >= today).slice(0, 7),
    past: daily.filter((x) => x.date < today),
    hourly: hourlyAll.slice(start, start + 48),
  };
}

/** Never throws: returns null when the API is unreachable (UI shows a fallback). */
export async function getForecastSafe(lat: number | null | undefined, lon: number | null | undefined): Promise<Forecast | null> {
  if (lat == null || lon == null) return null;
  try {
    return await getForecast(lat, lon);
  } catch (err) {
    console.error("weather", err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Garden alerts derived from the forecast (app warnings, distinct from ČHMÚ
// official warnings which come from CAP, see lib/chmi-warnings.ts)
// ---------------------------------------------------------------------------

export type GardenAlert = {
  kind: "frost" | "drought" | "storm" | "heat";
  date: string;
  title: string;
  advice: string;
  severity: 1 | 2 | 3;
};

const nightLabel = (date: string, today: string) => {
  const n = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  if (n <= 0) return "dnes v noci";
  if (n === 1) return "v noci na zítřek";
  const wd = ["neděli", "pondělí", "úterý", "středu", "čtvrtek", "pátek", "sobotu"][new Date(date + "T12:00:00").getDay()];
  return `v noci na ${wd}`;
};

/** Alerts for the next days. `protectedCrops` = crop names in the user's beds that are frost sensitive. */
export function gardenAlerts(f: Forecast, opts: { protectedCrops?: string[] } = {}): GardenAlert[] {
  const today = todayISO();
  const alerts: GardenAlert[] = [];
  const minus = (n: number) => (n < 0 ? `−${Math.abs(Math.round(n))}` : String(Math.round(n)));

  const frost = f.upcoming.slice(0, 4).filter((d) => d.min <= -1);
  if (frost.length) {
    const worst = frost.reduce((a, b) => (b.min < a.min ? b : a));
    const crops = opts.protectedCrops?.length ? opts.protectedCrops.slice(0, 3).join(", ") : "jahodník a mladé výsadby";
    alerts.push({
      kind: "frost",
      date: worst.date,
      title: `Přízemní mrazy ${nightLabel(worst.date, today)} až ${minus(worst.min)} °C`,
      advice: `Zakryjte ${crops} netkanou textilií, nádoby přeneste ke zdi domu.`,
      severity: worst.min <= -5 ? 3 : worst.min <= -3 ? 2 : 1,
    });
  }

  const storm = f.upcoming.slice(0, 3).find((d) => d.kind === "storm" || d.gustMaxKmh >= 60);
  if (storm) {
    alerts.push({
      kind: "storm",
      date: storm.date,
      title: storm.kind === "storm" ? "Bouřky a silný vítr" : `Nárazy větru až ${Math.round(storm.gustMaxKmh)} km/h`,
      advice: "Přivažte vysoké rostliny k oporám, uklidte lehké předměty a zakryjte skleník.",
      severity: storm.gustMaxKmh >= 75 ? 3 : 2,
    });
  }

  const heat = f.upcoming.slice(0, 3).find((d) => d.max >= 30);
  if (heat) {
    alerts.push({
      kind: "heat",
      date: heat.date,
      title: `Vedro až ${Math.round(heat.max)} °C`,
      advice: "Zalévejte ráno ke kořenům, záhony namulčujte a citlivé rostliny přistiňte.",
      severity: heat.max >= 34 ? 3 : 2,
    });
  }

  const balance = waterBalance(f);
  if (balance.deficitMm >= 12 && balance.nextRainMm < 3) {
    alerts.push({
      kind: "drought",
      date: today,
      title: "Sucho: půda vysychá",
      advice: `Za posledních a příštích dní se odpaří o ${Math.round(balance.deficitMm)} mm víc, než naprší. Zalijte vydatně jednou za 3–4 dny.`,
      severity: balance.deficitMm >= 20 ? 3 : 2,
    });
  }
  return alerts;
}

/** Rain vs. evaporation (ET₀ FAO-56) over the past 3 and next 3 days */
export function waterBalance(f: Forecast) {
  const window = [...f.past, ...f.upcoming.slice(0, 3)];
  const rain = window.reduce((s, d) => s + d.precipitation, 0);
  const et0 = window.reduce((s, d) => s + d.et0, 0);
  const nextRainMm = f.upcoming.slice(0, 3).reduce((s, d) => s + d.precipitation, 0);
  const pastRainMm = f.past.reduce((s, d) => s + d.precipitation, 0);
  return { rainMm: rain, et0Mm: et0, deficitMm: Math.max(0, et0 - rain), nextRainMm, pastRainMm };
}

/** Hours in the next 48 h suitable for spraying: daylight, no rain ±2 h, wind < 15 km/h, 8–25 °C */
export function sprayWindows(f: Forecast): { start: string; end: string }[] {
  const ok = f.hourly.map((h, i) => {
    const wet = f.hourly.slice(Math.max(0, i - 2), i + 3).some((x) => x.precipitation > 0.1);
    return !h.isNight && !wet && h.windKmh < 15 && h.temp >= 8 && h.temp <= 25;
  });
  const out: { start: string; end: string }[] = [];
  let s = -1;
  ok.forEach((v, i) => {
    if (v && s < 0) s = i;
    if ((!v || i === ok.length - 1) && s >= 0) {
      const end = v ? i : i - 1;
      if (end - s >= 1) out.push({ start: f.hourly[s].time, end: f.hourly[end].time });
      s = -1;
    }
  });
  return out;
}

/** Snapshot stored with a journal entry */
export function weatherSnapshot(f: Forecast | null) {
  if (!f) return null;
  return { temp: Math.round(f.current.temp), code: f.current.code, label: f.current.label };
}

