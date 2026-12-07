"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { Icon } from "@/components/icons";
import { Switch } from "@/components/ui-client";
import { deleteAccount, regenerateShare, setGardenShare } from "../actions";
import { SCard, smallBtn, Status } from "./bits";
import type { GardenInfo, SettingsProps } from "./SettingsView";
import { clearPageCache } from "./sw-client";

function ShareRow({ garden, showName, origin }: { garden: GardenInfo; showName: boolean; origin: string }) {
  const [token, setToken] = useState(garden.share_token);
  const [status, setStatus] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  const url = token ? `${origin}/sdileni/${token}` : "";

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      <Switch
        checked={Boolean(token)}
        disabled={pending}
        onChange={(on) =>
          start(async () => {
            setStatus(null);
            const r = await setGardenShare(garden.id, on);
            if ("error" in r) setStatus({ error: r.error });
            else setToken(r.token);
          })
        }
        label={showName ? `Sdílet zahradu ${garden.name} odkazem` : "Sdílet zahradu odkazem"}
        description="Kdo má odkaz, uvidí plán zahrady, ne váš deník"
      />
      {token ? (
        <div className="flex flex-wrap items-center gap-2 rounded-[10px] bg-surface-alt px-3 py-2.5 text-sm">
          <a href={url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-ink-soft">
            {url.replace(/^https?:\/\//, "")}
          </a>
          <button
            type="button"
            className="min-h-9 cursor-pointer rounded-lg border-0 bg-primary px-3 text-[13px] font-bold text-on-primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                setStatus({ ok: "Odkaz je zkopírovaný" });
              } catch {
                setStatus({ error: "Odkaz se nepodařilo zkopírovat, označte ho ručně." });
              }
            }}
          >
            Kopírovat
          </button>
          <button
            type="button"
            className="min-h-9 cursor-pointer rounded-lg border border-border-strong bg-surface px-3 text-[13px] font-bold text-ink"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await regenerateShare(garden.id);
                if ("error" in r) setStatus({ error: r.error });
                else {
                  setToken(r.token);
                  setStatus({ ok: "Nový odkaz je hotový, starý už nefunguje" });
                }
              })
            }
          >
            Nový odkaz
          </button>
        </div>
      ) : null}
      <Status state={status} />
    </div>
  );
}

export function DataSection({ gardens }: SettingsProps) {
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const [step, setStep] = useState<0 | 1>(0);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <>
      <SCard id="sd-h" title="Vaše data">
        <div className="flex flex-col gap-3">
          <p className="m-0 text-sm leading-normal text-ink-soft">Deník, plán zahrady i sklizeň patří vám. Kdykoli si je stáhněte.</p>
          <div className="flex flex-wrap gap-2.5">
            <a href="/nastaveni/export/tisk" target="_blank" rel="noreferrer" className={`${smallBtn} min-h-11 px-4`}>
              <Icon name="download" size={18} className="mr-1.5" />
              Stáhnout deník (PDF)
            </a>
            <a href="/api/export/vse" download className={`${smallBtn} min-h-11 px-4`}>
              <Icon name="download" size={18} className="mr-1.5" />
              Exportovat vše (CSV)
            </a>
          </div>
          <p className="m-0 text-[13px] text-muted">
            Jednotlivě: <a href="/api/export/denik" download>deník</a> · <a href="/api/export/ukoly" download>úkoly</a> · <a href="/api/export/vysadby" download>výsadby</a>. Soubory CSV otevřete v Excelu nebo Tabulkách Google.
          </p>
          {gardens.map((g) => (
            <ShareRow key={g.id} garden={g} showName={gardens.length > 1} origin={origin} />
          ))}
        </div>
      </SCard>

      <SCard id="sd2-h" title="Smazat účet" danger>
        <div className="flex flex-col gap-3">
          <p className="m-0 text-sm leading-normal text-ink-soft">Trvale smaže deník, plán zahrady, fotky a nastavení. Tuto akci nelze vrátit.</p>
          {step === 0 ? (
            <button type="button" className="btn btn-danger self-start text-sm" onClick={() => setStep(1)}>
              Smazat účet
            </button>
          ) : (
            <form
              role="alert"
              className="flex flex-col gap-2.5 rounded-xl bg-warning-bg p-3.5 text-warning-text"
              onSubmit={(e) => {
                e.preventDefault();
                setError(null);
                start(async () => {
                  clearPageCache();
                  const r = await deleteAccount(confirm);
                  if (r && "error" in r) setError(r.error);
                })
              }}
            >
              <strong className="text-[15px]">Opravdu chcete účet smazat?</strong>
              <span className="text-sm">
                Doporučujeme nejdřív <a href="/nastaveni/export/tisk" target="_blank" rel="noreferrer">stáhnout deník</a>.
              </span>
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                Pro potvrzení napište SMAZAT
                <input className="input max-w-[260px] font-normal" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" autoCapitalize="characters" />
              </label>
              {error ? <p className="field-error">{error}</p> : null}
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={pending || confirm !== "SMAZAT"}
                  className="btn border-0 bg-danger text-sm text-on-primary disabled:opacity-55"
                >
                  {pending ? "Mažu účet…" : "Ano, smazat trvale"}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary text-sm"
                  onClick={() => {
                    setStep(0);
                    setConfirm("");
                    setError(null);
                  }}
                >
                  Ponechat účet
                </button>
              </div>
            </form>
          )}
        </div>
      </SCard>
    </>
  );
}
