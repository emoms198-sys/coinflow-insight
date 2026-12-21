import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

// Market photos live in a private bucket; links are signed in batches and reused until they are close to expiring.
const BUCKET = "market-photos";
const TTL = 3600;
const cache = new Map<string, { url: string; expires: number }>();
let queue: { path: string; resolve: (url: string | null) => void }[] = [];
let timer: number | null = null;

async function flush() {
  const batch = queue; queue = []; timer = null;
  const paths = [...new Set(batch.map((entry) => entry.path))];
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paths, TTL);
  const found = new Map<string, string>();
  for (const row of data ?? []) if (row.path && row.signedUrl) { found.set(row.path, row.signedUrl); cache.set(row.path, { url: row.signedUrl, expires: Date.now() + (TTL - 300) * 1000 }); }
  for (const entry of batch) entry.resolve(found.get(entry.path) ?? null);
}

export function photoUrl(path: string): Promise<string | null> {
  const hit = cache.get(path);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.url);
  return new Promise((resolve) => {
    queue.push({ path, resolve });
    if (timer === null) timer = window.setTimeout(flush, 15);
  });
}

export function usePhotoUrl(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(() => (path && cache.get(path)?.url) || null);
  useEffect(() => {
    let active = true;
    if (!path) { setUrl(null); return; }
    photoUrl(path).then((value) => { if (active) setUrl(value); });
    return () => { active = false; };
  }, [path]);
  return url;
}

export function MarketPhoto({ path, alt, className }: { path: string | null | undefined; alt: string; className?: string }) {
  const url = usePhotoUrl(path);
  if (!path) return <div className={`grid place-items-center bg-secondary text-muted-foreground ${className ?? ""}`} aria-label={alt}><ImageOff size={22} /></div>;
  return url ? <img src={url} alt={alt} loading="lazy" className={`object-cover ${className ?? ""}`} /> : <div className={`animate-pulse bg-secondary ${className ?? ""}`} />;
}

/** Downscale a photo in the browser and store it under the uploader's own folder; returns the stored path. */
export async function uploadMarketPhoto(userId: string, file: File): Promise<string> {
  let blob: Blob = file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("encode")), "image/jpeg", 0.86));
  } catch { /* keep the original file when the browser cannot decode it */ }
  const path = `${userId}/${crypto.randomUUID()}.${blob === file ? (file.name.split(".").pop() || "jpg").toLowerCase() : "jpg"}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || file.type, upsert: false });
  if (error) throw error;
  return path;
}

export async function removeMarketPhotos(paths: string[]) {
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
}
