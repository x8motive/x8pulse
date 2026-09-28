import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar } from "./Avatar";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { createGroupConversation } from "@/lib/chat.functions";

interface Person { id: string; username: string; display_name: string; avatar_url: string | null }

export function NewGroupDialog({ open, onOpenChange, onCreated }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: (conversationId: string, name: string) => void;
}) {
  const [name, setName] = useState("");
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  const [picked, setPicked] = useState<Person[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const term = q.trim().toLowerCase();
    if (!term) { setResults([]); return; }
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc("search_profiles", { _term: term } as never);
      setResults((data ?? []) as Person[]);
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => { if (!open) { setName(""); setQ(""); setPicked([]); setResults([]); } }, [open]);

  const toggle = (p: Person) =>
    setPicked((cur) => (cur.some((x) => x.id === p.id) ? cur.filter((x) => x.id !== p.id) : [...cur, p]));

  const create = async () => {
    setBusy(true);
    try {
      const { conversationId } = await createGroupConversation({ data: { name: name.trim(), members: picked.map((p) => p.id) } });
      onCreated(conversationId, name.trim());
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create group");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>New group</DialogTitle></DialogHeader>
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Group name" />
        {picked.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {picked.map((p) => (
              <button key={p.id} type="button" onClick={() => toggle(p)} className="flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary">
                {p.display_name} <X className="h-3 w-3" />
              </button>
            ))}
          </div>
        )}
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add people by username…" />
        <ul className="max-h-60 overflow-y-auto scrollbar-thin">
          {results.map((u) => {
            const on = picked.some((x) => x.id === u.id);
            return (
              <li key={u.id}>
                <button type="button" onClick={() => toggle(u)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-accent">
                  <Avatar path={u.avatar_url} name={u.display_name} size={32} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{u.display_name}</div>
                    <div className="truncate text-xs text-muted-foreground">@{u.username}</div>
                  </div>
                  {on && <Check className="h-4 w-4 text-primary" />}
                </button>
              </li>
            );
          })}
        </ul>
        <Button disabled={busy || !name.trim() || picked.length === 0} onClick={() => void create()}>
          {busy ? "Creating…" : `Create group${picked.length ? ` (${picked.length + 1})` : ""}`}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
