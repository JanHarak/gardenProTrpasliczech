"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Icon } from "@/components/icons";
import { ITEM_KINDS } from "@/lib/labels";
import type { Season } from "@/lib/types";
import { cropColor } from "../_lib/crops";
import { SUN_ELEVATION, centerOf, convexHull, cornersOf, footprint, formatDims, formatM, normRotation, northVector, rectOf, round2, snap, type Rect } from "../_lib/geometry";
import { hasWarning, type ItemWarnings } from "../_lib/rules";
import type { AerialUnderlay } from "../_lib/aerial";
import type { CropInfo, PlanItem, PlanPlanting, Tool } from "../_lib/types";

type View = { zoom: number; px: number; py: number };
type Pt = { x: number; y: number };

type Gesture =
  | { type: "move"; id: string; start: Pt; orig: Pt; moved: boolean }
  | { type: "resize"; id: string; start: Pt; orig: { w: number; l: number; rotation: number; corner: Pt } }
  | { type: "rotate"; id: string; center: Pt; item: PlanItem }
  | { type: "pan"; start: Pt; orig: View; moved: boolean }
  | { type: "draw"; kind: "bed" | "path"; start: Pt }
  | { type: "measure"; start: Pt }
  | { type: "pinch"; dist0: number; mid0: Pt; orig: View };

export type CanvasProps = {
  items: PlanItem[];
  seasonPlantings: PlanPlanting[];
  crops: Map<number, CropInfo>;
  width: number;
  length: number;
  northRotation: number;
  season: Season;
  outline: unknown;
  selectedId: string | null;
  warnings: Map<string, ItemWarnings>;
  tool: Tool;
  shadows: boolean;
  /** Aerial photo underlay (gardens from the cadastre) */
  aerial?: AerialUnderlay | null;
  aerialOpacity?: number;
  onSelect: (id: string | null) => void;
  onGestureStart: () => void;
  onGestureEnd: () => void;
  onLiveMove: (id: string, x: number, y: number) => void;
  /** Live (no history) change during resize / rotate gestures */
  onLivePatch: (id: string, patch: Partial<PlanItem>) => void;
  onDraw: (kind: "bed" | "path", rect: Rect) => void;
  onNudge: (dx: number, dy: number) => void;
  onRotate: () => void;
  /** Rotate the selected object by a number of degrees (keys [ and ]) */
  onRotateBy: (deg: number) => void;
  onDelete: () => void;
};

const MIN_ZOOM = 3;
const MAX_ZOOM = 320;
/** Distance of the rotation handle above the object, px */
const ROT_ARM = 30;

function outlineRings(outline: unknown): Pt[][] {
  const o = outline as { type?: string; coordinates?: unknown } | null;
  if (!o || !Array.isArray(o.coordinates)) return [];
  const toRing = (r: unknown) => (Array.isArray(r) ? (r as number[][]).filter((p) => Array.isArray(p) && p.length >= 2).map((p) => ({ x: Number(p[0]), y: Number(p[1]) })) : []);
  if (o.type === "Polygon") return (o.coordinates as unknown[]).slice(0, 1).map(toRing);
  if (o.type === "MultiPolygon") return (o.coordinates as unknown[][]).map((poly) => toRing(poly[0]));
  return [];
}

export function PlanCanvas(p: CanvasProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 800, h: 520 });
  const [view, setView] = useState<View | null>(null);
  const [preview, setPreview] = useState<{ type: "draw" | "measure"; a: Pt; b: Pt } | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const pointers = useRef(new Map<number, Pt>());
  const gesture = useRef<Gesture | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.max(200, e.contentRect.width), h: Math.max(200, e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = useMemo<View>(() => {
    const pad = 36;
    const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.min((size.w - pad * 2) / p.width, (size.h - pad * 2) / p.length)));
    return { zoom, px: (size.w - p.width * zoom) / 2, py: (size.h - p.length * zoom) / 2 };
  }, [size, p.width, p.length]);
  const v = view ?? fit;

  const sx = (x: number) => v.px + x * v.zoom;
  const sy = (y: number) => v.py + y * v.zoom;

  const local = (clientX: number, clientY: number): Pt => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: clientX - r.left, y: clientY - r.top };
  };
  const toWorld = (s: Pt, vv: View = v): Pt => ({ x: (s.x - vv.px) / vv.zoom, y: (s.y - vv.py) / vv.zoom });

  const zoomAt = useCallback(
    (factor: number, at?: Pt) => {
      setView((prev) => {
        const cur = prev ?? fit;
        const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, cur.zoom * factor));
        const k = zoom / cur.zoom;
        const m = at ?? { x: size.w / 2, y: size.h / 2 };
        return { zoom, px: m.x - (m.x - cur.px) * k, py: m.y - (m.y - cur.py) * k };
      });
    },
    [size, fit],
  );

  // Wheel zoom needs a non-passive listener.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), { x: e.clientX - r.left, y: e.clientY - r.top });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const startPinchIfNeeded = () => {
    if (pointers.current.size !== 2) return false;
    const g = gesture.current;
    if (g && (g.type === "move" || g.type === "resize" || g.type === "rotate")) p.onGestureEnd();
    const [a, b] = [...pointers.current.values()];
    gesture.current = { type: "pinch", dist0: Math.hypot(a.x - b.x, a.y - b.y) || 1, mid0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, orig: v };
    setPreview(null);
    return true;
  };

  const onItemPointerDown = (e: ReactPointerEvent, it: PlanItem) => {
    if (p.tool !== "select" || e.button > 0) return;
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    const s = local(e.clientX, e.clientY);
    pointers.current.set(e.pointerId, s);
    if (startPinchIfNeeded()) return;
    p.onSelect(it.id);
    p.onGestureStart();
    gesture.current = { type: "move", id: it.id, start: toWorld(s), orig: { x: it.x, y: it.y }, moved: false };
  };

  const onHandlePointerDown = (e: ReactPointerEvent, it: PlanItem) => {
    if (e.button > 0) return;
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    const s = local(e.clientX, e.clientY);
    pointers.current.set(e.pointerId, s);
    if (startPinchIfNeeded()) return;
    p.onGestureStart();
    gesture.current = { type: "resize", id: it.id, start: toWorld(s), orig: { w: it.width, l: it.length, rotation: it.rotation, corner: cornersOf(it)[0] } };
  };

  const onRotateHandlePointerDown = (e: ReactPointerEvent, it: PlanItem) => {
    if (e.button > 0) return;
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    const s = local(e.clientX, e.clientY);
    pointers.current.set(e.pointerId, s);
    if (startPinchIfNeeded()) return;
    p.onGestureStart();
    gesture.current = { type: "rotate", id: it.id, center: centerOf(it), item: it };
  };

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const s = local(e.clientX, e.clientY);
    pointers.current.set(e.pointerId, s);
    if (startPinchIfNeeded()) return;
    const w = toWorld(s);
    if (p.tool === "bed" || p.tool === "path") {
      gesture.current = { type: "draw", kind: p.tool, start: w };
      setPreview({ type: "draw", a: w, b: w });
    } else if (p.tool === "measure") {
      gesture.current = { type: "measure", start: w };
      setPreview({ type: "measure", a: w, b: w });
    } else {
      gesture.current = { type: "pan", start: s, orig: v, moved: false };
    }
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    const s = local(e.clientX, e.clientY);
    pointers.current.set(e.pointerId, s);
    const g = gesture.current;
    if (!g) return;
    if (g.type === "pinch") {
      if (pointers.current.size < 2) return;
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, g.orig.zoom * (dist / g.dist0)));
      const k = zoom / g.orig.zoom;
      setView({ zoom, px: mid.x - (g.mid0.x - g.orig.px) * k, py: mid.y - (g.mid0.y - g.orig.py) * k });
      return;
    }
    if (g.type === "pan") {
      const dx = s.x - g.start.x;
      const dy = s.y - g.start.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) g.moved = true;
      if (g.moved) setView({ ...g.orig, px: g.orig.px + dx, py: g.orig.py + dy });
      return;
    }
    const w = toWorld(s);
    const step = e.shiftKey ? 0.1 : 0.5;
    if (g.type === "move") {
      const dx = w.x - g.start.x;
      const dy = w.y - g.start.y;
      if (Math.abs(dx) + Math.abs(dy) > 0.05) g.moved = true;
      if (g.moved) p.onLiveMove(g.id, snap(g.orig.x + dx, step), snap(g.orig.y + dy, step));
    } else if (g.type === "resize") {
      // Drag in the object's own axes; the opposite (top-left) corner stays put.
      const t = (g.orig.rotation * Math.PI) / 180;
      const cos = Math.cos(t);
      const sin = Math.sin(t);
      const dx = w.x - g.start.x;
      const dy = w.y - g.start.y;
      const width = Math.max(0.5, snap(g.orig.w + dx * cos + dy * sin, step));
      const length = Math.max(0.5, snap(g.orig.l - dx * sin + dy * cos, step));
      const cx = g.orig.corner.x + (width / 2) * cos - (length / 2) * sin;
      const cy = g.orig.corner.y + (width / 2) * sin + (length / 2) * cos;
      const fp = footprint({ width, length, rotation: g.orig.rotation });
      p.onLivePatch(g.id, { width, length, x: round2(cx - fp.w / 2), y: round2(cy - fp.h / 2) });
    } else if (g.type === "rotate") {
      // Handle sits above the object: pointing up = 0°. Snaps to 15°, Shift = 1°.
      const raw = (Math.atan2(w.y - g.center.y, w.x - g.center.x) * 180) / Math.PI + 90;
      const stepDeg = e.shiftKey ? 1 : 15;
      const rotation = normRotation(Math.round(raw / stepDeg) * stepDeg);
      const fp = footprint({ ...g.item, rotation });
      p.onLivePatch(g.id, { rotation, x: round2(g.center.x - fp.w / 2), y: round2(g.center.y - fp.h / 2) });
    } else if (g.type === "draw" || g.type === "measure") {
      setPreview({ type: g.type, a: g.start, b: w });
    }
  };

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (!g) return;
    if (g.type === "pinch") {
      if (pointers.current.size === 0) gesture.current = null;
      return;
    }
    gesture.current = null;
    if (g.type === "move" || g.type === "resize" || g.type === "rotate") p.onGestureEnd();
    else if (g.type === "pan") {
      if (!g.moved) p.onSelect(null);
    } else if (g.type === "draw") {
      const b = toWorld(local(e.clientX, e.clientY));
      const x1 = snap(Math.min(g.start.x, b.x), 0.5);
      const y1 = snap(Math.min(g.start.y, b.y), 0.5);
      const x2 = snap(Math.max(g.start.x, b.x), 0.5);
      const y2 = snap(Math.max(g.start.y, b.y), 0.5);
      setPreview(null);
      if (x2 - x1 >= 0.5 && y2 - y1 >= 0.5) p.onDraw(g.kind, { x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
      else {
        const d = ITEM_KINDS[g.kind];
        p.onDraw(g.kind, { x: snap(b.x - d.w / 2, 0.5), y: snap(b.y - d.l / 2, 0.5), w: d.w, h: d.l });
      }
    }
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT" || tag === "BUTTON") return;
    const step = e.shiftKey ? 0.1 : 0.5;
    const dirs: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (dirs[e.key] && p.selectedId) {
      e.preventDefault();
      p.onNudge(...dirs[e.key]);
    } else if ((e.key === "r" || e.key === "R") && p.selectedId && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      p.onRotate();
    } else if ((e.key === "[" || e.key === "]") && p.selectedId) {
      e.preventDefault();
      p.onRotateBy((e.key === "]" ? 1 : -1) * (e.shiftKey ? 1 : 15));
    } else if ((e.key === "Delete" || e.key === "Backspace") && p.selectedId) {
      e.preventDefault();
      p.onDelete();
    } else if (e.key === "Escape") {
      p.onSelect(null);
    } else if (e.key === "+" || e.key === "=") {
      zoomAt(1.25);
    } else if (e.key === "-") {
      zoomAt(0.8);
    }
  };

  // ----- rendering helpers -----
  const gridStep = v.zoom < 6 ? 10 : v.zoom < 14 ? 5 : 1;
  const gridLines: React.ReactNode[] = [];
  for (let x = 0; x <= p.width + 1e-6; x += gridStep) gridLines.push(<line key={`v${x}`} x1={sx(x)} y1={sy(0)} x2={sx(x)} y2={sy(p.length)} />);
  for (let y = 0; y <= p.length + 1e-6; y += gridStep) gridLines.push(<line key={`h${y}`} x1={sx(0)} y1={sy(y)} x2={sx(p.width)} y2={sy(y)} />);

  const rings = useMemo(() => outlineRings(p.outline), [p.outline]);
  const north = northVector(p.northRotation);

  const shadowPolys = p.shadows
    ? p.items
        .filter((it) => ITEM_KINDS[it.kind].height >= 0.5)
        .map((it) => {
          const len = ITEM_KINDS[it.kind].height / Math.tan((SUN_ELEVATION[p.season] * Math.PI) / 180);
          const corners = cornersOf(it);
          const hull = convexHull([...corners, ...corners.map((c) => ({ x: c.x + north.x * len, y: c.y + north.y * len }))]);
          return { id: it.id, points: hull.map((c) => `${sx(c.x)},${sy(c.y)}`).join(" ") };
        })
    : [];

  const order = (it: PlanItem) => (it.kind === "lawn" ? 0 : it.kind === "path" ? 1 : it.id === p.selectedId ? 3 : 2);
  const sorted = [...p.items].sort((a, b) => order(a) - order(b));
  const scaleM = v.zoom * 1 < 30 ? (v.zoom * 5 < 30 ? 10 : 5) : 1;

  return (
    <div className="relative h-full w-full select-none" ref={wrapRef} onKeyDown={onKeyDown}>
      <svg
        ref={svgRef}
        width={size.w}
        height={size.h}
        className="absolute inset-0 block"
        style={{ touchAction: "none", cursor: p.tool === "select" ? "grab" : "crosshair" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="group"
        aria-label={`Mapa zahrady ${formatDims(p.width, p.length)}. Šipky posunou vybraný objekt o 0,5 m, se Shiftem o 0,1 m. R otočí o 90°, [ a ] o 15° (se Shiftem o 1°), Delete odstraní.`}
      >
        <rect x={sx(0)} y={sy(0)} width={p.width * v.zoom} height={p.length * v.zoom} fill="#F4F9F4" stroke="#B9D3BC" strokeWidth={2} />
        {p.aerial && p.aerialOpacity ? (
          <g transform={`translate(${sx(0)} ${sy(0)}) scale(${v.zoom}) rotate(${p.aerial.rotate})`} aria-hidden="true" style={{ pointerEvents: "none" }}>
            <image
              href={p.aerial.href}
              x={p.aerial.x}
              y={p.aerial.y}
              width={p.aerial.width}
              height={p.aerial.height}
              preserveAspectRatio="none"
              opacity={p.aerialOpacity}
              style={{ filter: "saturate(0.85)" }}
            />
          </g>
        ) : null}
        <g stroke="#DFEAE0" strokeWidth={1} aria-hidden="true">
          {gridLines}
        </g>
        {rings.map((ring, i) => (
          <polygon key={i} points={ring.map((c) => `${sx(c.x)},${sy(c.y)}`).join(" ")} fill="none" stroke="#2E7D32" strokeWidth={2} strokeDasharray="6 4" aria-hidden="true" />
        ))}
        {shadowPolys.map((s) => (
          <polygon key={s.id} points={s.points} fill="rgba(23,37,26,0.16)" aria-hidden="true" />
        ))}
        {sorted.map((it) => {
          const def = ITEM_KINDS[it.kind];
          const r = rectOf(it);
          const c = centerOf(it);
          const CX = sx(c.x);
          const CY = sy(c.y);
          // own size in px; X, Y = top-left in the object's frame (before rotation)
          const Wp = it.width * v.zoom;
          const Hp = it.length * v.zoom;
          const X = CX - Wp / 2;
          const Y = CY - Hp / 2;
          const rot = it.rotation;
          // keep text readable: turn the content upside up when the object points down
          const flip = rot > 90 && rot <= 270;
          const sel = it.id === p.selectedId;
          const warn = p.warnings.get(it.id);
          const warned = hasWarning(warn);
          const crops = p.seasonPlantings.filter((pl) => pl.garden_item_id === it.id);
          const maxChars = Math.max(0, Math.floor((Wp - 12) / 7));
          const showLabel = Wp > 34 && Hp > 18;
          const label = it.name.length > maxChars ? it.name.slice(0, Math.max(1, maxChars - 1)) + "…" : it.name;
          const dots: { c: string }[] = [];
          if (it.plantable) for (const c of crops) for (let k = 0; k < Math.min(c.plant_count ?? 4, 24) && dots.length < 90; k++) dots.push({ c: cropColor(c.crop_pk) });
          const dotTop = showLabel ? 24 : 6;
          const cols = Math.max(1, Math.floor((Wp - 12) / 10));
          const rowsFit = Math.max(0, Math.floor((Hp - dotTop - 6) / 10));
          const visibleDots = dots.slice(0, cols * rowsFit);
          const cropNames = crops.map((c) => p.crops.get(c.crop_pk)?.name ?? "").filter(Boolean).join(", ");
          const desc = `${it.name}, ${def.label}, ${formatDims(it.width, it.length, def.round)}${rot ? `, otočeno o ${formatM(rot)}°` : ""}, ${formatM(it.x)} m zleva, ${formatM(it.y)} m shora${it.plantable ? `, ${cropNames || "volno"}` : ""}${warned ? ", má upozornění" : ""}`;
          return (
            <g
              key={it.id}
              role="button"
              tabIndex={0}
              aria-pressed={sel}
              aria-label={desc}
              onPointerDown={(e) => onItemPointerDown(e, it)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  p.onSelect(it.id);
                }
              }}
              onFocus={() => setFocusedId(it.id)}
              onBlur={() => setFocusedId((f) => (f === it.id ? null : f))}
              style={{ cursor: p.tool === "select" ? "move" : "crosshair", outline: "none" }}
            >
              <g transform={rot ? `rotate(${rot} ${CX} ${CY})` : undefined}>
                {def.round ? (
                  <ellipse cx={CX} cy={CY} rx={Wp / 2} ry={Hp / 2} fill={def.fill} fillOpacity={it.kind === "fruit_tree" ? 0.8 : 1} stroke={warned ? "#C25E00" : "rgba(23,37,26,0.25)"} strokeWidth={warned ? 2 : 1} strokeDasharray={it.kind === "fruit_tree" || warned ? "5 3" : undefined} />
                ) : (
                  <rect x={X} y={Y} width={Wp} height={Hp} rx={Math.min(6, Wp / 4, Hp / 4)} fill={def.fill} fillOpacity={it.kind === "greenhouse" ? 0.85 : 1} stroke={warned ? "#C25E00" : "rgba(23,37,26,0.25)"} strokeWidth={warned ? 2 : 1} strokeDasharray={warned ? "5 3" : undefined} />
                )}
                {!it.confirmed ? <rect x={X + 2} y={Y + 2} width={Math.max(0, Wp - 4)} height={Math.max(0, Hp - 4)} fill="none" stroke="#1D4A7A" strokeDasharray="3 3" /> : null}
                <g transform={flip ? `rotate(180 ${CX} ${CY})` : undefined} style={{ pointerEvents: "none" }}>
                  {showLabel ? (
                    <text x={X + 6} y={Y + 15} fontSize={12} fontWeight={800} fill={def.text}>
                      {label}
                    </text>
                  ) : null}
                  {it.plantable
                    ? visibleDots.map((d, i) => <circle key={i} cx={X + 10 + (i % cols) * 10} cy={Y + dotTop + 4 + Math.floor(i / cols) * 10} r={3.5} fill={d.c} stroke="#fff" strokeWidth={1} />)
                    : Wp > 30 && Hp > 30 ? (
                        <Icon name={def.icon} x={CX - 11} y={CY - (showLabel && Hp > 50 ? 4 : 11)} size={22} strokeWidth={1.8} style={{ color: def.text }} />
                      ) : null}
                </g>
                {sel || focusedId === it.id ? (
                  <rect x={X - 4} y={Y - 4} width={Wp + 8} height={Hp + 8} rx={8} fill="none" stroke="#1F5F24" strokeWidth={3} strokeDasharray={sel ? undefined : "4 3"} style={{ pointerEvents: "none" }} />
                ) : null}
                {sel && p.tool === "select" ? (
                  <>
                    <line x1={CX} y1={Y - 4} x2={CX} y2={Y - ROT_ARM} stroke="#1F5F24" strokeWidth={2} style={{ pointerEvents: "none" }} />
                    <circle cx={CX} cy={Y - ROT_ARM} r={12} fill="#fff" stroke="#1F5F24" strokeWidth={2} style={{ cursor: "grab" }} onPointerDown={(e) => onRotateHandlePointerDown(e, it)}>
                      <title>Otočit tažením (po 15°, se Shiftem po 1°)</title>
                    </circle>
                    <Icon name="rotate" x={CX - 7} y={Y - ROT_ARM - 7} size={14} strokeWidth={2.2} style={{ color: "#1F5F24", pointerEvents: "none" }} />
                    <rect
                      x={X + Wp - 8}
                      y={Y + Hp - 8}
                      width={16}
                      height={16}
                      rx={4}
                      fill="#fff"
                      stroke="#1F5F24"
                      strokeWidth={2}
                      style={{ cursor: "nwse-resize" }}
                      onPointerDown={(e) => onHandlePointerDown(e, it)}
                      aria-hidden="true"
                    />
                  </>
                ) : null}
              </g>
              {sel && rot ? (
                <text x={sx(r.x + r.w / 2)} y={sy(r.y + r.h) + 20} fontSize={12} fontWeight={800} fill="#1F5F24" stroke="#fff" strokeWidth={4} paintOrder="stroke" textAnchor="middle" style={{ pointerEvents: "none" }}>
                  {formatM(rot)}°
                </text>
              ) : null}
              {warned ? (
                <g aria-hidden="true" style={{ pointerEvents: "none" }}>
                  <circle cx={sx(r.x + r.w) - 2} cy={sy(r.y) + 2} r={9} fill="#C25E00" stroke="#fff" strokeWidth={1.5} />
                  <text x={sx(r.x + r.w) - 2} y={sy(r.y) + 6.5} fontSize={12} fontWeight={800} fill="#fff" textAnchor="middle">
                    !
                  </text>
                </g>
              ) : null}
            </g>
          );
        })}
        {preview?.type === "draw" ? (
          <rect
            x={sx(Math.min(preview.a.x, preview.b.x))}
            y={sy(Math.min(preview.a.y, preview.b.y))}
            width={Math.abs(preview.b.x - preview.a.x) * v.zoom}
            height={Math.abs(preview.b.y - preview.a.y) * v.zoom}
            fill="rgba(46,125,50,0.15)"
            stroke="#2E7D32"
            strokeWidth={2}
            strokeDasharray="6 4"
          />
        ) : null}
        {preview?.type === "measure" ? (
          <g>
            <line x1={sx(preview.a.x)} y1={sy(preview.a.y)} x2={sx(preview.b.x)} y2={sy(preview.b.y)} stroke="#1D4A7A" strokeWidth={2.5} strokeDasharray="6 4" />
            <circle cx={sx(preview.a.x)} cy={sy(preview.a.y)} r={4} fill="#1D4A7A" />
            <circle cx={sx(preview.b.x)} cy={sy(preview.b.y)} r={4} fill="#1D4A7A" />
            <text x={(sx(preview.a.x) + sx(preview.b.x)) / 2 + 8} y={(sy(preview.a.y) + sy(preview.b.y)) / 2 - 8} fontSize={13} fontWeight={800} fill="#1D4A7A" stroke="#fff" strokeWidth={4} paintOrder="stroke">
              {formatM(Math.hypot(preview.b.x - preview.a.x, preview.b.y - preview.a.y))} m
            </text>
          </g>
        ) : null}
      </svg>

      {preview?.type === "measure" ? (
        <p role="status" className="sr-only">
          Vzdálenost {formatM(Math.hypot(preview.b.x - preview.a.x, preview.b.y - preview.a.y))} m
        </p>
      ) : null}

      <div className="pointer-events-none absolute top-3 right-3 flex flex-col items-center gap-0.5" aria-label={`Sever je otočen o ${Math.round(p.northRotation)}°`} role="img">
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ transform: `rotate(${p.northRotation}deg)` }}>
          <circle cx="12" cy="12" r="10" stroke="#C9DCCB" strokeWidth="1.5" fill="var(--color-surface)" />
          <path d="M12 4l3 8h-6z" fill="#2E7D32" />
          <path d="M12 20l-3-8h6z" fill="#C9DCCB" />
        </svg>
        <span className="text-[11px] font-bold text-muted">S</span>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-md bg-surface/85 px-2 py-1 text-xs text-muted">
        <span style={{ width: scaleM * v.zoom, height: 6, border: "1.5px solid var(--color-muted)", borderTop: 0 }} />
        {scaleM} m
      </div>

      <div className="absolute right-3 bottom-3 flex flex-col gap-1.5">
        <button type="button" className="flex size-11 cursor-pointer items-center justify-center rounded-[10px] border border-border-strong bg-surface text-ink" aria-label="Přiblížit" onClick={() => zoomAt(1.25)}>
          <Icon name="plus" />
        </button>
        <button type="button" className="flex size-11 cursor-pointer items-center justify-center rounded-[10px] border border-border-strong bg-surface text-ink" aria-label="Oddálit" onClick={() => zoomAt(0.8)}>
          <Icon name="minus" />
        </button>
        <button type="button" className="flex size-11 cursor-pointer items-center justify-center rounded-[10px] border border-border-strong bg-surface text-ink" aria-label="Zobrazit celou zahradu" onClick={() => setView(null)}>
          <Icon name="locate" />
        </button>
      </div>
    </div>
  );
}
