import { supabase } from "@/integrations/supabase/client";

// Signed URL cache for avatars
const urlCache = new Map<string, { url: string; expires: number }>();

export async function getAvatarUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const cached = urlCache.get(path);
  const now = Date.now();
  if (cached && cached.expires > now) return cached.url;
  const { data } = await supabase.storage.from("avatars").createSignedUrl(path, 60 * 60);
  if (!data?.signedUrl) return null;
  urlCache.set(path, { url: data.signedUrl, expires: now + 55 * 60 * 1000 });
  return data.signedUrl;
}

export function clearAvatarCache(path?: string) {
  if (path) urlCache.delete(path);
  else urlCache.clear();
}

// Compress to <= maxDim px square, output JPEG blob
export async function compressImage(file: File, maxDim = 512, quality = 0.85): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bmp, 0, 0, w, h);
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("compress failed"))), "image/jpeg", quality);
  });
}

export function initials(name?: string | null) {
  if (!name) return "?";
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}

export const REACTION_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏", "🔥"] as const;
export const REACTION_EMOJIS_STORAGE_KEY = "pulse-reaction-emojis-v1";
export const MAX_QUICK_REACTIONS = 12;

export function getQuickReactionEmojis(): string[] {
  if (typeof window === "undefined") return [...REACTION_EMOJIS];
  try {
    const saved = window.localStorage.getItem(REACTION_EMOJIS_STORAGE_KEY);
    if (!saved) return [...REACTION_EMOJIS];
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [...REACTION_EMOJIS];
    return parsed.filter((item): item is string => typeof item === "string" && item.length > 0).slice(0, MAX_QUICK_REACTIONS);
  } catch {
    return [...REACTION_EMOJIS];
  }
}

export function saveQuickReactionEmojis(emojis: string[]): string[] {
  const unique = [...new Set(emojis)].slice(0, MAX_QUICK_REACTIONS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(REACTION_EMOJIS_STORAGE_KEY, JSON.stringify(unique));
      window.dispatchEvent(new Event("pulse-reaction-emojis-change"));
    } catch {
      // Keep the current reaction choices usable if storage is unavailable.
    }
  }
  return unique;
}
