"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react";
import { Icon } from "@/components/icons";
import { lonLatToMerc, mercToLonLat, type LonLat, type P } from "../_lib/geo";

const WMS = "https://ags.cuzk.cz/arcgis1/services/ORTOFOTO/MapServer/WMSServer";
/** ČÚZK katastrální mapa (WMS) */
const KN_WMS = "https://services.cuzk.cz/wms/wms.asp";
/** Metres per pixel below which parcel boundaries are drawn (~ street level) */
const KN_MAX_MPP = 1.2;

export type MapShape = { id: string; rings: LonLat[][]; kind: "parcel" | "building" | "building-off" };

type View = { cx: number; cy: number; mpp: number };

/** Ortofoto ČR (ČÚZK WMS, EPSG:3857) with parcel / building outlines. Click picks a point. */
export function OrthoMap({ shapes, fit, onPick, busy }: { shapes: MapShape[]; fit: { key: string; rings: LonLat[][] } | null; onPick: (p: LonLat) => void; busy?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 640, h: 420 });
  const [view, setView] = useState<View>({ cx: lonLatToMerc([15.47, 49.8]).x, cy: lonLatToMerc([15.47, 49.8]).y, mpp: 2 });
  const [drag, setDrag] = useState<{ x: number; y: number; dx: number; dy: number; id: number } | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const scale = useSyncExternalStore(
    () => () => {},
    () => Math.min(2, window.devicePixelRatio || 1),
    () => 1,
  );
  const [fitSeen, setFitSeen] = useState<string | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const f = e.deltaY < 0 ? 1.25 : 0.8;
      setView((v) => ({ ...v, mpp: Math.min(40, Math.max(0.05, v.mpp / f)) }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fit the view when a new set of parcels arrives (state adjusted during render).
  if (fit && fit.rings.length && fit.key !== fitSeen) {
    const pts = fit.rings.flat().map(lonLatToMerc);
    const minX = Math.min(...pts.map((p) => p.x));
    const maxX = Math.max(...pts.map((p) => p.x));
    const minY = Math.min(...pts.map((p) => p.y));
    const maxY = Math.max(...pts.map((p) => p.y));
    const mpp = Math.max(0.08, Math.max((maxX - minX) / (size.w * 0.7), (maxY - minY) / (size.h * 0.7)));
    setFitSeen(fit.key);
    setView({ cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, mpp });
  }

  const bbox = [view.cx - (size.w / 2) * view.mpp, view.cy - (size.h / 2) * view.mpp, view.cx + (size.w / 2) * view.mpp, view.cy + (size.h / 2) * view.mpp];
  const url = `${WMS}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=0&STYLES=&CRS=EPSG:3857&BBOX=${bbox.map((n) => n.toFixed(2)).join(",")}&WIDTH=${Math.min(2048, Math.round(size.w * scale))}&HEIGHT=${Math.min(2048, Math.round(size.h * scale))}&FORMAT=image/jpeg`;

  // Cadastral map overlay (parcel boundaries + numbers, white "_i" variant for aerial photos).
  // Only when zoomed in enough for parcels to be readable.
  const showKn = view.mpp <= KN_MAX_MPP;
  const knUrl = `${KN_WMS}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=hranice_parcel_i,parcelni_cisla_i&STYLES=&CRS=EPSG:3857&BBOX=${bbox.map((n) => n.toFixed(2)).join(",")}&WIDTH=${Math.min(2048, Math.round(size.w * scale))}&HEIGHT=${Math.min(2048, Math.round(size.h * scale))}&FORMAT=image/png&TRANSPARENT=TRUE`;

  const toScreen = (p: P) => ({ x: (p.x - bbox[0]) / view.mpp, y: (bbox[3] - p.y) / view.mpp });
  const toMerc = (sx: number, sy: number): P => ({ x: bbox[0] + sx * view.mpp, y: bbox[3] - sy * view.mpp });

  const zoom = (f: number) => setView((v) => ({ ...v, mpp: Math.min(40, Math.max(0.05, v.mpp / f)) }));

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ x: e.clientX, y: e.clientY, dx: 0, dy: 0, id: e.pointerId });
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag || drag.id !== e.pointerId) return;
    setDrag({ ...drag, dx: e.clientX - drag.x, dy: e.clientY - drag.y });
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag || drag.id !== e.pointerId) return;
    const moved = Math.hypot(drag.dx, drag.dy) > 5;
    if (moved) setView((v) => ({ ...v, cx: v.cx - drag.dx * v.mpp, cy: v.cy + drag.dy * v.mpp }));
    else {
      const r = e.currentTarget.getBoundingClientRect();
      onPick(mercToLonLat(toMerc(e.clientX - r.left, e.clientY - r.top)));
    }
    setDrag(null);
  };

  const pan = (dx: number, dy: number) => setView((v) => ({ ...v, cx: v.cx + dx * size.w * 0.25 * v.mpp, cy: v.cy + dy * size.h * 0.25 * v.mpp }));
  const shift = drag ? `translate(${drag.dx}px, ${drag.dy}px)` : undefined;

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={wrap}
        className="relative h-[clamp(280px,50vh,460px)] cursor-crosshair overflow-hidden rounded-2xl border border-border bg-[#DDE6DD]"
        style={{ touchAction: "none" }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => setDrag(null)}
        aria-busy={busy}
        role="application"
        aria-label="Letecký snímek. Klepnutím přidáte nebo odeberete parcelu, tažením posunete mapu."
        tabIndex={0}
        onKeyDown={(e) => {
          const k: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
          if (k[e.key]) {
            e.preventDefault();
            pan(...k[e.key]);
          } else if (e.key === "+" || e.key === "=") zoom(1.25);
          else if (e.key === "-") zoom(0.8);
          else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onPick(mercToLonLat({ x: view.cx, y: view.cy }));
          }
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={url}
          src={url}
          alt=""
          draggable={false}
          onLoad={() => {
            setLoaded(url);
            setFailed(false);
          }}
          onError={() => setFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity"
          style={{ transform: shift, opacity: loaded === url ? 1 : 0.4 }}
        />
        {showKn ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={knUrl}
            src={knUrl}
            alt=""
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            style={{ transform: shift, filter: "drop-shadow(0 0 1px rgba(0,0,0,0.9))" }}
          />
        ) : null}
        <svg className="pointer-events-none absolute inset-0 h-full w-full" style={{ transform: shift }} aria-hidden="true">
          {shapes.map((s) =>
            s.rings.map((ring, i) => (
              <polygon
                key={`${s.id}-${i}`}
                points={ring
                  .map(lonLatToMerc)
                  .map(toScreen)
                  .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                  .join(" ")}
                fill={s.kind === "parcel" ? "rgba(93,187,99,0.22)" : s.kind === "building" ? "rgba(255,160,60,0.35)" : "rgba(255,255,255,0.1)"}
                stroke={s.kind === "parcel" ? "#7CFF84" : s.kind === "building" ? "#FFB35C" : "#ffffff"}
                strokeWidth={s.kind === "parcel" ? 3 : 2}
                strokeDasharray={s.kind === "parcel" ? undefined : "5 4"}
              />
            )),
          )}
          <circle cx={size.w / 2} cy={size.h / 2} r={4} fill="none" stroke="#fff" strokeWidth={1.5} />
        </svg>
        {failed ? (
          <p role="alert" className="absolute inset-x-3 top-3 m-0 rounded-lg bg-surface/90 px-3 py-2 text-sm text-danger">
            Letecký snímek se nepodařilo načíst. Hranice parcel se přesto zobrazí.
          </p>
        ) : null}
        <div className="absolute right-3 bottom-8 flex flex-col gap-1.5" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
          <button type="button" className="flex size-11 cursor-pointer items-center justify-center rounded-[10px] border border-border-strong bg-surface text-ink" aria-label="Přiblížit" onClick={() => zoom(1.4)}>
            <Icon name="plus" />
          </button>
          <button type="button" className="flex size-11 cursor-pointer items-center justify-center rounded-[10px] border border-border-strong bg-surface text-ink" aria-label="Oddálit" onClick={() => zoom(0.7)}>
            <Icon name="minus" />
          </button>
        </div>
        {!showKn ? (
          <p className="pointer-events-none absolute top-3 left-1/2 m-0 -translate-x-1/2 rounded-full bg-black/65 px-3 py-1.5 text-center text-[13px] font-semibold text-white">
            Přibližte mapu, zobrazí se hranice parcel
          </p>
        ) : null}
        <span className="pointer-events-none absolute right-0 bottom-0 rounded-tl-md bg-black/55 px-2 py-0.5 text-[11px] text-white">Ortofoto a katastrální mapa © ČÚZK, CC BY 4.0</span>
      </div>
      <p className="m-0 text-[13px] text-muted">Mapu posunete tažením nebo šipkami, Enter vybere parcelu uprostřed (bílý kroužek).</p>
    </div>
  );
}
