"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { acceptInvite } from "../../nastaveni/sharing-actions";

/** Accept button for an invite; on success the action redirects to the dashboard. */
export function AcceptInvite({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await acceptInvite(token);
              if (r?.error) setError(r.error);
            })
          }
        >
          {pending ? "Přijímám…" : "Přijmout pozvánku"}
        </button>
        <Link href="/prehled" className="btn btn-secondary">
          Teď ne
        </Link>
      </div>
      {error ? (
        <p role="alert" className="field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
