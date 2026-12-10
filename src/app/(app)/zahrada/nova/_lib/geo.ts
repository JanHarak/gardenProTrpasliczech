/**
 * Geometry helpers for creating a garden from cadastre parcels.
 * WGS 84 rings → local metres (origin in a corner, rotated so the minimum-area
 * bounding rectangle is axis-aligned) + north rotation for the planner.
 */

export type LonLat = [number, number];
export type P = { x: number; y: number };

const M_PER_DEG_LAT = 110574;
const M_PER_DEG_LON_EQ = 111320;
const R_MERC = 6378137;

export function lonLatToMerc([lon, lat]: LonLat): P {
  const x = (R_MERC * lon * Math.PI) / 180;
  const y = R_MERC * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  return { x, y };
}

export function mercToLonLat(p: P): LonLat {
  const lon = (p.x / R_MERC) * (180 / Math.PI);
  const lat = (2 * Math.atan(Math.exp(p.y / R_MERC)) - Math.PI / 2) * (180 / Math.PI);
  return [lon, lat];
}

export function pointInRing(pt: LonLat, ring: LonLat[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function ringCentroid(ring: LonLat[]): LonLat {
  const pts = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring;
  const s = pts.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]);
  return [s[0] / pts.length, s[1] / pts.length];
}

function hull(points: P[]) {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const cross = (o: P, a: P, b: P) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo: P[] = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  const up: P[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p[i]) <= 0) up.pop();
    up.push(p[i]);
  }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

export type LocalFrame = {
  lat0: number;
  lon0: number;
  /** rotation of the local x axis from east, counter-clockwise, radians */
  a: number;
  minX: number;
  maxY: number;
  width: number;
  length: number;
  /** degrees, clockwise from the planner's "up" to geographic north */
  northRotation: number;
  origin: { lat: number; lon: number };
  center: { lat: number; lon: number };
};

function toEN(frame: { lat0: number; lon0: number }, [lon, lat]: LonLat): P {
  return { x: (lon - frame.lon0) * Math.cos((frame.lat0 * Math.PI) / 180) * M_PER_DEG_LON_EQ, y: (lat - frame.lat0) * M_PER_DEG_LAT };
}

function fromEN(frame: { lat0: number; lon0: number }, p: P): LonLat {
  return [frame.lon0 + p.x / (Math.cos((frame.lat0 * Math.PI) / 180) * M_PER_DEG_LON_EQ), frame.lat0 + p.y / M_PER_DEG_LAT];
}

const rot = (p: P, a: number): P => ({ x: p.x * Math.cos(a) + p.y * Math.sin(a), y: -p.x * Math.sin(a) + p.y * Math.cos(a) });
const unrot = (p: P, a: number): P => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) });

/** Minimum-area bounding rectangle of all rings, rotation limited to ±45° so "up" stays roughly north. */
export function computeFrame(rings: LonLat[][]): LocalFrame | null {
  const all = rings.flat();
  if (all.length < 3) return null;
  const lat0 = all.reduce((s, p) => s + p[1], 0) / all.length;
  const lon0 = all.reduce((s, p) => s + p[0], 0) / all.length;
  const base = { lat0, lon0 };
  const pts = hull(all.map((p) => toEN(base, p)));
  let best = { a: 0, area: Infinity };
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    let a = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    // normalise to (-45°, 45°]
    a = ((((a + Math.PI / 4) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2)) - Math.PI / 4;
    const r = pts.map((p) => rot(p, a));
    const w = Math.max(...r.map((p) => p.x)) - Math.min(...r.map((p) => p.x));
    const h = Math.max(...r.map((p) => p.y)) - Math.min(...r.map((p) => p.y));
    if (w * h < best.area - 1e-6) best = { a, area: w * h };
  }
  const a = best.a;
  const r = pts.map((p) => rot(p, a));
  const minX = Math.min(...r.map((p) => p.x));
  const maxX = Math.max(...r.map((p) => p.x));
  const minY = Math.min(...r.map((p) => p.y));
  const maxY = Math.max(...r.map((p) => p.y));
  const o = fromEN(base, unrot({ x: minX, y: maxY }, a));
  const c = fromEN(base, unrot({ x: (minX + maxX) / 2, y: (minY + maxY) / 2 }, a));
  return {
    lat0,
    lon0,
    a,
    minX,
    maxY,
    width: maxX - minX,
    length: maxY - minY,
    northRotation: Math.round(((a * 180) / Math.PI) * 100) / 100,
    origin: { lat: o[1], lon: o[0] },
    center: { lat: c[1], lon: c[0] },
  };
}

/** WGS 84 point → planner metres (x right, y down). */
export function toLocal(frame: LocalFrame, p: LonLat): P {
  const r = rot(toEN(frame, p), frame.a);
  return { x: r.x - frame.minX, y: frame.maxY - r.y };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** GeoJSON MultiPolygon of the parcels in local metres. */
export function localOutline(frame: LocalFrame, rings: LonLat[][]) {
  return {
    type: "MultiPolygon" as const,
    coordinates: rings.map((ring) => [ring.map((p) => toLocal(frame, p)).map((q) => [r2(q.x), r2(q.y)])]),
  };
}

/** Axis-aligned (in the local frame) box of a ring, clipped to the garden. */
export function localBox(frame: LocalFrame, ring: LonLat[], W: number, L: number) {
  const pts = ring.map((p) => toLocal(frame, p));
  const x1 = Math.max(0, Math.min(...pts.map((p) => p.x)));
  const y1 = Math.max(0, Math.min(...pts.map((p) => p.y)));
  const x2 = Math.min(W, Math.max(...pts.map((p) => p.x)));
  const y2 = Math.min(L, Math.max(...pts.map((p) => p.y)));
  if (x2 - x1 < 0.5 || y2 - y1 < 0.5) return null;
  return { x: r2(x1), y: r2(y1), w: r2(x2 - x1), h: r2(y2 - y1) };
}

// ---------------------------------------------------------------------------
// Shared cadastre selection (used by CadastrePicker, /zahrada/nova and the wizard)
// ---------------------------------------------------------------------------

/** Garden-item box derived from a RÚIAN building ring (planner metres). */
export type CadastreBuilding = { x: number; y: number; width: number; length: number; needsCheck?: boolean };

/** Everything needed to found a garden from the cadastre, at a chosen width/length. */
export type CadastreSelection = {
  width: number;
  length: number;
  lat: number;
  lon: number;
  municipality: string | null;
  region: string | null;
  postcode: string | null;
  parcels: { ku: string; kuCode: number; number: string; accuracy: string }[];
  outline: { type: "MultiPolygon"; coordinates: number[][][][] } | null;
  origin: { lat: number; lon: number } | null;
  northRotation: number;
  boundaryApproximate: boolean;
  buildings: CadastreBuilding[];
};

/** Raw ingredients the CadastrePicker emits; `buildCadastreSelection` turns them into a selection at a given size. */
export type PickerValue = {
  frame: LocalFrame;
  rings: LonLat[][];
  parcels: { ku: string; kuCode: number; number: string; accuracy: string }[];
  buildingRings: LonLat[][];
  place: { lat: number; lon: number; municipality: string | null; postcode: string | null };
  autoW: number;
  autoL: number;
  approx: boolean;
};

/** Build a CadastreSelection from picker ingredients at width W, length L (metres). */
export function buildCadastreSelection(v: PickerValue, W: number, L: number): CadastreSelection {
  const buildings = v.buildingRings
    .map((ring): CadastreBuilding | null => {
      const box = localBox(v.frame, ring, W, L);
      if (!box) return null;
      // Non-rectangular or rotated buildings fill their box poorly → "needs check".
      let a = 0;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
      const areaM2 = Math.abs(a / 2) * M_PER_DEG_LON_EQ * Math.cos((v.frame.lat0 * Math.PI) / 180) * M_PER_DEG_LAT;
      return { x: box.x, y: box.y, width: box.w, length: box.h, needsCheck: areaM2 / (box.w * box.h) < 0.8 };
    })
    .filter((b): b is CadastreBuilding => b !== null);
  return {
    width: W,
    length: L,
    lat: v.frame.center.lat,
    lon: v.frame.center.lon,
    municipality: v.place.municipality,
    region: null,
    postcode: v.place.postcode,
    parcels: v.parcels,
    outline: localOutline(v.frame, v.rings),
    origin: v.frame.origin,
    northRotation: v.frame.northRotation,
    boundaryApproximate: v.approx,
    buildings,
  };
}
