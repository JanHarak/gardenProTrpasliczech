import type { PlanItem, Rotation } from "./types";

export type Rect = { x: number; y: number; w: number; h: number };

const EPS = 0.001;

export function round2(v: number) {
  return Math.round(v * 100) / 100;
}

export function snap(v: number, step: number) {
  return round2(Math.round(v / step) * step);
}

/** Footprint size on the map (width/length swap at 90° and 270°). */
export function footprint(it: Pick<PlanItem, "width" | "length" | "rotation">) {
  return it.rotation % 180 === 0 ? { w: it.width, h: it.length } : { w: it.length, h: it.width };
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
  const r = rectOf(item);
  return items.filter((o) => o.id !== item.id && !BACKGROUND_KINDS.has(o.kind) && overlapArea(r, rectOf(o)) > 0.01);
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
  const rotation = ((it.rotation + 90) % 360) as Rotation;
  const nf = footprint({ ...it, rotation });
  return { ...it, rotation, x: snap(cx - nf.w / 2, 0.1), y: snap(cy - nf.h / 2, 0.1) };
}

/** Change the footprint size (as seen on the map) while keeping width/length semantics. */
export function resizeFootprint(it: PlanItem, fw: number, fh: number): PlanItem {
  const w = Math.max(0.2, round2(fw));
  const h = Math.max(0.2, round2(fh));
  return it.rotation % 180 === 0 ? { ...it, width: w, length: h } : { ...it, width: h, length: w };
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
