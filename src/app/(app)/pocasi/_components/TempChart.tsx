import type { HourlyWeather } from "@/lib/weather";
import { WEEKDAYS_SHORT, parseISO } from "@/lib/dates";
import { deg, num1 } from "../_lib/format";

/**
 * 48-hour chart (design A-pocasi): temperature line, precipitation bars,
 * hours below zero highlighted, 0 °C dashed line and the minimum labelled.
 */
export function TempChart({ hours }: { hours: HourlyWeather[] }) {
  if (hours.length < 2) return <p className="m-0 text-sm text-muted">Hodinová předpověď není k dispozici.</p>;
  const n = hours.length;
  const temps = hours.map((h) => h.temp);
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const lo = Math.min(Math.floor(minT) - 1, maxT > 0 && minT < 2 ? -1 : Infinity);
  const hi = Math.max(Math.ceil(maxT) + 1, lo + 4);
  const X = (i: number) => 40 + i * (590 / (n - 1));
  const Y = (t: number) => 20 + ((hi - t) / (hi - lo)) * 160;
  const pts = temps.map((t, i) => `${X(i).toFixed(1)},${Y(t).toFixed(1)}`).join(" ");
  const mi = temps.indexOf(minT);
  const step = 590 / (n - 1);

  const bands: { x: number; w: number }[] = [];
  let start = -1;
  temps.forEach((t, i) => {
    if (t < 0 && start < 0) start = i;
    if ((t >= 0 || i === n - 1) && start >= 0) {
      bands.push({ x: X(start) - step / 2, w: X(i) - X(start) + (t >= 0 ? 0 : step) });
      start = -1;
    }
  });

  const maxRain = Math.max(1, ...hours.map((h) => h.precipitation));
  const rain = hours.map((h, i) => ({ i, v: h.precipitation })).filter((r) => r.v >= 0.05);
  const totalRain = hours.reduce((s, h) => s + h.precipitation, 0);

  const showZero = lo < 0 && hi > 0;
  const ticks = [hi - 1, Math.round((hi + lo) / 2), lo + 1].filter((v, i, a) => v !== 0 && a.indexOf(v) === i);
  const xTicks = hours
    .map((h, i) => ({ i, hour: Number(h.time.slice(11, 13)), date: h.time.slice(0, 10) }))
    .filter((x) => x.hour % 6 === 0);

  const label = `Teplota v příštích 48 hodinách od ${deg(minT)} do ${deg(maxT)} °C${minT < 0 ? ", v noci pod nulou" : ""}. Srážky celkem ${num1(totalRain)} mm.`;

  return (
    <svg viewBox="0 0 640 220" role="img" aria-label={label} className="h-auto w-full">
      {bands.map((b, i) => (
        <rect key={i} x={Math.max(40, b.x)} y={20} width={Math.max(0, Math.min(630, b.x + b.w) - Math.max(40, b.x))} height={160} fill="var(--type-care-bg)" />
      ))}
      {ticks.map((t) => (
        <g key={t}>
          <line x1={40} x2={630} y1={Y(t)} y2={Y(t)} stroke="var(--color-border)" />
          <text x={34} y={Y(t) + 4} textAnchor="end" fontSize={11} fill="var(--color-muted)">
            {deg(t)}°
          </text>
        </g>
      ))}
      {showZero ? (
        <g>
          <line x1={40} x2={630} y1={Y(0)} y2={Y(0)} stroke="var(--color-frost)" strokeWidth={1} strokeDasharray="4 4" />
          <text x={34} y={Y(0) + 4} textAnchor="end" fontSize={11} fill="var(--color-frost)">
            0 °C
          </text>
        </g>
      ) : null}
      {rain.map((r) => {
        const h = Math.max(2, (r.v / maxRain) * 60);
        return <rect key={r.i} x={X(r.i) - 4.5} y={180 - h} width={9} height={h} rx={2} fill="#9CC3E8" />;
      })}
      <polyline points={pts} fill="none" stroke="var(--color-primary)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={X(mi)} cy={Y(minT)} r={5} fill="var(--color-frost)" />
      <text x={X(mi)} y={Math.min(196, Y(minT) + 20)} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--color-frost)">
        {deg(minT)} °C
      </text>
      {xTicks.map((t) => (
        <text key={t.i} x={X(t.i)} y={204} textAnchor="middle" fontSize={11} fill="var(--color-muted)">
          {t.hour === 0 ? `${WEEKDAYS_SHORT[parseISO(t.date).getDay()]} ` : ""}
          {t.hour}:00
        </text>
      ))}
    </svg>
  );
}
