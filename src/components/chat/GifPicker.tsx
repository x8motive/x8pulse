import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Search } from "lucide-react";
import { searchGifs, type GifResult } from "@/lib/gif.functions";

interface GifPickerProps {
  onPick: (gif: GifResult) => void | Promise<void>;
}

export function GifPicker({ onPick }: GifPickerProps) {
  const fetchGifs = useServerFn(searchGifs);
  const [query, setQuery] = useState("");
  const [gifs, setGifs] = useState<GifResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);

  useEffect(() => {
    const id = ++reqId.current;
    setLoading(true);
    const t = window.setTimeout(() => {
      fetchGifs({ data: { query, offset: 0 } })
        .then((r) => {
          if (id !== reqId.current) return;
          setGifs(r.gifs);
          setError(r.error);
        })
        .catch(() => {
          if (id === reqId.current) setError("Couldn't load GIFs right now.");
        })
        .finally(() => {
          if (id === reqId.current) setLoading(false);
        });
    }, query ? 350 : 0);
    return () => window.clearTimeout(t);
  }, [query, fetchGifs]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="relative px-2 pt-2">
        <Search className="pointer-events-none absolute left-4 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search GIFs"
          aria-label="Search GIFs"
          className="cyber-input h-9 w-full rounded-xl pl-8 pr-3 text-sm text-foreground placeholder:text-muted-foreground outline-hidden"
        />
      </div>
      <div className="scrollbar-thin mt-2 min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {loading && gifs.length === 0 ? (
          <div className="grid h-full place-items-center"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
        ) : error ? (
          <div className="grid h-full place-items-center px-4 text-center text-sm text-muted-foreground">{error}</div>
        ) : gifs.length === 0 ? (
          <div className="grid h-full place-items-center text-sm text-muted-foreground">No GIFs found</div>
        ) : (
          <div className="columns-2 gap-1.5">
            {gifs.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onPick(g)}
                className="mb-1.5 block w-full overflow-hidden rounded-lg bg-white/5 hover:ring-2 hover:ring-primary"
                aria-label={`Send GIF: ${g.title}`}
              >
                <img src={g.previewUrl} alt={g.title} loading="lazy" className="block h-auto w-full" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="px-2 pb-1.5 text-right text-[10px] text-muted-foreground">Powered by KLIPY</div>
    </div>
  );
}
