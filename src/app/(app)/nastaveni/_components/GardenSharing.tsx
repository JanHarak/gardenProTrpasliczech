"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Enums } from "@/lib/types";
import { GARDEN_ROLE_LABELS } from "@/lib/labels";
import { createInvite, leaveGarden, removeMember, revokeInvite } from "../sharing-actions";
import { SCard, smallBtn, Status } from "./bits";
import type { GardenInviteInfo, GardenMemberInfo } from "./SettingsView";

type Role = Enums["garden_role"];

const dateFmt = new Intl.DateTimeFormat("cs-CZ", { day: "numeric", month: "numeric", year: "numeric" });
const fmtDate = (iso: string) => dateFmt.format(new Date(iso));

function CopyButton({ value, label = "Kopírovat" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={smallBtn}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          // Clipboard blocked: select-and-copy fallback is left to the user.
        }
      }}
    >
      {copied ? "Zkopírováno" : label}
    </button>
  );
}

/** Owner panel: create invite links, manage members and pending invites. */
function OwnerSharing({ garden, members, invites }: { garden: { id: string; name: string }; members: GardenMemberInfo[]; invites: GardenInviteInfo[] }) {
  const router = useRouter();
  const [role, setRole] = useState<Role>("viewer");
  const [newUrl, setNewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();

  const roleOptions: { value: Role; label: string }[] = [
    { value: "viewer", label: "Čtení" },
    { value: "editor", label: "Úpravy" },
  ];

  return (
    <SCard id="share-h" title="Sdílení zahrady">
      <p className="m-0 mb-3 text-sm text-muted">
        Vytvořte odkaz a pošlete ho člověku, se kterým chcete zahradu <strong>{garden.name}</strong> sdílet. Po přihlášení a přijetí uvidí plán, deník i kalendář této zahrady.
      </p>

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Oprávnění
          <select className="input font-normal" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {roleOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn-primary"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setStatus(null);
              setNewUrl(null);
              const r = await createInvite(garden.id, role);
              if ("error" in r) setStatus({ error: r.error });
              else {
                setNewUrl(r.url);
                router.refresh();
              }
            })
          }
        >
          {pending ? "Vytvářím…" : "Vytvořit odkaz"}
        </button>
      </div>

      {newUrl ? (
        <div className="mt-3 flex flex-col gap-2 rounded-xl bg-primary-tint p-3">
          <span className="text-sm font-semibold text-primary-dark">Odkaz k pozvání (platí 14 dní):</span>
          <div className="flex flex-wrap items-center gap-2">
            <input className="input flex-1 font-normal" readOnly value={newUrl} onFocus={(e) => e.currentTarget.select()} />
            <CopyButton value={newUrl} />
          </div>
        </div>
      ) : null}
      <Status state={status} />

      {invites.length ? (
        <div className="mt-4 flex flex-col">
          <h3 className="m-0 mb-1 text-sm font-bold text-muted">Nepřijaté pozvánky</h3>
          {invites.map((inv, i) => (
            <div key={inv.id} className={`flex flex-wrap items-center justify-between gap-2 py-2.5 ${i === invites.length - 1 ? "" : "border-b border-border"}`}>
              <span className="flex min-w-0 flex-col">
                <strong className="text-sm">{GARDEN_ROLE_LABELS[inv.role]}</strong>
                <span className="text-[13px] text-muted">platí do {fmtDate(inv.expiresAt)}</span>
              </span>
              <span className="flex flex-wrap gap-2">
                <CopyButton value={inv.url} label="Kopírovat odkaz" />
                <button
                  type="button"
                  className={`${smallBtn} text-danger`}
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await revokeInvite(inv.id);
                      if ("error" in r) setStatus({ error: r.error });
                      else router.refresh();
                    })
                  }
                >
                  Zrušit
                </button>
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {members.length ? (
        <div className="mt-4 flex flex-col">
          <h3 className="m-0 mb-1 text-sm font-bold text-muted">Sdíleno s</h3>
          {members.map((m, i) => (
            <div key={m.userId} className={`flex flex-wrap items-center justify-between gap-2 py-2.5 ${i === members.length - 1 ? "" : "border-b border-border"}`}>
              <span className="flex min-w-0 flex-col">
                <strong className="text-sm">{m.name}</strong>
                <span className="text-[13px] text-muted">{GARDEN_ROLE_LABELS[m.role]}</span>
              </span>
              <button
                type="button"
                className={`${smallBtn} text-danger`}
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await removeMember(garden.id, m.userId);
                    if ("error" in r) setStatus({ error: r.error });
                    else router.refresh();
                  })
                }
              >
                Odebrat
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </SCard>
  );
}

/** Member panel: shows the role and lets the member leave the shared garden. */
function MemberSharing({ garden, role }: { garden: { id: string; name: string }; role: Role }) {
  const router = useRouter();
  const [status, setStatus] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <SCard id="share-h" title="Sdílená zahrada">
      <p className="m-0 mb-3 text-sm text-muted">
        Zahradu <strong>{garden.name}</strong> s vámi sdílí její vlastník. Vaše oprávnění: <strong className="text-ink">{GARDEN_ROLE_LABELS[role]}</strong>.
      </p>
      <button
        type="button"
        className={`${smallBtn} self-start text-danger`}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await leaveGarden(garden.id);
            if ("error" in r) setStatus({ error: r.error });
            else router.refresh();
          })
        }
      >
        Opustit zahradu
      </button>
      <Status state={status} />
    </SCard>
  );
}

/** Sharing controls for the currently selected garden. */
export function GardenSharing({
  garden,
  role,
  members,
  invites,
}: {
  garden: { id: string; name: string };
  role: "owner" | Role;
  members: GardenMemberInfo[];
  invites: GardenInviteInfo[];
}) {
  if (role === "owner") return <OwnerSharing garden={garden} members={members} invites={invites} />;
  return <MemberSharing garden={garden} role={role} />;
}
