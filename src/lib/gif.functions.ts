import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface GifResult {
  id: string;
  title: string;
  previewUrl: string;
  url: string;
  width: number;
  height: number;
}

interface GiphyImage { url?: string; width?: string; height?: string }
interface GiphyItem {
  id: string;
  title?: string;
  images?: Record<string, GiphyImage | undefined>;
}

export const searchGifs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ query: z.string().max(80).default(""), offset: z.number().int().min(0).max(4000).default(0) }).parse(data),
  )
  .handler(async ({ data }): Promise<{ gifs: GifResult[]; error: string | null }> => {
    const key = process.env["GIPHY_API_KEY"];
    if (!key) return { gifs: [], error: "GIFs aren't set up yet." };
    const q = data.query.trim();
    const params = new URLSearchParams({ api_key: key, limit: "24", offset: String(data.offset), rating: "pg-13" });
    if (q) params.set("q", q);
    const endpoint = q ? "search" : "trending";
    try {
      const res = await fetch(`https://api.giphy.com/v1/gifs/${endpoint}?${params.toString()}`);
      if (!res.ok) {
        console.error("GIPHY error", res.status, await res.text().catch(() => ""));
        return { gifs: [], error: "Couldn't load GIFs right now." };
      }
      const json = (await res.json()) as { data?: GiphyItem[] };
      const gifs: GifResult[] = [];
      for (const item of json.data ?? []) {
        const full = item.images?.["downsized_medium"] ?? item.images?.["original"];
        const preview = item.images?.["fixed_width_downsampled"] ?? item.images?.["fixed_width"] ?? full;
        if (!full?.url || !preview?.url) continue;
        gifs.push({
          id: item.id,
          title: item.title ?? "GIF",
          previewUrl: preview.url,
          url: full.url,
          width: Number(full.width ?? 0),
          height: Number(full.height ?? 0),
        });
      }
      return { gifs, error: null };
    } catch (e) {
      console.error("GIPHY fetch failed", e);
      return { gifs: [], error: "Couldn't load GIFs right now." };
    }
  });
