"use client";

import Link from "next/link";
import { useActionState, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { Icon } from "@/components/icons";
import { requestPasswordReset, signIn, signUp, type AuthState } from "./actions";
import {
  hasErrors,
  passwordScore,
  STRENGTH_COLORS,
  STRENGTH_TEXTS,
  validateLogin,
  validateRegister,
  validateReset,
  type AuthField,
  type FieldErrors,
} from "./validation";

export type AuthView = "login" | "register" | "reset";

const TITLES: Record<AuthView, [string, string]> = {
  login: ["Vítejte zpět", "Přihlaste se ke své zahradě."],
  register: ["Vytvořte si účet", "Váš zahrádkářský deník začíná tady."],
  reset: ["Obnova hesla", "Pošleme vám odkaz pro nastavení nového hesla."],
};

/** Tabs Přihlásit se / Registrovat + the password reset state. Remounted (key) to clear finished states. */
export function AuthPanel(props: { initialView: AuthView; next: string; notice?: string }) {
  const [round, setRound] = useState(0);
  const [view, setView] = useState<AuthView>(props.initialView);
  return (
    <AuthForms
      key={round}
      view={view}
      setView={setView}
      next={props.next}
      notice={round === 0 ? props.notice : undefined}
      restart={(v) => {
        setView(v);
        setRound((r) => r + 1);
      }}
    />
  );
}

function AuthForms({
  view,
  setView,
  next,
  notice,
  restart,
}: {
  view: AuthView;
  setView: (v: AuthView) => void;
  next: string;
  notice?: string;
  restart: (v: AuthView) => void;
}) {
  const uid = useId();
  const [loginState, loginAction, loginPending] = useActionState<AuthState, FormData>(signIn, {});
  const [regState, regAction, regPending] = useActionState<AuthState, FormData>(signUp, {});
  const [resetState, resetAction, resetPending] = useActionState<AuthState, FormData>(requestPasswordReset, {});

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agree, setAgree] = useState(false);
  const [remember, setRemember] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const formRef = useRef<HTMLFormElement>(null);

  const state = view === "login" ? loginState : view === "register" ? regState : resetState;
  const pending = view === "login" ? loginPending : view === "register" ? regPending : resetPending;
  const action = view === "login" ? loginAction : view === "register" ? regAction : resetAction;
  const errors: FieldErrors = { ...(state.errors ?? {}), ...clientErrors };

  const switchTo = (v: AuthView) => {
    setClientErrors({});
    setView(v);
  };

  // Finished states: e-mail confirmation sent / reset link sent
  const done = view === "register" && regState.done ? regState : view === "reset" && resetState.done ? resetState : null;
  if (done) {
    const isReset = done.done === "resetSent";
    return (
      <div className="flex flex-col items-start gap-[18px]" aria-live="polite">
        <span className="flex size-16 items-center justify-center rounded-full bg-primary-tint text-primary">
          <Icon name={isReset ? "mail" : "check"} size={32} strokeWidth={2.5} />
        </span>
        <h1 className="m-0 text-[30px] font-extrabold tracking-[-0.02em]">{isReset ? "Zkontrolujte e-mail" : "Potvrďte svůj e-mail"}</h1>
        <p className="m-0 text-base leading-relaxed text-ink-soft">
          {isReset ? (
            <>
              Pokud k adrese <strong>{done.email}</strong> existuje účet, poslali jsme na ni odkaz pro nastavení nového hesla.
            </>
          ) : (
            <>
              Účet je skoro připravený. Na adresu <strong>{done.email}</strong> jsme poslali odkaz pro potvrzení. Po kliknutí na něj vás ve čtyřech krocích provedeme nastavením zahrady.
            </>
          )}
        </p>
        <p className="m-0 text-sm text-muted">E-mail nedorazil? Podívejte se i do složky s hromadnou poštou nebo spamem.</p>
        {isReset ? (
          <Link href="/" className="btn btn-primary min-h-[52px] rounded-xl px-6 text-base font-extrabold">
            Otevřít úvod
          </Link>
        ) : null}
        <button type="button" onClick={() => restart("login")} className="btn btn-ghost min-h-11 px-0">
          Zpět na přihlášení
        </button>
      </div>
    );
  }

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    const errs =
      view === "login" ? validateLogin({ email, password }) : view === "register" ? validateRegister({ name, email, password, agree }) : validateReset({ email });
    setClientErrors(errs);
    if (hasErrors(errs)) {
      e.preventDefault();
      const firstKey = (["name", "email", "password", "agree"] as AuthField[]).find((k) => errs[k]);
      if (firstKey) formRef.current?.querySelector<HTMLElement>(`[name="${firstKey}"]`)?.focus();
    }
  };

  const fieldProps = (key: AuthField) => ({
    id: `${uid}-${key}`,
    name: key,
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `${uid}-${key}-err` : undefined,
  });
  const fieldError = (k: AuthField) =>
    errors[k] ? (
      <p id={`${uid}-${k}-err`} className="field-error font-semibold">
        {errors[k]}
      </p>
    ) : null;

  const score = passwordScore(password);
  const [title, subtitle] = TITLES[view];
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const target = view === "register" ? "login" : "register";
      switchTo(target);
      document.getElementById(`${uid}-tab-${target}`)?.focus();
    }
  };
  const tabOn = (on: boolean) => (on ? "bg-surface shadow-[0_1px_3px_rgba(23,37,26,0.12)]" : "bg-transparent");

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 text-[clamp(28px,4vw,32px)] font-extrabold tracking-[-0.02em]">{title}</h1>
        <p className="m-0 text-base text-muted">{subtitle}</p>
      </div>

      {notice ? (
        <div role="alert" className="flex items-start gap-3 rounded-[14px] border border-warning-border bg-warning-bg px-4 py-3 text-sm text-warning-text">
          <Icon name="info" size={20} className="mt-px shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      <div role="tablist" aria-label="Přihlášení nebo registrace" className="grid grid-cols-2 rounded-xl bg-segment p-1">
        {(
          [
            ["login", "Přihlásit se"],
            ["register", "Registrovat"],
          ] as const
        ).map(([v, label]) => {
          const selected = v === "login" ? view !== "register" : view === "register";
          return (
            <button
              key={v}
              id={`${uid}-tab-${v}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${uid}-panel`}
              tabIndex={selected ? 0 : -1}
              onKeyDown={onTabKey}
              onClick={() => switchTo(v)}
              className={`min-h-11 cursor-pointer rounded-[9px] border-0 text-[15px] font-bold text-ink ${tabOn(selected)}`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${view === "register" ? "register" : "login"}`} className="flex flex-col gap-5">
        {view !== "reset" ? (
          <>
            <GoogleButton label={view === "register" ? "Registrovat přes Google" : "Přihlásit přes Google"} next={next || undefined} fullWidth />
            <div className="flex items-center gap-3 text-[13px] text-muted">
              <span className="h-px flex-1 bg-border" />
              nebo e-mailem
              <span className="h-px flex-1 bg-border" />
            </div>
          </>
        ) : null}

        <form ref={formRef} action={action} onSubmit={onSubmit} noValidate className="flex flex-col gap-3.5">
          <input type="hidden" name="next" value={next} />

          {view === "register" ? (
            <div>
              <label htmlFor={`${uid}-name`} className="field-label">
                Jméno
              </label>
              <input {...fieldProps("name")} type="text" autoComplete="given-name" placeholder="Jana" value={name} onChange={(e) => setName(e.target.value)} className="input rounded-xl text-base" />
              {fieldError("name")}
            </div>
          ) : null}

          <div>
            <label htmlFor={`${uid}-email`} className="field-label">
              E-mail
            </label>
            <input
              {...fieldProps("email")}
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="jana@email.cz"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input rounded-xl text-base"
            />
            {fieldError("email")}
          </div>

          {view !== "reset" ? (
            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor={`${uid}-password`} className="field-label">
                  Heslo
                </label>
                {view === "login" ? (
                  <button type="button" onClick={() => switchTo("reset")} className="-my-2 min-h-11 cursor-pointer border-0 bg-transparent p-0 text-sm font-semibold text-primary hover:text-primary-dark">
                    Zapomenuté heslo?
                  </button>
                ) : null}
              </div>
              <div className="relative">
                <input
                  {...fieldProps("password")}
                  type={showPw ? "text" : "password"}
                  autoComplete={view === "register" ? "new-password" : "current-password"}
                  placeholder={view === "register" ? "Aspoň 8 znaků" : "Vaše heslo"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input rounded-xl pr-14 text-base"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? "Skrýt heslo" : "Zobrazit heslo"}
                  aria-pressed={showPw}
                  className="absolute top-0 right-0 flex h-12 w-12 cursor-pointer items-center justify-center rounded-r-xl border-0 bg-transparent text-muted"
                >
                  <Icon name={showPw ? "eyeOff" : "eye"} size={20} />
                </button>
              </div>
              {view === "register" ? (
                <div className="mt-2 flex flex-col gap-1.5">
                  <div className="grid grid-cols-4 gap-1" aria-hidden="true">
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} className="h-[5px] rounded-[3px]" style={{ background: i < score ? STRENGTH_COLORS[Math.max(0, score - 1)] : "var(--color-border)" }} />
                    ))}
                  </div>
                  <span className="text-[13px] text-muted" aria-live="polite">
                    {STRENGTH_TEXTS[password ? score : 0]}
                  </span>
                </div>
              ) : null}
              {fieldError("password")}
            </div>
          ) : null}

          {view === "register" ? (
            <div>
              <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-[1.45] text-ink-soft">
                <input
                  {...fieldProps("agree")}
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => setAgree(e.target.checked)}
                  className="mt-px size-5 shrink-0 accent-primary"
                />
                <span>
                  Souhlasím s{" "}
                  <Link href="/podminky" target="_blank">
                    podmínkami užívání
                  </Link>{" "}
                  a{" "}
                  <Link href="/ochrana-udaju" target="_blank">
                    zpracováním osobních údajů
                  </Link>
                  .
                </span>
              </label>
              {fieldError("agree")}
            </div>
          ) : null}

          {view === "login" ? (
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-ink-soft">
              <input type="checkbox" name="remember" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-5 accent-primary" />
              Zůstat přihlášen
            </label>
          ) : null}

          {state.message ? (
            <p role="alert" className="m-0 rounded-xl bg-warning-bg px-3.5 py-3 text-sm font-semibold text-danger">
              {state.message}
            </p>
          ) : null}

          <button type="submit" disabled={pending} className="btn btn-primary min-h-[52px] rounded-xl text-base font-extrabold">
            {pending ? "Chvilku…" : view === "register" ? "Vytvořit účet" : view === "reset" ? "Poslat odkaz" : "Přihlásit se"}
          </button>

          {view === "reset" ? (
            <button type="button" onClick={() => switchTo("login")} className="btn btn-ghost min-h-11 text-[15px] font-semibold">
              Zpět na přihlášení
            </button>
          ) : null}
        </form>
      </div>
    </>
  );
}
