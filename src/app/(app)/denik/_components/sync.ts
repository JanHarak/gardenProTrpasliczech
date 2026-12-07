"use client";

import { createClient } from "@/lib/supabase/client";
import { PHOTO_BUCKET } from "@/components/journal/types";
import type { QueuedJournalEntry, SendOutcome } from "@/components/journal/offline-queue";
import { saveJournalEntry } from "../actions";

/** Upload already-compressed JPEG blobs to journal-photos/<userId>/<uuid>.jpg. Throws on failure (after cleaning up). */
export async function uploadJournalPhotos(userId: string, blobs: Blob[]): Promise<string[]> {
  if (!blobs.length) return [];
  const storage = createClient().storage.from(PHOTO_BUCKET);
  const paths: string[] = [];
  for (const blob of blobs) {
    const path = `${userId}/${crypto.randomUUID()}.jpg`;
    const { error } = await storage.upload(path, blob, { contentType: "image/jpeg", upsert: false });
    if (error) {
      if (paths.length) await storage.remove(paths).catch(() => undefined);
      throw new Error(error.message || "upload");
    }
    paths.push(path);
  }
  return paths;
}

/** Best effort removal of photos uploaded for a save that did not go through. */
export async function discardJournalPhotos(paths: string[]) {
  if (!paths.length) return;
  try {
    await createClient().storage.from(PHOTO_BUCKET).remove(paths);
  } catch {
    // offline – the orphaned files are harmless and private
  }
}

/** Sender for flushJournalQueue(): upload the blobs, then call the same server action. */
export async function sendQueuedEntry(record: QueuedJournalEntry, userId: string): Promise<SendOutcome> {
  const paths = await uploadJournalPhotos(userId, record.photos.map((p) => p.blob));
  let result;
  try {
    result = await saveJournalEntry({ ...record.payload, id: null, photos: paths });
  } catch (err) {
    await discardJournalPhotos(paths);
    throw err;
  }
  if (result.ok) return "done";
  return result.retry ? "retry" : "drop";
}

export function isNetworkError(err: unknown) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  return err instanceof TypeError || (err instanceof Error && /fetch|network|load failed/i.test(err.message));
}
