"use server";

import { revalidatePath } from "next/cache";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";
import type { SaveJournalResult } from "@/components/journal/types";
import { deleteJournalEntryById, isUuid, parsePayload, persistJournalEntry } from "./_lib/entries";

function revalidateJournal() {
  revalidatePath("/denik");
  revalidatePath("/prehled");
}

/**
 * Create or update a journal entry. Photos are uploaded by the browser
 * straight to Storage (journal-photos/<user_id>/<uuid>.jpg) first; only their
 * paths come here. New entries are idempotent on payload.clientId, so the
 * offline queue may safely retry.
 */
export async function saveJournalEntry(payload: unknown): Promise<SaveJournalResult> {
  const ctx = await getAppContext();
  const parsed = parsePayload(payload, ctx.userId);
  if (!parsed.ok) return parsed;
  const supabase = await createClient();
  const result = await persistJournalEntry(supabase, { userId: ctx.userId, gardens: ctx.gardens }, parsed.value);
  if (result.ok) revalidateJournal();
  return result;
}

/** Delete an entry and its photos in Storage. */
export async function deleteJournalEntry(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isUuid(id)) return { ok: false, error: "Zápis nenalezen." };
  const ctx = await getAppContext();
  const supabase = await createClient();
  const result = await deleteJournalEntryById(supabase, ctx.userId, id);
  if (result.ok) revalidateJournal();
  return result;
}

export type CropOption = { cropPk: number; name: string; icon: string | null };

/** Crop picker search over the public.crops view (common crops first). */
export async function searchCrops(query: string): Promise<CropOption[]> {
  await getAppContext();
  const q = String(query ?? "").trim().slice(0, 60);
  const supabase = await createClient();
  let req = supabase.from("crops").select("crop_pk, name, icon, is_common").not("name", "is", null);
  if (q) req = req.ilike("name", `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`);
  const { data, error } = await req.order("is_common", { ascending: false }).order("name").limit(15);
  if (error) {
    console.error("crop search", error);
    return [];
  }
  return (data ?? []).filter((c) => c.crop_pk != null && c.name).map((c) => ({ cropPk: c.crop_pk!, name: c.name!, icon: c.icon }));
}
