import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface GifResult {
  id: string;
  slug?: string;
  title: string;
  previewUrl: string;
  url: string;
  width: number;
  height: number;
}

interface KlipyRendition {
  gif?: { url?: string; width?: number | string; height?: number | string };
}
interface KlipyItem {
  id?: number | string;
  slug?: string;
  title?: string;
  file?: Record<string, KlipyRendition | undefined>;
}
interface KlipyResponse {
  result?: boolean;
  data?: { data?: KlipyItem[] };
}

export const searchGifs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ query: z.string().max(80).default(""), offset: z.number().int().min(0).max(4000).default(0) }).parse(data),
  )
  .handler(async ({ data, context }): Promise<{ gifs: GifResult[]; error: string | null }> => {
    const lovableApiKey = process.env["LOVABLE_API_KEY"];
    const klipyApiKey = process.env["KLIPY_API_KEY"];
    if (!lovableApiKey || !klipyApiKey) return { gifs: [], error: "GIF search is not connected yet." };

    const q = data.query.trim();
    const params = new URLSearchParams({
      customer_id: context.userId,
      page: String(Math.floor(data.offset / 24) + 1),
      per_page: "24",
      content_filter: "medium",
      format_filter: "gif",
    });
    if (q) params.set("q", q);

    try {
      const endpoint = q ? "search" : "trending";
      const response = await fetch(`https://connector-gateway.lovable.dev/klipy/gifs/${endpoint}?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${lovableApiKey}`,
          "X-Connection-Api-Key": klipyApiKey,
        },
        redirect: "manual",
      });
      if (!response.ok) {
        const details = await response.text().catch(() => "");
        console.error(`KLIPY GIF search failed [${response.status}]: ${details.slice(0, 1000)}`);
        return { gifs: [], error: "Couldn't load GIFs right now." };
      }

      const json = (await response.json()) as KlipyResponse;
      if (!json.result) {
        console.error("KLIPY GIF search returned an unsuccessful result.");
        return { gifs: [], error: "Couldn't load GIFs right now." };
      }

      const gifs: GifResult[] = [];
      for (const item of json.data?.data ?? []) {
        const hd = item.file?.["hd"]?.gif;
        const md = item.file?.["md"]?.gif;
        const sm = item.file?.["sm"]?.gif;
        const xs = item.file?.["xs"]?.gif;
        const full = hd ?? md ?? sm ?? xs;
        const preview = md ?? sm ?? xs ?? hd;
        if (!full?.url?.startsWith("https://") || !preview?.url?.startsWith("https://")) continue;

        gifs.push({
          id: String(item.id ?? item.slug ?? full.url),
          ...(item.slug ? { slug: item.slug } : {}),
          title: item.title ?? "GIF",
          previewUrl: preview.url,
          url: full.url,
          width: Number(full.width ?? 0),
          height: Number(full.height ?? 0),
        });
      }
      return { gifs, error: null };
    } catch (e) {
      console.error("KLIPY GIF fetch failed", e);
      return { gifs: [], error: "Couldn't load GIFs right now." };
    }
  });

export const registerGifShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ slug: z.string().trim().min(1).max(200) }).parse(data))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const lovableApiKey = process.env["LOVABLE_API_KEY"];
    const klipyApiKey = process.env["KLIPY_API_KEY"];
    if (!lovableApiKey || !klipyApiKey) return { ok: false };

    const params = new URLSearchParams({ customer_id: context.userId });
    try {
      const response = await fetch(
        `https://connector-gateway.lovable.dev/klipy/gifs/share/${encodeURIComponent(data.slug)}?${params.toString()}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${lovableApiKey}`,
            "X-Connection-Api-Key": klipyApiKey,
          },
          redirect: "manual",
        },
      );
      if (!response.ok) {
        const details = await response.text().catch(() => "");
        console.error(`KLIPY GIF share registration failed [${response.status}]: ${details.slice(0, 1000)}`);
        return { ok: false };
      }
      const body = (await response.json()) as { result?: boolean };
      return { ok: body.result === true };
    } catch (error) {
      console.error("KLIPY GIF share registration failed", error);
      return { ok: false };
    }
  });
