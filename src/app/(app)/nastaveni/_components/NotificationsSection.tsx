"use client";

import { useEffect, useState, useTransition } from "react";
import { Switch } from "@/components/ui-client";
import { sendTestPush, subscribePush, unsubscribePush } from "@/lib/push/actions";
import type { Preferences } from "@/lib/types";
import { savePreferences } from "../actions";
import { PillGroup, SCard, smallBtn, Status } from "./bits";
import type { SettingsProps } from "./SettingsView";
import { pushSupported, swRegistration, urlBase64ToUint8Array } from "./sw-client";

type BoolKey = "notify_frost" | "notify_drought" | "notify_storm" | "notify_tasks" | "notify_nameday" | "channel_push" | "channel_email" | "quiet_hours_enabled";

const TYPES: { key: BoolKey; label: string; hint: string }[] = [
  { key: "notify_frost", label: "Mráz a přízemní mrazíky", hint: "Večer předem, abyste stihli zakrýt rostliny" },
  { key: "notify_drought", label: "Sucho a zálivka", hint: "Když delší dobu neprší nebo je vedro" },
  { key: "notify_storm", label: "Bouřky a krupobití", hint: "Výstraha podle předpovědi" },
  { key: "notify_tasks", label: "Doporučené úkoly", hint: "Souhrn prací na každý den" },
  { key: "notify_nameday", label: "Svátek a datum", hint: "Kdo má dnes svátek" },
];

const hhmm = (t: string) => t.slice(0, 5);
const HOURS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`);
const label = (t: string) => `${Number(t.slice(0, 2))}:${t.slice(3, 5)}`;

type DeviceState = "unknown" | "unsupported" | "denied" | "off" | "on";

export function NotificationsSection({ prefs: initial, pushEndpoints, vapidKey }: SettingsProps) {
  const [prefs, setPrefs] = useState<Preferences>({ ...initial, digest_time: hhmm(initial.digest_time), quiet_from: hhmm(initial.quiet_from), quiet_to: hhmm(initial.quiet_to) });
  const [status, setStatus] = useState<{ ok?: string; error?: string } | null>(null);
  const [device, setDevice] = useState<DeviceState>("unknown");
  const [deviceStatus, setDeviceStatus] = useState<{ ok?: string; error?: string } | null>(null);
  const [busy, startBusy] = useTransition();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!pushSupported()) return setDevice("unsupported");
      if (Notification.permission === "denied") return setDevice("denied");
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (!cancelled) setDevice(sub && pushEndpoints.includes(sub.endpoint) ? "on" : "off");
    })().catch(() => setDevice("off"));
    return () => {
      cancelled = true;
    };
  }, [pushEndpoints]);

  async function update(patch: Partial<Preferences>) {
    const prev = prefs;
    setPrefs({ ...prefs, ...patch });
    setStatus(null);
    const r = await savePreferences(patch);
    if ("error" in r) {
      setPrefs(prev);
      setStatus({ error: r.error });
    } else setStatus({ ok: "Uloženo" });
  }

  const enableDevice = () =>
    startBusy(async () => {
      setDeviceStatus(null);
      try {
        if (!vapidKey) throw new Error("Oznámení zatím nejsou na serveru nastavená.");
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setDevice(permission === "denied" ? "denied" : "off");
          return;
        }
        const reg = await swRegistration();
        const existing = await reg.pushManager.getSubscription();
        const sub = existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidKey) }));
        const r = await subscribePush(sub.toJSON());
        if ("error" in r) throw new Error(r.error);
        setDevice("on");
        setPrefs((p) => ({ ...p, channel_push: true }));
        setDeviceStatus({ ok: "Oznámení jsou na tomto zařízení zapnutá" });
      } catch (err) {
        setDeviceStatus({ error: err instanceof Error && err.message ? err.message : "Oznámení se nepodařilo zapnout." });
      }
    });

  const disableDevice = () =>
    startBusy(async () => {
      setDeviceStatus(null);
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await unsubscribePush(sub.endpoint);
        await sub.unsubscribe().catch(() => undefined);
      }
      setDevice("off");
      setDeviceStatus({ ok: "Oznámení jsou na tomto zařízení vypnutá" });
    });

  const test = () =>
    startBusy(async () => {
      const r = await sendTestPush();
      setDeviceStatus("error" in r ? { error: r.error } : { ok: "Zkušební oznámení je na cestě" });
    });

  const bool = (k: BoolKey) => Boolean(prefs[k]);

  return (
    <>
      <SCard id="su-h" title="Na co upozorňovat">
        {TYPES.map((t, i) => (
          <div key={t.key} className={`py-1.5 ${i < TYPES.length - 1 ? "border-b border-border" : ""}`}>
            <Switch checked={bool(t.key)} onChange={(v) => update({ [t.key]: v })} label={t.label} description={t.hint} />
          </div>
        ))}
      </SCard>

      <SCard id="su2-h" title="Jak a kdy">
        <div className="border-b border-border py-1.5">
          <Switch checked={bool("channel_push")} onChange={(v) => update({ channel_push: v })} label="Oznámení v telefonu" description="Web Push z aplikace nainstalované na ploše nebo z prohlížeče" />
        </div>
        <div className="flex flex-col gap-2 border-b border-border py-3">
          <span className="text-sm text-muted">
            {device === "unsupported"
              ? "Tento prohlížeč oznámení nepodporuje. Na iPhonu nejdřív přidejte aplikaci na plochu."
              : device === "denied"
                ? "Oznámení jsou v prohlížeči zablokovaná. Povolte je v nastavení webu."
                : device === "on"
                  ? "Na tomto zařízení oznámení dostáváte."
                  : device === "off"
                    ? "Na tomto zařízení oznámení zatím nedostáváte."
                    : "Zjišťuji stav oznámení…"}
          </span>
          <div className="flex flex-wrap gap-2">
            {device === "off" ? (
              <button type="button" className={smallBtn} disabled={busy} onClick={enableDevice}>
                Zapnout na tomto zařízení
              </button>
            ) : null}
            {device === "on" ? (
              <>
                <button type="button" className={smallBtn} disabled={busy} onClick={test}>
                  Poslat zkušební oznámení
                </button>
                <button type="button" className={smallBtn} disabled={busy} onClick={disableDevice}>
                  Vypnout na tomto zařízení
                </button>
              </>
            ) : null}
          </div>
          <Status state={deviceStatus} />
        </div>
        <div className="border-b border-border py-1.5">
          <Switch checked={bool("channel_email")} onChange={(v) => update({ channel_email: v })} label="E-mail" description="Týdenní přehled každé pondělí" />
        </div>
        <div className="py-1.5">
          <Switch
            checked={bool("quiet_hours_enabled")}
            onChange={(v) => update({ quiet_hours_enabled: v })}
            label={`Tiché hodiny ${label(prefs.quiet_from)} až ${label(prefs.quiet_to)}`}
            description="Kromě varování před mrazem"
          />
        </div>
        {prefs.quiet_hours_enabled ? (
          <div className="flex flex-wrap gap-3 pb-2">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Od
              <select className="input min-w-[120px] font-normal" value={prefs.quiet_from} onChange={(e) => update({ quiet_from: e.target.value })}>
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {label(h)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Do
              <select className="input min-w-[120px] font-normal" value={prefs.quiet_to} onChange={(e) => update({ quiet_to: e.target.value })}>
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {label(h)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : null}
        <div className="flex flex-col gap-2 border-t border-border pt-3.5">
          <span className="text-sm font-semibold">Denní souhrn v</span>
          <PillGroup
            label="Čas souhrnu"
            square
            value={prefs.digest_time}
            options={[...new Set(["06:00", "07:00", "08:00", "18:00", prefs.digest_time])].sort().map((t) => ({ value: t, label: label(t) }))}
            onChange={(v) => update({ digest_time: v })}
          />
        </div>
        <div className="mt-3">
          <Status state={status} />
        </div>
      </SCard>
    </>
  );
}
