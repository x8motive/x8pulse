import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar } from "./Avatar";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { isFounderProfile } from "@/lib/profileBadges";

interface UserSearchProps {
  currentUserId: string;
  onSelect: (userId: string) => void;
  onQueryChange?: (q: string) => void;
}


interface SearchResult {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

export function UserSearch({ currentUserId, onSelect, onQueryChange }: UserSearchProps) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onQueryChange?.(q);
  }, [q, onQueryChange]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const term = q.trim().toLowerCase();
    if (!term) { setResults([]); return; }
    debounceRef.current = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .ilike("username", `%${term}%`)
        .neq("id", currentUserId)
        .limit(15);
      setResults((data ?? []) as SearchResult[]);
    }, 180);
  }, [q, currentUserId]);


  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder="Search by username…"
          className="pl-9 pr-9 bg-muted/50 border-transparent focus-visible:bg-card"
        />
        {q && (
          <button
            type="button"
            onClick={() => { setQ(""); setResults([]); }}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
            aria-label="Clear"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && q && (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-xl border bg-popover shadow-xl">
          {results.length === 0 ? (
            <div className="p-4 text-center text-sm text-muted-foreground">No users found</div>
          ) : (
            <ul className="max-h-80 overflow-y-auto scrollbar-thin">
              {results.map((u) => (
                <li key={u.id}>
                  <button
                    type="button"
                    onClick={() => { onSelect(u.id); setQ(""); setResults([]); setOpen(false); }}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-accent"
                  >
                    <Avatar path={u.avatar_url} name={u.display_name} size={40} />
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate font-medium">{u.display_name}</span>
                        {isFounderProfile(u.id) && (
                          <span className="shrink-0 text-[9px] font-semibold text-emerald-400">Founder and CEO</span>
                        )}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">@{u.username}</div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
