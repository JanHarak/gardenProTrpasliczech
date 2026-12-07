"use client";

import { useActionState, useId } from "react";
import { signInWithGoogle, type GoogleState } from "@/app/prihlaseni/actions";

/** Official multi-colour Google "G" (Google Identity branding guidelines). */
export function GoogleLogo({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * "Pokračovat přes Google" following Google's branding rules: light theme
 * button (white fill, #747775 border, #1F1F1F text), standard G logo on the
 * left, unchanged colours. Runs a server action that starts Supabase OAuth;
 * if the provider is not enabled yet, a friendly error is shown below.
 */
export function GoogleButton({
  label = "Pokračovat přes Google",
  next,
  size = "lg",
  fullWidth = false,
  inverse = false,
  className = "",
}: {
  label?: string;
  next?: string;
  size?: "md" | "lg";
  fullWidth?: boolean;
  /** On a green background: error text in white */
  inverse?: boolean;
  className?: string;
}) {
  const [state, action, pending] = useActionState<GoogleState, FormData>(signInWithGoogle, {});
  const errorId = useId();
  return (
    <form action={action} className={`flex flex-col gap-2 ${fullWidth ? "w-full" : ""} ${className}`}>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <button
        type="submit"
        disabled={pending}
        aria-describedby={state.error ? errorId : undefined}
        className={`inline-flex cursor-pointer items-center justify-center gap-3 rounded-xl border border-[#747775] bg-white px-5 text-[#1F1F1F] transition-colors hover:bg-[#F8FAFF] disabled:cursor-wait disabled:opacity-70 ${
          size === "lg" ? "min-h-[52px] text-base" : "min-h-11 text-[15px]"
        } ${fullWidth ? "w-full" : ""}`}
        style={{ fontFamily: "Roboto, var(--font-sans)", fontWeight: 500 }}
      >
        <GoogleLogo />
        <span>{pending ? "Přesměrováváme na Google…" : label}</span>
      </button>
      {state.error ? (
        <p id={errorId} role="alert" className={`m-0 max-w-[46ch] text-[13px] font-semibold ${inverse ? "text-white" : "text-danger"}`}>
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
