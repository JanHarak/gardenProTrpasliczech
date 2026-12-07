import type { JournalType } from "@/lib/types";

/**
 * Wire format of a journal entry sent from the browser to the server
 * (server action `saveJournalEntry`, route handler POST /denik/fronta and the
 * IndexedDB offline queue). Plain JSON, no Dates, so it survives
 * structured cloning and JSON.stringify.
 */
export type JournalEntryPayload = {
  /** Idempotency key (crypto.randomUUID()), unique per user. Required for new entries. */
  clientId: string;
  /** Set when editing an existing entry. Offline queue never contains edits. */
  id?: string | null;
  gardenId: string;
  type: JournalType;
  /** Local date in Europe/Prague, "YYYY-MM-DD" */
  date: string;
  /** Local time in Europe/Prague, "HH:MM" */
  time: string;
  text: string;
  gardenItemId: string | null;
  cropPk: number | null;
  /** Only for type "harvest" */
  harvestKg: number | null;
  fromTaskId: string | null;
  /** Storage paths in bucket journal-photos ("<user_id>/<uuid>.jpg") already uploaded. */
  photos: string[];
};

export type SaveJournalResult =
  | { ok: true; id: string; duplicate?: boolean }
  | { ok: false; error: string; field?: "text" | "harvestKg" | "date" | "photos"; /** transient failure, worth retrying */ retry?: boolean };

/** Max photos per entry */
export const MAX_PHOTOS = 4;
/** Long edge after client-side resize */
export const PHOTO_MAX_EDGE = 1600;
export const PHOTO_QUALITY = 0.82;
export const PHOTO_BUCKET = "journal-photos";
