"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Enums } from "@/lib/types";
import { saveProfile, setAvatar } from "../actions";
import { PillGroup, SCard, Status } from "./bits";
import { Avatar, type SettingsProps } from "./SettingsView";

const LEVELS: { value: Enums["experience_level"]; label: string }[] = [
  { value: "beginner", label: "Začínám" },
  { value: "intermediate", label: "Něco už umím" },
  { value: "advanced", label: "Zkušený zahrádkář" },
];

/** Downscale to max 512 px JPEG in the browser (also drops EXIF incl. location). */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/jpeg", 0.86));
}

export function ProfileSection({ profile, name, initials, email, since, googleEmail, userId }: SettingsProps) {
  const router = useRouter();
  const [form, setForm] = useState(profile);
  const [saved, setSaved] = useState(profile);
  const [status, setStatus] = useState<{ ok?: string; error?: string } | null>(null);
  const [photoStatus, setPhotoStatus] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const dirty = form.first_name !== saved.first_name || form.last_name !== saved.last_name || form.nickname !== saved.nickname || form.experience !== saved.experience;
  const set = (k: "first_name" | "last_name" | "nickname") => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [k]: e.target.value });
    setStatus(null);
  };
  const fullName = `${form.first_name} ${form.last_name}`.trim() || name;

  const save = () =>
    start(async () => {
      const r = await saveProfile(form);
      if ("error" in r) setStatus({ error: r.error });
      else {
        setSaved(form);
        setStatus({ ok: "Změny jsou uložené" });
        router.refresh();
      }
    });

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) {
      setPhotoStatus({ error: "Vyberte fotku ve formátu JPG, PNG nebo WebP." });
      return;
    }
    setUploading(true);
    setPhotoStatus(null);
    try {
      const blob = await shrink(file);
      if (blob.size > 2 * 1024 * 1024) throw new Error("too big");
      const supabase = createClient();
      const path = `${userId}/avatar-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg", upsert: true });
      if (error) throw error;
      const url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      const r = await setAvatar(url);
      if ("error" in r) setPhotoStatus({ error: r.error });
      else {
        setPhotoStatus({ ok: "Fotka je uložená" });
        router.refresh();
      }
    } catch {
      setPhotoStatus({ error: "Fotku se nepodařilo nahrát. Zkuste menší obrázek." });
    } finally {
      setUploading(false);
    }
  }

  const removePhoto = () =>
    start(async () => {
      const r = await setAvatar(null);
      setPhotoStatus("error" in r ? { error: r.error } : { ok: "Fotka je odstraněná" });
      router.refresh();
    });

  return (
    <>
      <SCard id="sp-h">
        <div className="flex flex-wrap items-center gap-[18px]">
          <Avatar url={profile.avatar_url} initials={initials} size={80} />
          <div className="flex flex-[1_1_220px] flex-col gap-1">
            <h2 id="sp-h" className="m-0 text-[22px] font-extrabold">
              {fullName}
            </h2>
            <span className="text-sm text-muted">{email}</span>
            <span className="text-[13px] font-semibold text-primary-dark">V aplikaci od {since}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFile} />
            <button type="button" className="btn btn-secondary text-sm" disabled={uploading || pending} onClick={() => fileRef.current?.click()}>
              {uploading ? "Nahrávám…" : "Změnit fotku"}
            </button>
            {profile.avatar_url ? (
              <button type="button" className="btn btn-ghost text-sm" disabled={uploading || pending} onClick={removePhoto}>
                Odstranit
              </button>
            ) : null}
          </div>
        </div>
        <div className="mt-2">
          <Status state={photoStatus} />
        </div>
      </SCard>

      <SCard id="sp2-h" title="Osobní údaje">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (dirty) save();
          }}
        >
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-3.5">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Jméno
              <input className="input font-normal" type="text" value={form.first_name} onChange={set("first_name")} autoComplete="given-name" maxLength={60} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Příjmení
              <input className="input font-normal" type="text" value={form.last_name} onChange={set("last_name")} autoComplete="family-name" maxLength={60} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Přezdívka
              <input className="input font-normal" type="text" value={form.nickname} onChange={set("nickname")} placeholder="Zobrazí se při sdílení zahrady" maxLength={40} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              E-mail
              <input className="input bg-surface-alt font-normal text-muted" type="email" value={email} readOnly />
              <span className="text-xs font-medium text-muted">
                {googleEmail ? (
                  "Spravuje váš účet Google"
                ) : (
                  <>
                    Změníte v sekci <Link href="/nastaveni?sekce=ucet">Účet a zabezpečení</Link>
                  </>
                )}
              </span>
            </label>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">Zkušenosti s pěstováním</span>
            <PillGroup
              label="Zkušenosti"
              value={form.experience}
              options={LEVELS}
              onChange={(v) => {
                setForm({ ...form, experience: v });
                setStatus(null);
              }}
            />
          </div>
          {status?.error ? <Status state={status} /> : null}
        </form>
      </SCard>

      {dirty ? (
        <div role="status" className="sticky bottom-24 z-10 flex flex-wrap items-center justify-between gap-2.5 rounded-[14px] bg-[#17251A] px-4 py-3 text-white min-[600px]:bottom-4">
          <span className="text-sm font-semibold">Máte neuložené změny</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setForm(saved);
                setStatus(null);
              }}
              className="min-h-10 cursor-pointer rounded-[10px] border border-[#5B6B5E] bg-transparent px-3.5 text-sm font-bold text-white"
            >
              Zrušit
            </button>
            <button type="button" onClick={save} disabled={pending} className="min-h-10 cursor-pointer rounded-[10px] border-0 bg-white px-4 text-sm font-extrabold text-[#1F5F24] disabled:opacity-60">
              {pending ? "Ukládám…" : "Uložit"}
            </button>
          </div>
        </div>
      ) : status?.ok ? (
        <Status state={status} />
      ) : null}
    </>
  );
}
