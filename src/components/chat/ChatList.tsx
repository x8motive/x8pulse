import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar } from "./Avatar";
import { cn } from "@/lib/utils";
import { formatDistanceToNowStrict } from "date-fns";
import { usePresenceMap, presenceStatus } from "@/hooks/usePresence";
import { profileBadgeLabel } from "@/lib/profileBadges";


export interface ChatListItem {
  conversationId: string;
  otherUserId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  lastMessage: string | null;
  lastMessageAt: string;
  unread: number;
  isGroup?: boolean;
  members?: Record<string, string>;
}

interface ChatListProps {
  currentUserId: string;
  activeConversationId: string | null;
  onSelect: (item: ChatListItem) => void;
}

export function ChatList({ currentUserId, activeConversationId, onSelect }: ChatListProps) {
  const [items, setItems] = useState<ChatListItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    // Get my memberships
    const { data: mine } = await supabase
      .from("conversation_members")
      .select("conversation_id, last_read_at")
      .eq("user_id", currentUserId);
    const convIds = (mine ?? []).map((m) => m.conversation_id);
    if (convIds.length === 0) { setItems([]); setLoading(false); return; }

    const lastReadMap = new Map((mine ?? []).map((m) => [m.conversation_id, m.last_read_at as string]));

    const [{ data: convs }, { data: others }] = await Promise.all([
      supabase.from("conversations").select("id, last_message_at, last_message_preview, is_group, name").in("id", convIds),
      supabase.from("conversation_members").select("conversation_id, user_id").in("conversation_id", convIds).neq("user_id", currentUserId),
    ]);

    const otherIds = Array.from(new Set((others ?? []).map((o) => o.user_id)));
    const { data: profs } = await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", otherIds);
    const profMap = new Map((profs ?? []).map((p) => [p.id, p]));
    const otherByConv = new Map((others ?? []).map((o) => [o.conversation_id, o.user_id]));
    const membersByConv = new Map<string, Record<string, string>>();
    for (const o of others ?? []) {
      const rec = membersByConv.get(o.conversation_id) ?? {};
      rec[o.user_id] = profMap.get(o.user_id)?.display_name ?? "Member";
      membersByConv.set(o.conversation_id, rec);
    }

    // Unread counts computed server-side (head-only COUNT), never by pulling
    // every message row down to the client.
    const unreadEntries = await Promise.all(
      convIds.map(async (cid) => {
        const lr = lastReadMap.get(cid);
        let q = supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .eq("conversation_id", cid)
          .neq("sender_id", currentUserId);
        if (lr) q = q.gt("created_at", lr);
        const { count } = await q;
        return [cid, count ?? 0] as const;
      }),
    );
    const unreadMap = new Map<string, number>(unreadEntries);

    const list: ChatListItem[] = (convs ?? [])
      .map((c): ChatListItem | null => {
        if (c.is_group) {
          return {
            conversationId: c.id,
            otherUserId: "",
            username: "",
            displayName: c.name ?? "Group",
            avatarUrl: null,
            lastMessage: c.last_message_preview,
            lastMessageAt: c.last_message_at,
            unread: unreadMap.get(c.id) ?? 0,
            isGroup: true,
            members: membersByConv.get(c.id) ?? {},
          };
        }
        const otherId = otherByConv.get(c.id);
        const prof = otherId ? profMap.get(otherId) : undefined;
        if (!otherId || !prof) return null;
        return {
          conversationId: c.id,
          otherUserId: otherId,
          username: prof.username,
          displayName: prof.display_name,
          avatarUrl: prof.avatar_url,
          lastMessage: c.last_message_preview,
          lastMessageAt: c.last_message_at,
          unread: unreadMap.get(c.id) ?? 0,
        };
      })
      .filter((x): x is ChatListItem => x !== null)
      .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());

    setItems(list);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // Coalesce bursts of realtime events into a single refresh.
    let timer: number | null = null;
    const schedule = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => { void load(); }, 500);
    };
    const channel = supabase
      .channel(`chatlist-${currentUserId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversations" }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "conversation_members", filter: `user_id=eq.${currentUserId}` }, schedule)
      .subscribe();
    return () => {
      if (timer) window.clearTimeout(timer);
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId]);


  const otherIds = useMemo(() => items.filter((i) => !i.isGroup).map((i) => i.otherUserId), [items]);
  const presence = usePresenceMap(otherIds);

  if (loading) {
    return <div className="p-6 text-center text-sm text-muted-foreground">Loading conversations…</div>;
  }
  if (items.length === 0) {
    return <div className="p-6 text-center text-sm text-muted-foreground">No conversations yet. Search for a user to start.</div>;
  }

  return (

    <ul className="flex flex-col gap-1 p-2">
      {items.map((it) => {
        const active = it.conversationId === activeConversationId;
        const status = it.isGroup ? { online: false, label: `${Object.keys(it.members ?? {}).length + 1} members` } : presenceStatus(presence[it.otherUserId]);
        return (
          <li key={it.conversationId}>
            <button
              type="button"
              onClick={() => onSelect(it)}
              className={cn(
                "chat-card flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left",
                active && "is-active",
              )}
            >

              <div className="relative shrink-0">
                <Avatar path={it.avatarUrl} name={it.displayName} size={48} />
                {status.online && (
                  <span
                    className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-sidebar bg-emerald-500"
                    aria-label="Active now"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-medium">{it.displayName}</span>
                    {!it.isGroup && profileBadgeLabel(it.otherUserId) && (
                      <span className="shrink-0 text-[9px] font-semibold text-emerald-400">{profileBadgeLabel(it.otherUserId)}</span>
                    )}
                  </span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">
                    {formatDistanceToNowStrict(new Date(it.lastMessageAt), { addSuffix: false })}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-muted-foreground">
                    {it.lastMessage || `@${it.username}`}
                  </span>
                  {it.unread > 0 && (
                    <span className="ml-2 shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                      {it.unread}
                    </span>
                  )}
                </div>
                <div className={cn("mt-0.5 truncate text-[10px]", status.online ? "text-emerald-500" : "text-muted-foreground/70")}>
                  {status.label}
                </div>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

