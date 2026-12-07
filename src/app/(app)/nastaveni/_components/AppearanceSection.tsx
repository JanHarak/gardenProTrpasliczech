"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { savePreferences, setAppearance } from "../actions";
import { SCard, SegRadio, Status } from "./bits";
import type { SettingsProps } from "./SettingsView";

type Theme = "light" | "dark" | "system";
type Font = "normal" | "large" | "xlarge";

/** Apply instantly on <html>; the server action stores preferences + cookies for the next first paint. */
function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
}
function applyFont(font: Font) {
  const root = document.documentElement;
  if (font === "normal") delete root.dataset.font;
  else root.dataset.font = font;
}

export function AppearanceSection({ prefs }: SettingsProps) {
  const router = useRouter();
  const [theme, setTheme] = useState<Theme>(prefs.theme);
  const [font, setFont] = useState<Font>((["normal", "large", "xlarge"].includes(prefs.font_size) ? prefs.font_size : "normal") as Font);
  const [unit, setUnit] = useState<"C" | "F">(prefs.temp_unit === "F" ? "F" : "C");
  const [week, setWeek] = useState<"1" | "0">(prefs.week_start === 0 ? "0" : "1");
  const [status, setStatus] = useState<{ ok?: string; error?: string } | null>(null);
  const [, start] = useTransition();

  const done = (r: { ok: true } | { error: string }) => {
    setStatus("error" in r ? { error: r.error } : { ok: "Uloženo" });
    if (!("error" in r)) router.refresh();
  };

  return (
    <SCard id="sv-h" title="Vzhled a jednotky">
      <div className="flex flex-col gap-[18px]">
        <SegRadio<Theme>
          label="Motiv"
          value={theme}
          options={[
            { value: "light", label: "Světlý" },
            { value: "dark", label: "Tmavý" },
            { value: "system", label: "Podle systému" },
          ]}
          onChange={(v) => {
            setTheme(v);
            applyTheme(v);
            start(async () => done(await setAppearance({ theme: v })));
          }}
        />
        <SegRadio<Font>
          label="Velikost písma"
          value={font}
          options={[
            { value: "normal", label: "Normální" },
            { value: "large", label: "Větší" },
            { value: "xlarge", label: "Největší" },
          ]}
          onChange={(v) => {
            setFont(v);
            applyFont(v);
            start(async () => done(await setAppearance({ font_size: v })));
          }}
        />
        <SegRadio<"C" | "F">
          label="Teplota"
          value={unit}
          options={[
            { value: "C", label: "°C" },
            { value: "F", label: "°F" },
          ]}
          onChange={(v) => {
            setUnit(v);
            start(async () => done(await savePreferences({ temp_unit: v })));
          }}
        />
        <SegRadio<"1" | "0">
          label="Týden začíná v"
          value={week}
          options={[
            { value: "1", label: "Pondělí" },
            { value: "0", label: "Neděli" },
          ]}
          onChange={(v) => {
            setWeek(v);
            start(async () => done(await savePreferences({ week_start: v === "1" ? 1 : 0 })));
          }}
        />
        <Status state={status} />
      </div>
    </SCard>
  );
}
