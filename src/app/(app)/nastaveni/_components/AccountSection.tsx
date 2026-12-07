"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { changeEmail, changePassword, revokeSession, signOutEverywhere, unlinkGoogle } from "../actions";
import { SCard, smallBtn, Status } from "./bits";
import { SignOutButton, type SettingsProps } from "./SettingsView";
import { clearPageCache } from "./sw-client";

type St = { ok?: string; error?: string } | null;
const toSt = (r: { ok: true; message?: string } | { error: string }, okText: string): St => ("error" in r ? { error: r.error } : { ok: r.message ?? okText });

export function AccountSection({ email, newEmail, googleEmail, hasPassword, sessions }: SettingsProps) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [openForm, setOpenForm] = useState<"email" | "password" | null>(null);
  const [emailValue, setEmailValue] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [loginStatus, setLoginStatus] = useState<St>(null);
  const [devStatus, setDevStatus] = useState<St>(null);

  return (
    <>
      <SCard id="sa-h" title="Přihlášení">
        <div className="flex flex-col gap-3.5">
          {googleEmail ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3.5">
                <span className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-border">
                    <Icon name="google" size={20} />
                  </span>
                  <span className="flex flex-col">
                    <strong className="text-[15px]">Účet Google</strong>
                    <span className="text-[13px] text-muted">Propojeno · {googleEmail}</span>
                  </span>
                </span>
                <button
                  type="button"
                  className={smallBtn}
                  disabled={!hasPassword || pending}
                  onClick={() => start(async () => {
                    const r = await unlinkGoogle();
                    setLoginStatus(toSt(r, "Odpojeno"));
                    router.refresh();
                  })}
                >
                  Odpojit
                </button>
              </div>
              {!hasPassword ? <span className="-mt-1.5 text-[13px] text-muted">Účet Google můžete odpojit, až si nastavíte heslo. Jinak byste se nemohli přihlásit.</span> : null}
            </>
          ) : null}

          <div className="flex flex-col gap-3 rounded-xl border border-border p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="flex flex-col">
                <strong className="text-[15px]">E-mail</strong>
                <span className="text-[13px] text-muted">
                  {email}
                  {newEmail ? ` · čeká na potvrzení ${newEmail}` : ""}
                </span>
              </span>
              <button type="button" className={smallBtn} aria-expanded={openForm === "email"} onClick={() => setOpenForm(openForm === "email" ? null : "email")}>
                Změnit e-mail
              </button>
            </div>
            {openForm === "email" ? (
              <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  start(async () => {
                    const r = await changeEmail(emailValue);
                    setLoginStatus(toSt(r, "Odesláno"));
                    if (!("error" in r)) setOpenForm(null);
                  });
                }}
              >
                <label className="flex min-w-[220px] flex-1 flex-col gap-1.5 text-sm font-semibold">
                  Nový e-mail
                  <input className="input font-normal" type="email" autoComplete="email" required value={emailValue} onChange={(e) => setEmailValue(e.target.value)} />
                </label>
                <button type="submit" className="btn btn-primary" disabled={pending}>
                  Poslat potvrzení
                </button>
              </form>
            ) : null}
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-border p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="flex flex-col">
                <strong className="text-[15px]">Heslo</strong>
                <span className="text-[13px] text-muted">{hasPassword ? "Nastavené" : "Zatím nemáte, přihlašujete se přes Google"}</span>
              </span>
              <button type="button" className={smallBtn} aria-expanded={openForm === "password"} onClick={() => setOpenForm(openForm === "password" ? null : "password")}>
                {hasPassword ? "Změnit heslo" : "Nastavit heslo"}
              </button>
            </div>
            {openForm === "password" ? (
              <form
                className="grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  start(async () => {
                    const r = await changePassword(pw, pw2);
                    setLoginStatus(toSt(r, "Uloženo"));
                    if (!("error" in r)) {
                      setOpenForm(null);
                      setPw("");
                      setPw2("");
                      router.refresh();
                    }
                  });
                }}
              >
                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  Nové heslo
                  <input className="input font-normal" type="password" autoComplete="new-password" minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  Heslo znovu
                  <input className="input font-normal" type="password" autoComplete="new-password" minLength={8} required value={pw2} onChange={(e) => setPw2(e.target.value)} />
                </label>
                <button type="submit" className="btn btn-primary" disabled={pending}>
                  Uložit heslo
                </button>
              </form>
            ) : null}
          </div>
          <Status state={loginStatus} />
        </div>
      </SCard>

      <SCard id="sa2-h" title="Přihlášená zařízení">
        {sessions.length ? (
          <ul className="m-0 list-none p-0">
            {sessions.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 border-b border-border py-3">
                <span className="flex min-w-0 flex-col">
                  <strong className="text-[15px]">{d.name}</strong>
                  <span className="text-[13px] text-muted">{d.meta}</span>
                </span>
                {d.current ? (
                  <span className="shrink-0 text-[13px] font-bold text-primary-dark">Toto zařízení</span>
                ) : (
                  <button
                    type="button"
                    className={`${smallBtn} text-ink`}
                    disabled={pending}
                    aria-label={`Odhlásit zařízení ${d.name}`}
                    onClick={() => start(async () => {
                      const r = await revokeSession(d.id);
                      setDevStatus(toSt(r, "Zařízení je odhlášené"));
                      router.refresh();
                    })}
                  >
                    Odhlásit
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-muted">Seznam zařízení se nepodařilo načíst.</p>
        )}
        <div className="mt-2">
          <Status state={devStatus} />
        </div>
        <div className="mt-3.5 flex flex-wrap gap-2">
          <SignOutButton className="btn btn-secondary text-sm" />
          <form action={signOutEverywhere} onSubmit={() => clearPageCache()}>
            <button type="submit" className="btn btn-ghost text-sm">
              Odhlásit všude
            </button>
          </form>
        </div>
      </SCard>
    </>
  );
}
