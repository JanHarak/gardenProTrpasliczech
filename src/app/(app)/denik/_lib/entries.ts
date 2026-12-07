import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { JOURNAL_TYPES } from "@/lib/labels";
import type { Database } from "@/lib/supabase/database.types";
import type { Garden, JournalType } from "@/lib/types";
import { getForecastSafe, weatherSnapshot } from "@/lib/weather";
import { pragueLocalToISO } from "@/components/journal/time";
import { MAX_PHOTOS, PHOTO_BUCKET, type JournalEntryPayload, type SaveJournalResult } from "@/components/journal/types";

type Client = SupabaseClient<Database>;

export type JournalUser = { userId: string; gardens: Pick<Garden, "id" | "lat" | "lon">[] };

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const UUID_RE = new RegExp(`^${UUID}$`, "i");
const MAX_TEXT = 5000;
/** Weather snapshot is only attached when the entry happens "now" (± 3 h). */
const WEATHER_WINDOW_MS = 3 * 3600_000;

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

export function isOwnPhotoPath(path: unknown, userId: string): path is string {
  return typeof path === "string" && new RegExp(`^${userId}/${UUID}\\.(jpg|jpeg|png|webp)$`, "i").test(path);
}

/** Validates and normalises untrusted input (from a server action or the SW endpoint). */
export function parsePayload(raw: unknown, userId: string): { ok: true; value: JournalEntryPayload } | { ok: false; error: string; field?: "text" | "harvestKg" | "date" | "photos" } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Neplatný zápis." };
  const r = raw as Record<string, unknown>;
  const type = r.type as JournalType;
  if (!JOURNAL_TYPES.includes(type)) return { ok: false, error: "Vyberte typ zápisu." };
  const text = typeof r.text === "string" ? r.text.trim() : "";
  if (!text) return { ok: false, error: "Napište, co se na zahradě dělo.", field: "text" };
  if (text.length > MAX_TEXT) return { ok: false, error: `Zápis je příliš dlouhý (nejvýš ${MAX_TEXT} znaků).`, field: "text" };
  if (!isUuid(r.gardenId)) return { ok: false, error: "Chybí zahrada." };
  if (typeof r.clientId !== "string" || r.clientId.length < 8 || r.clientId.length > 64) return { ok: false, error: "Neplatný zápis." };
  const date = typeof r.date === "string" ? r.date : "";
  const time = typeof r.time === "string" ? r.time : "";
  if (!pragueLocalToISO(date, time)) return { ok: false, error: "Zadejte platné datum a čas.", field: "date" };

  let harvestKg: number | null = null;
  if (type === "harvest" && r.harvestKg != null && r.harvestKg !== "") {
    const n = typeof r.harvestKg === "number" ? r.harvestKg : Number(String(r.harvestKg).replace(",", "."));
    if (!Number.isFinite(n) || n <= 0 || n >= 100000) return { ok: false, error: "Zadejte množství v kilogramech, např. 1,5.", field: "harvestKg" };
    harvestKg = Math.round(n * 100) / 100;
  }

  const cropPk = r.cropPk == null || r.cropPk === "" ? null : Number(r.cropPk);
  if (cropPk !== null && (!Number.isInteger(cropPk) || cropPk <= 0)) return { ok: false, error: "Neplatná plodina." };

  const photos = Array.isArray(r.photos) ? r.photos : [];
  if (photos.length > MAX_PHOTOS) return { ok: false, error: `Nejvýš ${MAX_PHOTOS} fotky k jednomu zápisu.`, field: "photos" };
  if (!photos.every((p) => isOwnPhotoPath(p, userId))) return { ok: false, error: "Neplatná fotka.", field: "photos" };

  return {
    ok: true,
    value: {
      clientId: r.clientId,
      id: isUuid(r.id) ? r.id : null,
      gardenId: r.gardenId,
      type,
      date,
      time,
      text,
      gardenItemId: isUuid(r.gardenItemId) ? r.gardenItemId : null,
      cropPk,
      harvestKg,
      fromTaskId: isUuid(r.fromTaskId) ? r.fromTaskId : null,
      photos: [...new Set(photos as string[])],
    },
  };
}

async function removePhotos(supabase: Client, paths: string[]) {
  if (!paths.length) return;
  const { error } = await supabase.storage.from(PHOTO_BUCKET).remove(paths);
  if (error) console.error("journal photos remove", error);
}

/**
 * Creates (idempotent on clientId) or updates a journal entry.
 * `uploaded` = photo paths uploaded for this request; they are removed again
 * when the save fails or turns out to be a duplicate.
 */
export async function persistJournalEntry(supabase: Client, user: JournalUser, p: JournalEntryPayload): Promise<SaveJournalResult> {
  const garden = user.gardens.find((g) => g.id === p.gardenId);
  if (!garden) return { ok: false, error: "Zahrada nenalezena." };
  const occurredAt = pragueLocalToISO(p.date, p.time)!;
  if (new Date(occurredAt).getTime() > Date.now() + 24 * 3600_000) {
    return { ok: false, error: "Zápis nemůže být z budoucnosti.", field: "date" };
  }

  // Garden item must belong to the selected garden; a stale task link is dropped.
  let gardenItemId = p.gardenItemId;
  if (gardenItemId) {
    const { data } = await supabase.from("garden_items").select("id").eq("id", gardenItemId).eq("garden_id", garden.id).maybeSingle();
    if (!data) gardenItemId = null;
  }

  const fields = {
    type: p.type,
    text: p.text,
    occurred_at: occurredAt,
    garden_item_id: gardenItemId,
    crop_pk: p.cropPk,
    harvest_kg: p.type === "harvest" ? p.harvestKg : null,
    photos: p.photos,
    garden_id: garden.id,
  };

  if (p.id) {
    const { data: existing } = await supabase.from("journal_entries").select("id, photos").eq("id", p.id).eq("user_id", user.userId).maybeSingle();
    if (!existing) {
      await removePhotos(supabase, p.photos);
      return { ok: false, error: "Zápis nenalezen. Možná byl mezitím smazán." };
    }
    const { error } = await supabase.from("journal_entries").update(fields).eq("id", p.id).eq("user_id", user.userId);
    if (error) {
      console.error("journal update", error);
      await removePhotos(supabase, p.photos.filter((x) => !existing.photos.includes(x)));
      return { ok: false, error: errorMessage(error.code), retry: isTransient(error.code) };
    }
    await removePhotos(supabase, existing.photos.filter((x) => !p.photos.includes(x)));
    return { ok: true, id: existing.id };
  }

  let fromTaskId = p.fromTaskId;
  if (fromTaskId) {
    const { data } = await supabase.from("tasks").select("id").eq("id", fromTaskId).maybeSingle();
    if (!data) fromTaskId = null;
  }

  const isNow = Math.abs(new Date(occurredAt).getTime() - Date.now()) <= WEATHER_WINDOW_MS;
  const weather = isNow ? weatherSnapshot(await getForecastSafe(garden.lat, garden.lon)) : null;

  const { data, error } = await supabase
    .from("journal_entries")
    .insert({ ...fields, user_id: user.userId, client_id: p.clientId, from_task_id: fromTaskId, weather })
    .select("id")
    .single();

  if (error?.code === "23505") {
    // Already saved (offline retry): return the existing row, drop duplicate uploads.
    const { data: dup } = await supabase.from("journal_entries").select("id, photos").eq("user_id", user.userId).eq("client_id", p.clientId).maybeSingle();
    if (dup) {
      await removePhotos(supabase, p.photos.filter((x) => !dup.photos.includes(x)));
      return { ok: true, id: dup.id, duplicate: true };
    }
  }
  if (error || !data) {
    console.error("journal insert", error);
    await removePhotos(supabase, p.photos);
    return { ok: false, error: errorMessage(error?.code), retry: isTransient(error?.code) };
  }
  return { ok: true, id: data.id };
}

function isTransient(code: string | undefined) {
  return code !== "23503" && code !== "23514" && code !== "22P02";
}

function errorMessage(code: string | undefined) {
  if (code === "23503") return "Vybraná plodina nebo záhon už neexistuje.";
  if (code === "23514") return "Napište, co se na zahradě dělo.";
  return "Zápis se nepodařilo uložit. Zkuste to prosím znovu.";
}

export async function deleteJournalEntryById(supabase: Client, userId: string, id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data: existing } = await supabase.from("journal_entries").select("id, photos").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!existing) return { ok: false, error: "Zápis nenalezen." };
  const { error } = await supabase.from("journal_entries").delete().eq("id", id).eq("user_id", userId);
  if (error) {
    console.error("journal delete", error);
    return { ok: false, error: "Zápis se nepodařilo smazat." };
  }
  await removePhotos(supabase, existing.photos);
  return { ok: true };
}
