"use client";

import { useActionState, useState } from "react";
import { Icon } from "@/components/icons";
import { passwordScore, STRENGTH_COLORS, STRENGTH_TEXTS } from "@/app/prihlaseni/validation";
import { updatePassword, type NewPasswordState } from "./actions";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState<NewPasswordState, FormData>(updatePassword, {});
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const score = passwordScore(password);
  const err = state.errors ?? {};

  return (
    <form action={action} noValidate className="flex flex-col gap-3.5">
      <div>
        <label htmlFor="np-password" className="field-label">
          Nové heslo
        </label>
        <div className="relative">
          <input
            id="np-password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Aspoň 8 znaků"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={err.password ? true : undefined}
            aria-describedby={err.password ? "np-password-err" : "np-strength"}
            className="input rounded-xl pr-14 text-base"
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Skrýt heslo" : "Zobrazit heslo"}
            aria-pressed={show}
            className="absolute top-0 right-0 flex h-12 w-12 cursor-pointer items-center justify-center rounded-r-xl border-0 bg-transparent text-muted"
          >
            <Icon name={show ? "eyeOff" : "eye"} size={20} />
          </button>
        </div>
        <div className="mt-2 flex flex-col gap-1.5">
          <div className="grid grid-cols-4 gap-1" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="h-[5px] rounded-[3px]" style={{ background: i < score ? STRENGTH_COLORS[Math.max(0, score - 1)] : "var(--color-border)" }} />
            ))}
          </div>
          <span id="np-strength" className="text-[13px] text-muted" aria-live="polite">
            {STRENGTH_TEXTS[password ? score : 0]}
          </span>
        </div>
        {err.password ? (
          <p id="np-password-err" className="field-error font-semibold">
            {err.password}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="np-confirm" className="field-label">
          Nové heslo znovu
        </label>
        <input
          id="np-confirm"
          name="confirm"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-invalid={err.confirm ? true : undefined}
          aria-describedby={err.confirm ? "np-confirm-err" : undefined}
          className="input rounded-xl text-base"
        />
        {err.confirm ? (
          <p id="np-confirm-err" className="field-error font-semibold">
            {err.confirm}
          </p>
        ) : null}
      </div>

      {state.message ? (
        <p role="alert" className="m-0 rounded-xl bg-warning-bg px-3.5 py-3 text-sm font-semibold text-danger">
          {state.message}
        </p>
      ) : null}

      <button type="submit" disabled={pending} className="btn btn-primary min-h-[52px] rounded-xl text-base font-extrabold">
        {pending ? "Ukládáme…" : "Uložit nové heslo"}
      </button>
    </form>
  );
}
