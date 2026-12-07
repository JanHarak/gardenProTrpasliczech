/**
 * Aerial photo (ČÚZK ortofoto WMS) as an underlay of the 2D plan.
 *
 * Gardens created from the cadastre store `origin` (WGS 84 of the plan's
 * top-left corner) and `north_rotation` (= a, rotation of the plan's x axis
 * from east, counter-clockwise, degrees). For a plan point (x right, y down,
 * metres) the ground offset from the origin is
 *   E = x·cos a + y·sin a,  N = x·sin a − y·cos a
 * (see zahrada/nova/_lib/geo.ts, toLocal). The photo is requested for an
 * axis-aligned Web Mercator box around the garden and drawn in (E, −N)
 * coordinates, which `rotate(a)` maps straight into plan metres.
 */

const ORTOFOTO = "https://ags.cuzk.cz/arcgis1/services/ORTOFOTO/MapServer/WMSServer";
const R_MERC = 6378137;
/** Context around the garden, metres */
const MARGIN = 15;
/** Requested resolution, pixels per metre (ortofoto is ~0.125 m/px) */
const PX_PER_M = 8;

export type AerialUnderlay = {
  href: string;
  /** image box in (E, −N) metres relative to the origin */
  x: number;
  y: number;
  width: number;
  height: number;
  /** SVG rotate() angle, degrees */
  rotate: number;
};

export type Origin = { lat: number; lon: number };

export function parseOrigin(v: unknown): Origin | null {
  const o = v as { lat?: unknown; lon?: unknown } | null;
  const lat = Number(o?.lat);
  const lon = Number(o?.lon);
  // Czech Republic, roughly – anything else is not a cadastre origin
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 48 || lat > 51.5 || lon < 12 || lon > 19.5) return null;
  return { lat, lon };
}

export function aerialUnderlay(origin: Origin, northRotationDeg: number, width: number, length: number): AerialUnderlay {
  const a = (northRotationDeg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const corners = [
    [0, 0],
    [width, 0],
    [0, length],
    [width, length],
  ].map(([x, y]) => ({ e: x * cos + y * sin, n: x * sin - y * cos }));
  const e1 = Math.min(...corners.map((c) => c.e)) - MARGIN;
  const e2 = Math.max(...corners.map((c) => c.e)) + MARGIN;
  const n1 = Math.min(...corners.map((c) => c.n)) - MARGIN;
  const n2 = Math.max(...corners.map((c) => c.n)) + MARGIN;

  // Web Mercator: ground metres × k = mercator metres at this latitude
  const k = 1 / Math.cos((origin.lat * Math.PI) / 180);
  const mx0 = (R_MERC * origin.lon * Math.PI) / 180;
  const my0 = R_MERC * Math.log(Math.tan(Math.PI / 4 + (origin.lat * Math.PI) / 360));
  const bbox = [mx0 + k * e1, my0 + k * n1, mx0 + k * e2, my0 + k * n2];

  const w = e2 - e1;
  const h = n2 - n1;
  const f = Math.min(1, 2048 / (Math.max(w, h) * PX_PER_M));
  const pw = Math.max(64, Math.round(w * PX_PER_M * f));
  const ph = Math.max(64, Math.round(h * PX_PER_M * f));

  const href = `${ORTOFOTO}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=0&STYLES=&CRS=EPSG:3857&BBOX=${bbox.map((n) => n.toFixed(2)).join(",")}&WIDTH=${pw}&HEIGHT=${ph}&FORMAT=image/jpeg`;
  return { href, x: e1, y: -n2, width: w, height: h, rotate: northRotationDeg };
}

export type AerialLevel = "off" | "soft" | "strong";
export const AERIAL_OPACITY: Record<AerialLevel, number> = { off: 0, soft: 0.4, strong: 0.75 };
export const AERIAL_LABEL: Record<AerialLevel, string> = { off: "vyp.", soft: "jemně", strong: "výrazně" };
export const nextAerialLevel = (l: AerialLevel): AerialLevel => (l === "off" ? "soft" : l === "soft" ? "strong" : "off");
