/**
 * Offline queue for journal entries (Deník), stored in IndexedDB.
 *
 * ---------------------------------------------------------------------------
 * FORMAT (shared contract with the service worker, public/sw.js)
 * ---------------------------------------------------------------------------
 * Database:     "zc-offline"   (version 1 – see OFFLINE_DB_VERSION)
 * Object store: "journal-queue", keyPath "clientId", no indexes
 *
 * Record (QueuedJournalEntry):
 *   {
 *     clientId:  string,          // crypto.randomUUID(); = journal_entries.client_id
 *     userId:    string,          // auth user id that wrote it; send only for this user
 *     queuedAt:  number,          // Date.now() when queued
 *     attempts:  number,          // failed send attempts so far
 *     lastError: string | null,
 *     payload: {                  // JournalEntryPayload (src/components/journal/types.ts)
 *       clientId, gardenId, type: "sow"|"harvest"|"care"|"observe",
 *       date: "YYYY-MM-DD", time: "HH:MM"   (both Europe/Prague local time),
 *       text, gardenItemId|null, cropPk|null, harvestKg|null, fromTaskId|null,
 *       photos: []                // always empty in the queue, see `photos` below
 *     },
 *     photos: Array<{ name: string, type: "image/jpeg", blob: Blob }>
 *                                 // already resized (≤ 1600 px) and EXIF-free
 *   }
 *
 * Sending a record (two equivalent ways, both idempotent on clientId):
 *  1. From a page (this module, flushJournalQueue): upload each blob to the
 *     Storage bucket "journal-photos" at "<user_id>/<uuid>.jpg", then call the
 *     server action saveJournalEntry({ ...payload, photos: paths }).
 *  2. From the service worker (no Supabase client there): same-origin
 *       POST /denik/fronta   (multipart/form-data, cookies included)
 *         field "entry"  = JSON.stringify(payload)
 *         field "photo"  = blob (repeat for each photo, max 4)
 *     Responses: 200 {ok:true,id} -> delete the record;
 *                200 {ok:true,id,duplicate:true} -> already saved, delete it;
 *                400 {ok:false,error} -> invalid, delete it (would never succeed);
 *                401, or a redirect to /prihlaseni (proxy) -> signed out, keep it;
 *                5xx / network error -> keep it, retry later.
 *
 * Concurrency: the page and the SW both take the Web Lock "zc-journal-queue"
 * (navigator.locks, when available) while flushing, so a record is not sent
 * twice at the same time. Even if it were, client_id makes the insert
 * idempotent (unique index on journal_entries(user_id, client_id)).
 *
 * Upgrades: if another store is ever needed in "zc-offline", bump the version
 * in ONE place and keep creating "journal-queue" in onupgradeneeded.
 * The page dispatches window event "zc-journal-queue" whenever the queue
 * changes, so UI can re-read it.
 */

import type { JournalEntryPayload } from "./types";

export const OFFLINE_DB_NAME = "zc-offline";
export const OFFLINE_DB_VERSION = 1;
export const JOURNAL_QUEUE_STORE = "journal-queue";
export const JOURNAL_QUEUE_LOCK = "zc-journal-queue";
export const JOURNAL_QUEUE_EVENT = "zc-journal-queue";
/** Same-origin endpoint for the service worker (multipart, see above). */
export const JOURNAL_SYNC_URL = "/denik/fronta";

export type QueuedPhoto = { name: string; type: string; blob: Blob };

export type QueuedJournalEntry = {
  clientId: string;
  userId: string;
  queuedAt: number;
  attempts: number;
  lastError: string | null;
  payload: JournalEntryPayload;
  photos: QueuedPhoto[];
};

/** Result of sending one record: delete it ("done"/"drop") or keep it ("retry"). */
export type SendOutcome = "done" | "drop" | "retry";

export function isQueueSupported() {
  return typeof indexedDB !== "undefined";
}

export function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(JOURNAL_QUEUE_STORE)) {
        db.createObjectStore(JOURNAL_QUEUE_STORE, { keyPath: "clientId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("zc-offline blocked"));
  });
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openOfflineDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(JOURNAL_QUEUE_STORE, mode);
        const req = fn(tx.objectStore(JOURNAL_QUEUE_STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(req.result);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      }),
  );
}

function notify() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(JOURNAL_QUEUE_EVENT));
}

export async function enqueueJournalEntry(userId: string, payload: JournalEntryPayload, photos: QueuedPhoto[]): Promise<void> {
  const record: QueuedJournalEntry = {
    clientId: payload.clientId,
    userId,
    queuedAt: Date.now(),
    attempts: 0,
    lastError: null,
    payload: { ...payload, id: null, photos: [] },
    photos,
  };
  await run("readwrite", (s) => s.put(record));
  notify();
}

/** Queued records, oldest first; pass userId to get only that user's records. */
export async function listQueuedJournalEntries(userId?: string): Promise<QueuedJournalEntry[]> {
  if (!isQueueSupported()) return [];
  const all = await run<QueuedJournalEntry[]>("readonly", (s) => s.getAll() as IDBRequest<QueuedJournalEntry[]>);
  return all.filter((r) => !userId || r.userId === userId).sort((a, b) => a.queuedAt - b.queuedAt);
}

export async function removeQueuedJournalEntry(clientId: string): Promise<void> {
  await run("readwrite", (s) => s.delete(clientId));
  notify();
}

async function markFailed(record: QueuedJournalEntry, error: string): Promise<void> {
  await run("readwrite", (s) => s.put({ ...record, attempts: record.attempts + 1, lastError: error }));
}

async function withLock<T>(fn: () => Promise<T>): Promise<T | null> {
  const locks = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (!locks) return fn();
  // ifAvailable: if another tab / the SW is flushing, skip – it will handle the queue.
  return locks.request(JOURNAL_QUEUE_LOCK, { ifAvailable: true }, async (lock) => (lock ? fn() : null));
}

/**
 * Send every queued record of `userId` with `send`, oldest first. Returns how many were
 * saved. Stops early when the device goes offline again.
 */
export async function flushJournalQueue(userId: string, send: (record: QueuedJournalEntry) => Promise<SendOutcome>): Promise<number> {
  if (!isQueueSupported()) return 0;
  const result = await withLock(async () => {
    let sent = 0;
    const records = await listQueuedJournalEntries(userId);
    for (const record of records) {
      if (typeof navigator !== "undefined" && navigator.onLine === false) break;
      let outcome: SendOutcome;
      try {
        outcome = await send(record);
      } catch (err) {
        outcome = "retry";
        await markFailed(record, err instanceof Error ? err.message : String(err));
        continue;
      }
      if (outcome === "retry") {
        await markFailed(record, "retry");
        continue;
      }
      await removeQueuedJournalEntry(record.clientId);
      if (outcome === "done") sent++;
    }
    return sent;
  });
  return result ?? 0;
}
