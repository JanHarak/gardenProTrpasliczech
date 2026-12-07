import type { PlanItem, Rotation } from "./types";

export type Rect = { x: number; y: number; w: number; h: number };

const EPS = 0.001;

export function round2(v: number) {
  return Math.round(v * 100) / 100;
}

export function snap(v: number, step: number) {
  return round2(Math.round(v / step) * step);
}

/** Normalise any angle to 0 ≤ r < 360 with 0.1° precision. */
export function normRotation(deg: number): Rotation {
  if (!Number.isFinite(deg)) return 0;
  const r = Math.round((((deg % 360) + 360) % 360) * 10) / 10;
  return r >= 360 ? 0 : r;
}

/** True for 0°, 90°, 180° and 270°: the object is aligned with the grid. */
export function isAxisAligned(rotation: number) {
  return rotation % 90 === 0;
}

/**
 * Footprint on the map: the axis-aligned bounding box of the rotated object
 * (width/length swap exactly at 90° and 270°).
 */
export function footprint(it: Pick<PlanItem, "width" | "length" | "rotation">) {
  if (it.rotation % 180 === 0) return { w: it.width, h: it.length };
  if (it.rotation % 90 === 0) return { w: it.length, h: it.width };
  const t = (it.rotation * Math.PI) / 180;
  const c = Math.abs(Math.cos(t));
  const s = Math.abs(Math.sin(t));
  return { w: it.width * c + it.length * s, h: it.width * s + it.length * c };
}

export function centerOf(it: PlanItem) {
  const f = footprint(it);
  return { x: it.x + f.w / 2, y: it.y + f.h / 2 };
}

/** Rotated corners of the object (clockwise on screen, y grows downwards). */
export function cornersOf(it: PlanItem) {
  const c = centerOf(it);
  const t = (it.rotation * Math.PI) / 180;
  const cos = Math.cos(t);
  const sin = Math.sin(t);
  const hw = it.width / 2;
  const hl = it.length / 2;
  return [
    [-hw, -hl],
    [hw, -hl],
    [hw, hl],
    [-hw, hl],
  ].map(([x, y]) => ({ x: c.x + x * cos - y * sin, y: c.y + x * sin + y * cos }));
}

/** Rotate to an angle around the object's centre. */
export function rotateTo(it: PlanItem, deg: number): PlanItem {
  const c = centerOf(it);
  const rotation = normRotation(deg);
  const nf = footprint({ ...it, rotation });
  return { ...it, rotation, x: round2(c.x - nf.w / 2), y: round2(c.y - nf.h / 2) };
}

type Pt = { x: number; y: number };

/** Penetration depth of two convex polygons along the separating axes (0 = apart). */
function polygonPenetration(a: Pt[], b: Pt[]) {
  let min = Infinity;
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const nx = -(q.y - p.y) / len;
      const ny = (q.x - p.x) / len;
      const pa = a.map((v) => v.x * nx + v.y * ny);
      const pb = b.map((v) => v.x * nx + v.y * ny);
      const d = Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb));
      if (d <= 0) return 0;
      min = Math.min(min, d);
    }
  }
  return min;
}

/** Do two objects really overlap (rotation-aware)? */
export function itemsOverlap(a: PlanItem, b: PlanItem) {
  if (overlapArea(rectOf(a), rectOf(b)) <= 0.01) return false;
  if (isAxisAligned(a.rotation) && isAxisAligned(b.rotation)) return true;
  return polygonPenetration(cornersOf(a), cornersOf(b)) > 0.05;
}

export function rectOf(it: PlanItem): Rect {
  const f = footprint(it);
  return { x: it.x, y: it.y, w: f.w, h: f.h };
}

export function overlapArea(a: Rect, b: Rect) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > EPS && h > EPS ? w * h : 0;
}

/** Shortest distance between two rectangles (0 when touching or overlapping). */
export function rectGap(a: Rect, b: Rect) {
  const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
  const dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h));
  return Math.hypot(dx, dy);
}

export function isOutOfBounds(r: Rect, W: number, L: number) {
  return r.x < -EPS || r.y < -EPS || r.x + r.w > W + EPS || r.y + r.h > L + EPS;
}

/** Kinds that are a background surface: overlapping them is fine. */
export const BACKGROUND_KINDS = new Set(["lawn"]);

export function overlapsWith(item: PlanItem, items: PlanItem[]): PlanItem[] {
  if (BACKGROUND_KINDS.has(item.kind)) return [];
  return items.filter((o) => o.id !== item.id && !BACKGROUND_KINDS.has(o.kind) && itemsOverlap(item, o));
}

/** First free spot scanning row by row in 0.5 m steps; null when nothing fits. */
export function findFreeSpot(w: number, h: number, items: PlanItem[], W: number, L: number): { x: number; y: number } | null {
  const rects = items.filter((i) => !BACKGROUND_KINDS.has(i.kind)).map(rectOf);
  for (let y = 0; y + h <= L + EPS; y += 0.5) {
    for (let x = 0; x + w <= W + EPS; x += 0.5) {
      const r = { x, y, w, h };
      if (!rects.some((o) => overlapArea(r, o) > 0)) return { x: round2(x), y: round2(y) };
    }
  }
  return null;
}

/** Rotate by 90° clockwise around the centre, keeping the footprint snapped to 0.1 m. */
export function rotateItem(it: PlanItem): PlanItem {
  const f = footprint(it);
  const cx = it.x + f.w / 2;
  const cy = it.y + f.h / 2;
  const rotation = normRotation(it.rotation + 90);
  const nf = footprint({ ...it, rotation });
  const step = isAxisAligned(rotation) ? 0.1 : 0.01;
  return { ...it, rotation, x: snap(cx - nf.w / 2, step), y: snap(cy - nf.h / 2, step) };
}

/** Size shown in the detail panel: map footprint when aligned, own width × length when rotated freely. */
export function editSize(it: PlanItem) {
  return isAxisAligned(it.rotation) ? footprint(it) : { w: it.width, h: it.length };
}

/**
 * Change the size given as editSize(): aligned objects keep their top-left
 * corner, freely rotated ones keep their centre.
 */
export function resizeFootprint(it: PlanItem, fw: number, fh: number): PlanItem {
  const w = Math.max(0.2, round2(fw));
  const h = Math.max(0.2, round2(fh));
  if (it.rotation % 180 === 0) return { ...it, width: w, length: h };
  if (it.rotation % 90 === 0) return { ...it, width: h, length: w };
  const c = centerOf(it);
  const next = { ...it, width: w, length: h };
  const nf = footprint(next);
  return { ...next, x: round2(c.x - nf.w / 2), y: round2(c.y - nf.h / 2) };
}

export function area(it: PlanItem) {
  return it.width * it.length;
}

/** "3 × 1,2 m" (Czech decimal comma) */
export function formatDims(w: number, l: number, round = false) {
  const f = (n: number) => new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 }).format(n);
  return round ? `Ø ${f(w)} m` : `${f(w)} × ${f(l)} m`;
}

export function formatM(n: number) {
  return new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 }).format(n);
}

/** Parse "1,5" or "1.5" */
export function parseDecimal(s: string): number | null {
  const v = Number(s.replace(",", ".").replace(/\s/g, ""));
  return Number.isFinite(v) ? v : null;
}

/** Unit vector pointing to geographic north in planner coordinates (y grows downwards). */
export function northVector(northRotationDeg: number) {
  const t = (northRotationDeg * Math.PI) / 180;
  return { x: Math.sin(t), y: -Math.cos(t) };
}

/** Approximate noon sun elevation at 50° N per season (degrees). */
export const SUN_ELEVATION = { spring: 40, summer: 63, autumn: 32, winter: 17 } as const;

/** Convex hull (monotone chain) of 2D points. */
export function convexHull(points: { x: number; y: number }[]) {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const cross = (o: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: typeof p = [];
  for (const pt of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pt) <= 0) lower.pop();
    lower.push(pt);
  }
  const upper: typeof p = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const pt = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pt) <= 0) upper.pop();
    upper.push(pt);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}
