"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { selectGarden } from "@/app/actions/garden";
import { Icon } from "@/components/icons";
import { Sheet } from "@/components/ui-client";
import { GARDEN_ROLE_LABELS, GARDEN_SIZE_LABELS, GARDEN_TYPE_LABELS } from "@/lib/labels";
import { deleteGarden, renameGarden } from "../actions";
import { SCard, smallBtn, Status } from "./bits";
import { GardenSharing } from "./GardenSharing";
import type { GardenInfo, SettingsProps } from "./SettingsView";

function GardenRow({ garden, selected, last, onDelete }: { garden: GardenInfo; selected: boolean; last: boolean; onDelete: () => void }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(garden.name);
  const [status, setStatus] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  const canRename = garden.role === "owner" || garden.role === "editor";
  const canDelete = garden.role === "owner";
  const place = [garden.municipality, garden.region].filter(Boolean).join(", ");
  const meta = [place || "Poloha nezadána", garden.garden_type ? GARDEN_TYPE_LABELS[garden.garden_type] : null, garden.size_category ? GARDEN_SIZE_LABELS[garden.size_category] : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className={`flex flex-col gap-2 py-3.5 ${last ? "" : "border-b border-border"}`}>
      {editing ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await renameGarden(garden.id, name);
              if ("error" in r) setStatus({ error: r.error });
              else {
                setEditing(false);
                setStatus({ ok: "Název je uložený" });
                router.refresh();
              }
            });
          }}
        >
          <label className="flex min-w-[200px] flex-1 flex-col gap-1.5 text-sm font-semibold">
            Název zahrady
            <input className="input font-normal" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus required />
          </label>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            Uložit
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setName(garden.name);
              setEditing(false);
            }}
          >
            Zrušit
          </button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="flex min-w-0 flex-1 flex-col">
            <strong className="flex flex-wrap items-center gap-2 text-[15px]">
              {garden.name}
              {selected ? <span className="badge bg-primary-tint text-primary-dark">Vybraná</span> : null}
              {garden.shared ? <span className="badge bg-surface-alt text-muted">Sdílená · {GARDEN_ROLE_LABELS[garden.role]}</span> : null}
            </strong>
            <span className="text-[13px] text-muted">{meta}</span>
          </span>
          <div className="flex flex-wrap gap-2">
            {!selected ? (
              <button
                type="button"
                className={smallBtn}
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await selectGarden(garden.id);
                    if (r && "error" in r && r.error) setStatus({ error: r.error });
                    router.refresh();
                  })
                }
              >
                Vybrat
              </button>
            ) : null}
            {canRename ? (
              <button type="button" className={smallBtn} onClick={() => setEditing(true)} aria-label={`Přejmenovat zahradu ${garden.name}`}>
                Přejmenovat
              </button>
            ) : null}
            {canDelete ? (
              <button type="button" className={`${smallBtn} text-danger`} onClick={onDelete} aria-label={`Smazat zahradu ${garden.name}`}>
                Smazat
              </button>
            ) : null}
          </div>
        </div>
      )}
      <Status state={status} />
    </div>
  );
}

export function GardensSection({ gardens, selectedGardenId, members, invites, crops }: SettingsProps) {
  const router = useRouter();
  const [toDelete, setToDelete] = useState<GardenInfo | null>(null);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const selectedGarden = gardens.find((g) => g.id === selectedGardenId) ?? null;

  const close = () => {
    setToDelete(null);
    setConfirm("");
    setError(null);
  };

  return (
    <>
      <SCard id="sz-h" title="Moje zahrady">
        {gardens.length ? (
          gardens.map((g, i) => <GardenRow key={g.id} garden={g} selected={g.id === selectedGardenId} last={i === gardens.length - 1} onDelete={() => setToDelete(g)} />)
        ) : (
          <p className="m-0 py-2 text-sm text-muted">Zatím nemáte žádnou zahradu.</p>
        )}
        <Link href="/zahrada/nova" className="btn btn-secondary mt-3 self-start text-sm">
          <Icon name="plus" size={18} />
          Přidat zahradu
        </Link>
      </SCard>

      {selectedGarden ? (
        <GardenSharing garden={{ id: selectedGarden.id, name: selectedGarden.name }} role={selectedGarden.role} members={members} invites={invites} />
      ) : null}

      <SCard id="sz2-h" title="Co pěstuji">
        <div className="flex flex-wrap gap-1.5">
          {crops.length ? (
            crops.map((c) => (
              <span key={c} className="rounded-full bg-primary-tint px-3 py-1.5 text-sm font-semibold text-primary-dark">
                {c}
              </span>
            ))
          ) : (
            <span className="text-sm text-muted">Zatím nemáte označené žádné plodiny.</span>
          )}
        </div>
        <Link href="/plodiny" className="mt-2 inline-flex min-h-10 items-center self-start text-sm font-bold no-underline">
          Upravit v Plodinách
        </Link>
      </SCard>

      <Link
        href="/pruvodce"
        className="flex items-center justify-between gap-3 rounded-2xl border border-border-strong bg-primary-tint px-5 py-[18px] text-ink no-underline hover:text-ink"
      >
        <span className="flex flex-col gap-0.5">
          <strong className="text-[15px]">Spustit průvodce znovu</strong>
          <span className="text-sm text-ink-soft">Projděte nastavení zahrady krok za krokem.</span>
        </span>
        <Icon name="chevronRight" className="text-primary-dark" />
      </Link>

      <Sheet
        open={toDelete !== null}
        onClose={close}
        title="Smazat zahradu"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-secondary" onClick={close}>
              Ponechat
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={pending || !toDelete || confirm.trim() !== toDelete.name.trim()}
              onClick={() =>
                start(async () => {
                  if (!toDelete) return;
                  const r = await deleteGarden(toDelete.id, confirm);
                  if ("error" in r) setError(r.error);
                  else {
                    close();
                    router.refresh();
                  }
                })
              }
            >
              {pending ? "Mažu…" : "Smazat trvale"}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[15px]">
            Smaže se plán zahrady <strong>{toDelete?.name}</strong> včetně záhonů, výsadeb, úkolů a zápisů v deníku k této zahradě. Tuto akci nelze vrátit.
          </p>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Pro potvrzení napište název zahrady
            <input className="input font-normal" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
          </label>
          {error ? (
            <p role="alert" className="field-error">
              {error}
            </p>
          ) : null}
        </div>
      </Sheet>
    </>
  );
}
