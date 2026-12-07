/**
 * Client-side geocoding for the wizard.
 * - Search: Open-Meteo geocoding (free, no key, CORS), Czech names, CZ only.
 *   Accepts a municipality name or a PSČ.
 * - Reverse ("Použít moji polohu"): OpenStreetMap Nominatim, falls back to
 *   plain coordinates when it is unavailable.
 */

export type Place = {
  municipality: string;
  region: string | null;
  postcode: string | null;
  lat: number;
  lon: number;
  district?: string | null;
};

type OpenMeteoPlace = {
  name: string;
  latitude: number;
  longitude: number;
  feature_code?: string;
  country_code?: string;
  admin1?: string;
  admin2?: string;
  admin3?: string;
  postcodes?: string[];
  population?: number;
};

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const raw = query.trim();
  const isPostcode = /^\d{3}\s?\d{2}$/.test(raw);
  const q = isPostcode ? raw.replace(/\s+/g, "") : raw;
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=cs&format=json&countryCode=CZ`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`geocoding ${res.status}`);
  const data = (await res.json()) as { results?: OpenMeteoPlace[] };
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const r of data.results ?? []) {
    if (r.country_code && r.country_code !== "CZ") continue;
    // Only populated places (PPL*), skip mountains, rivers…
    if (r.feature_code && !r.feature_code.startsWith("PPL")) continue;
    const key = `${r.name}|${r.admin2 ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    places.push({
      municipality: r.name,
      region: r.admin1 ?? null,
      district: r.admin2 && r.admin2 !== r.name ? r.admin2.replace(/^Okres /, "okres ") : null,
      postcode: isPostcode ? q : (r.postcodes?.[0] ?? null),
      lat: r.latitude,
      lon: r.longitude,
    });
    if (places.length >= 6) break;
  }
  return places;
}

export async function reverseGeocode(lat: number, lon: number): Promise<Place> {
  const fallback: Place = { municipality: "Moje poloha", region: null, postcode: null, lat, lon };
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}&zoom=12&addressdetails=1&accept-language=cs`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) return fallback;
    const data = (await res.json()) as { address?: Record<string, string> };
    const a = data.address ?? {};
    const name = a.city ?? a.town ?? a.village ?? a.municipality ?? a.hamlet ?? a.suburb;
    if (!name) return fallback;
    return {
      municipality: name,
      region: a.state ?? null,
      district: a.county ?? null,
      postcode: a.postcode ? a.postcode.replace(/\s+/g, "") : null,
      lat,
      lon,
    };
  } catch {
    return fallback;
  }
}
