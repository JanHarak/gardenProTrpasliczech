"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { addTipAsTask, markTipTried, setTipSaved } from "../actions";

/** Bookmark toggle. variant "icon": 40 px round button on cards; "full": outlined button with label. */
export function SaveTipButton({ tipId, title, saved, variant = "icon" }: { tipId: string; title: string; saved: boolean; variant?: "icon" | "full" }) {
  const [opt, setOpt] = useOptimistic(saved);
  const [, start] = useTransition();
  const [err, setErr] = useState(false);
  const label = opt ? "Uloženo" : "Uložit";
  const click = () =>
    start(async () => {
      setErr(false);
      setOpt(!opt);
      const r = await setTipSaved(tipId, !opt);
      if ("error" in r) setErr(true);
    });
  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={click}
        aria-pressed={opt}
        aria-label={`${opt ? "Odebrat z uložených" : "Uložit"}: ${title}`}
        title={err ? "Uložení se nepodařilo" : undefined}
        className="flex size-11 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-primary hover:bg-surface-alt"
      >
        <Icon name="bookmark" size={20} fill={opt ? "currentColor" : "none"} />
      </button>
    );
  }
  return (
    <button type="button" onClick={click} aria-pressed={opt} className="btn btn-secondary w-full font-semibold">
      <Icon name="bookmark" size={18} className="text-primary" fill={opt ? "currentColor" : "none"} />
      {err ? "Uložení se nepodařilo" : label}
    </button>
  );
}

/** "Přidat jako úkol" + "Vyzkoušel jsem" with a status message. */
export function TipActions({ tipId, tried }: { tipId: string; tried: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [isTried, setTried] = useState(tried);
  const [added, setAdded] = useState(false);

  const run = (fn: () => Promise<{ ok: true; message?: string } | { error: string }>, after: () => void) =>
    start(async () => {
      const r = await fn();
      if ("error" in r) setMsg({ text: r.error, error: true });
      else {
        after();
        setMsg({ text: r.message ?? "Hotovo." });
      }
    });

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={pending || added} onClick={() => run(() => addTipAsTask(tipId), () => setAdded(true))} className="btn btn-primary px-3 text-sm">
          {added ? "Přidáno" : "Přidat jako úkol"}
        </button>
        <button type="button" disabled={pending || isTried} onClick={() => run(() => markTipTried(tipId), () => setTried(true))} className="btn btn-secondary px-3 text-sm text-primary-dark">
          {isTried ? (
            <>
              <Icon name="check" size={16} />
              Vyzkoušeno
            </>
          ) : (
            "Vyzkoušel jsem"
          )}
        </button>
      </div>
      <div role="status" aria-live="polite" className="empty:hidden">
        {msg ? (
          <span
            className="block rounded-[10px] px-3 py-2 text-sm font-bold"
            style={msg.error ? { background: "var(--color-warning-bg)", color: "var(--color-danger)" } : { background: "var(--color-primary-tint)", color: "var(--color-primary-dark)" }}
          >
            {msg.text}
          </span>
        ) : null}
      </div>
    </div>
  );
}
