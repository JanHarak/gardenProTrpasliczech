import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { MAX_PHOTOS, PHOTO_BUCKET } from "@/components/journal/types";
import { parsePayload, persistJournalEntry } from "../_lib/entries";

/**
 * POST /denik/fronta – offline queue endpoint for the service worker
 * (format documented in src/components/journal/offline-queue.ts).
 * multipart/form-data: "entry" = JSON payload, "photo" = 0..4 JPEG blobs.
 * Only creates new entries; idempotent on payload.clientId.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return Response.json({ ok: false, error: "Nejste přihlášeni." }, { status: 401 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ ok: false, error: "Neplatný požadavek." }, { status: 400 });
  }

  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("entry") ?? ""));
  } catch {
    return Response.json({ ok: false, error: "Neplatný zápis." }, { status: 400 });
  }

  const files = form.getAll("photo").filter((f): f is File => typeof f !== "string");
  if (files.length > MAX_PHOTOS) return Response.json({ ok: false, error: "Příliš mnoho fotek." }, { status: 400 });
  for (const f of files) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type) || f.size > 10 * 1024 * 1024) {
      return Response.json({ ok: false, error: "Neplatná fotka." }, { status: 400 });
    }
  }

  const parsed = parsePayload({ ...(raw as object), id: null, photos: [] }, userId);
  if (!parsed.ok) return Response.json(parsed, { status: 400 });

  // Skip uploads when the entry was already saved by an earlier attempt.
  const { data: existing } = await supabase.from("journal_entries").select("id").eq("user_id", userId).eq("client_id", parsed.value.clientId).maybeSingle();
  if (existing) return Response.json({ ok: true, id: existing.id, duplicate: true });

  const { data: gardens } = await supabase.from("gardens").select("id, lat, lon").eq("user_id", userId);

  const paths: string[] = [];
  for (const f of files) {
    const ext = f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : "jpg";
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, f, { contentType: f.type, upsert: false });
    if (error) {
      console.error("journal queue upload", error);
      if (paths.length) await supabase.storage.from(PHOTO_BUCKET).remove(paths);
      return Response.json({ ok: false, error: "Fotku se nepodařilo nahrát." }, { status: 503 });
    }
    paths.push(path);
  }

  const result = await persistJournalEntry(supabase, { userId, gardens: gardens ?? [] }, { ...parsed.value, photos: paths });
  if (!result.ok) return Response.json(result, { status: result.retry ? 503 : 400 });
  revalidatePath("/denik");
  revalidatePath("/prehled");
  return Response.json(result);
}
