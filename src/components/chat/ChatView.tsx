import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { parseFileMeta, withFileMeta } from "@/lib/fileMeta";
import { supabase } from "@/integrations/supabase/client";
import { MessageBubble, type MessageData } from "./MessageBubble";
import { MessageInput, type ReplyContext } from "./MessageInput";
import { Avatar } from "./Avatar";
import { PhotoPreview } from "./PhotoPreview";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { format, isToday, isYesterday } from "date-fns";
import { markConversationRead } from "@/lib/chat.functions";
import { pushNewMessage } from "@/lib/push.functions";
import { registerGifShare, type GifResult } from "@/lib/gif.functions";
import { useServerFn } from "@tanstack/react-start";

import { usePresenceMap, presenceStatus } from "@/hooks/usePresence";
import { cn } from "@/lib/utils";
import { profileBadgeLabel } from "@/lib/profileBadges";




interface ChatViewProps {
  conversationId: string;
  currentUserId: string;
  other: { id: string; username: string; displayName: string; avatarUrl: string | null };
  /** Present for group chats: member id -> display name (excluding me). */
  group?: { members: Record<string, string> };
  onBack?: () => void;
  onOpenProfilePic?: (url: string | null) => void;
}

interface MemberReadInfo { user_id: string; last_read_at: string }

export function ChatView({ conversationId, currentUserId, other, group, onBack, onOpenProfilePic }: ChatViewProps) {
  const [messages, setMessages] = useState<MessageData[]>([]);
  const [reply, setReply] = useState<ReplyContext | null>(null);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [otherLastRead, setOtherLastRead] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [otherTyping, setOtherTyping] = useState<string | false>(false);
  const trackGifShare = useServerFn(registerGifShare);
  const nameOf = (uid: string) => group?.members[uid] ?? other.displayName;
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef(0);
  const keepScrollRef = useRef<number | null>(null);

  const presence = usePresenceMap(useMemo(() => [other.id], [other.id]));
  const status = presenceStatus(presence[other.id]);
  const messagePreview = (message: Pick<MessageData, "image_url" | "content">) =>
    message.image_url
      ? parseFileMeta(message.image_url)?.kind === "gif"
        ? "🎞 GIF"
        : parseFileMeta(message.image_url)?.t.startsWith("audio/")
          ? "🎙 Voice message"
          : "📷 Photo"
      : (message.content ?? "");



  const replyMap = useMemo(() => {
    const map = new Map<string, MessageData>();
    for (const m of messages) map.set(m.id, m);
    return map;
  }, [messages]);

  const MESSAGE_PAGE = 50;

  type MessageRow = Omit<MessageData, "reactions" | "pending"> & { conversation_id?: string };

  const withReactions = async (rows: MessageRow[]): Promise<MessageData[]> => {
    const ids = rows.map((m) => m.id);
    if (ids.length === 0) return [];
    const { data: reacts } = await supabase
      .from("message_reactions")
      .select("message_id, user_id, emoji")
      .in("message_id", ids);
    const byMsg = new Map<string, { user_id: string; emoji: string }[]>();
    for (const r of reacts ?? []) {
      const arr = byMsg.get(r.message_id) ?? [];
      arr.push({ user_id: r.user_id, emoji: r.emoji });
      byMsg.set(r.message_id, arr);
    }
    return rows.map((m) => ({ ...m, reactions: byMsg.get(m.id) ?? [] }));
  };

  const MSG_COLS = "id, content, image_url, sender_id, created_at, edited_at, deleted_for_everyone, reply_to";

  /** Initial (or reconnect) load: newest page only. */
  const loadMessages = async () => {
    const { data: msgs } = await supabase
      .from("messages")
      .select(MSG_COLS)
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(MESSAGE_PAGE);
    const rows = ((msgs ?? []) as MessageRow[]).slice().reverse();
    setHasMore(rows.length === MESSAGE_PAGE);
    const serverMsgs = await withReactions(rows);
    setMessages((prev) => {
      const pending = prev.filter((m) => m.pending && !serverMsgs.some((s) =>
        s.sender_id === m.sender_id && s.content === m.content && s.image_url === m.image_url,
      ));
      return [...serverMsgs, ...pending];
    });
  };

  const loadOlder = async () => {
    const oldest = messages.find((m) => !m.pending);
    if (!oldest || loadingOlder) return;
    setLoadingOlder(true);
    const el = scrollerRef.current;
    const prevHeight = el?.scrollHeight ?? 0;
    const { data: msgs } = await supabase
      .from("messages")
      .select(MSG_COLS)
      .eq("conversation_id", conversationId)
      .lt("created_at", oldest.created_at)
      .order("created_at", { ascending: false })
      .limit(MESSAGE_PAGE);
    const rows = ((msgs ?? []) as MessageRow[]).slice().reverse();
    setHasMore(rows.length === MESSAGE_PAGE);
    const older = await withReactions(rows);
    keepScrollRef.current = prevHeight;
    setMessages((prev) => [...older, ...prev]);
    setLoadingOlder(false);
  };

  const loadOtherRead = async () => {
    if (group) return;
    const { data } = await supabase
      .from("conversation_members")
      .select("user_id, last_read_at")
      .eq("conversation_id", conversationId)
      .eq("user_id", other.id)
      .maybeSingle<MemberReadInfo>();
    if (data) setOtherLastRead(data.last_read_at);
  };

  /** Debounced + visibility-gated so incoming bursts don't write once per message. */
  const markReadTimerRef = useRef<number | null>(null);
  const markRead = () => {
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    if (markReadTimerRef.current) window.clearTimeout(markReadTimerRef.current);
    markReadTimerRef.current = window.setTimeout(() => {
      void markConversationRead({ data: { conversationId } }).catch(() => {});
    }, 1200);
  };

  useEffect(() => {
    loadMessages();
    loadOtherRead();
    markRead();

    const upsertMessage = (row: MessageRow) => {
      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === row.id);
        if (idx >= 0) {
          const next = prev.slice();
          next[idx] = { ...next[idx]!, ...row, pending: false };
          return next;
        }
        // Replace the matching optimistic entry, if any.
        const pendingIdx = prev.findIndex(
          (m) => m.pending && m.sender_id === row.sender_id && m.content === row.content && m.image_url === row.image_url,
        );
        const entry: MessageData = { ...row, reactions: [] };
        if (pendingIdx >= 0) {
          const next = prev.slice();
          next[pendingIdx] = entry;
          return next;
        }
        return [...prev, entry];
      });
    };

    const channel = supabase
      .channel(`conv-${conversationId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` }, (payload) => {
        upsertMessage(payload.new as MessageRow);
        markRead();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` }, (payload) => {
        upsertMessage(payload.new as MessageRow);
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (payload) => {
        const old = payload.old as { id?: string };
        if (!old?.id) return;
        setMessages((prev) => prev.filter((m) => m.id !== old.id));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" }, (payload) => {
        const row = (payload.new ?? payload.old) as { message_id?: string; user_id?: string; emoji?: string };
        if (!row?.message_id || !row.user_id) return;
        const reactorId = row.user_id;
        setMessages((prev) => {
          const idx = prev.findIndex((m) => m.id === row.message_id);
          if (idx < 0) return prev; // reaction for a message we don't hold — ignore
          const msg = prev[idx]!;
          const others = msg.reactions.filter((r) => r.user_id !== reactorId);
          const nextReactions =
            payload.eventType === "DELETE" || !row.emoji
              ? others
              : [...others, { user_id: reactorId, emoji: row.emoji }];
          const next = prev.slice();
          next[idx] = { ...msg, reactions: nextReactions };
          return next;
        });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversation_members", filter: `conversation_id=eq.${conversationId}` }, () => {
        loadOtherRead();
      })
      .on("broadcast", { event: "typing" }, (payload) => {
        const p = payload.payload as { userId: string };
        if (group ? p.userId !== currentUserId : p.userId === other.id) {
          setOtherTyping(group ? (group.members[p.userId] ?? "Someone") : "typing");
          if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = window.setTimeout(() => setOtherTyping(false), 2500);
        }
      })
      .on("broadcast", { event: "stop_typing" }, (payload) => {
        const p = payload.payload as { userId: string };
        if (group ? p.userId !== currentUserId : p.userId === other.id) setOtherTyping(false);
      })
      .subscribe();
    channelRef.current = channel;

    return () => {
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      if (markReadTimerRef.current) window.clearTimeout(markReadTimerRef.current);
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  const emitTyping = () => {
    const now = Date.now();
    if (now - lastTypingSentRef.current < 1500) return;
    lastTypingSentRef.current = now;
    channelRef.current?.send({ type: "broadcast", event: "typing", payload: { userId: currentUserId } });
  };
  const emitStopTyping = () => {
    lastTypingSentRef.current = 0;
    channelRef.current?.send({ type: "broadcast", event: "stop_typing", payload: { userId: currentUserId } });
  };

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    if (keepScrollRef.current !== null) {
      // Preserve position after prepending older history.
      el.scrollTop = el.scrollHeight - keepScrollRef.current;
      keepScrollRef.current = null;
      return;
    }
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  const send = async (text: string, replyTo: string | null) => {
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const optimistic: MessageData = {
      id: tempId,
      content: text,
      image_url: null,
      sender_id: currentUserId,
      created_at: new Date().toISOString(),
      edited_at: null,
      deleted_for_everyone: false,
      reply_to: replyTo,
      reactions: [],
      pending: true,
    };
    setMessages((prev) => [...prev, optimistic]);
    setReply(null);
    emitStopTyping();
    const { data: inserted, error } = await supabase.from("messages").insert({
      conversation_id: conversationId,
      sender_id: currentUserId,
      content: text,
      reply_to: replyTo,
    }).select("id").single();
    if (error) {
      toast.error("Failed to send: " + error.message);
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      return;
    }
    if (inserted?.id) void pushNewMessage({ data: { messageId: inserted.id } }).catch(() => {});
    // Realtime will refresh and dedupe the pending entry

  };


  const sendImage = async (file: File, asDocument = false) => {
    if (!asDocument && !file.type.startsWith("image/")) {
      toast.error("Only images allowed");
      return;
    }
    const ext = file.name.split(".").pop() || "bin";
    const path = `${currentUserId}/${conversationId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const tId = asDocument ? toast.loading(`Uploading ${file.name}…`) : undefined;
    // Original file bytes are uploaded untouched — full resolution, no compression.
    const { error: upErr } = await supabase.storage.from("chat-photos").upload(path, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });
    if (tId !== undefined) toast.dismiss(tId);
    if (upErr) { toast.error("Upload failed: " + upErr.message); return; }
    const { data: signed } = await supabase.storage.from("chat-photos").createSignedUrl(path, 60 * 60 * 24 * 365 * 5);
    let url = signed?.signedUrl ?? null;
    if (url && asDocument) url = withFileMeta(url, { n: file.name, t: file.type, s: file.size });
    if (!url) { toast.error("Could not create URL"); return; }
    const { data: inserted, error } = await supabase.from("messages").insert({
      conversation_id: conversationId,
      sender_id: currentUserId,
      content: null,
      image_url: url,
      reply_to: reply?.id ?? null,
    }).select("id").single();
    if (error) toast.error("Failed to send: " + error.message);
    else if (inserted?.id) void pushNewMessage({ data: { messageId: inserted.id } }).catch(() => {});

    setReply(null);
  };

  const sendVoice = async (file: File) => sendImage(file, true);

  const sendGif = async (gif: GifResult) => {
    const imageUrl = withFileMeta(gif.url, {
      n: gif.title || "GIF",
      t: "image/gif",
      s: 0,
      kind: "gif",
    });
    const replyTo = reply?.id ?? null;
    const tempId = `tmp-gif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setMessages((prev) => [...prev, {
      id: tempId,
      content: "🎞 GIF",
      image_url: imageUrl,
      sender_id: currentUserId,
      created_at: new Date().toISOString(),
      edited_at: null,
      deleted_for_everyone: false,
      reply_to: replyTo,
      reactions: [],
      pending: true,
    }]);
    setReply(null);
    emitStopTyping();

    const { data: inserted, error } = await supabase.from("messages").insert({
      conversation_id: conversationId,
      sender_id: currentUserId,
      content: "🎞 GIF",
      image_url: imageUrl,
      reply_to: replyTo,
    }).select("id").single();
    if (error) {
      toast.error("GIF failed to send: " + error.message);
      setMessages((prev) => prev.filter((message) => message.id !== tempId));
      return;
    }
    if (inserted?.id) {
      void pushNewMessage({ data: { messageId: inserted.id } }).catch(() => {});
      if (gif.slug) void trackGifShare({ data: { slug: gif.slug } }).catch(() => {});
    }
  };


  const saveEdit = async (text: string) => {
    if (!editing) return;
    const { error } = await supabase.from("messages").update({ content: text, edited_at: new Date().toISOString() }).eq("id", editing.id);
    if (error) toast.error("Edit failed");
    setEditing(null);
  };

  const deleteMessage = useCallback(async (id: string) => {
    const { error } = await supabase.from("messages").update({ content: "", deleted_for_everyone: true }).eq("id", id);
    if (error) toast.error("Delete failed");
  }, []);

  const react = useCallback(async (msgId: string, emoji: string) => {
    const { error } = await supabase.from("message_reactions").upsert(
      { message_id: msgId, user_id: currentUserId, emoji },
      { onConflict: "message_id,user_id" },
    );
    if (error) toast.error("Reaction failed");
  }, [currentUserId]);
  const unreact = useCallback(async (msgId: string) => {
    await supabase.from("message_reactions").delete().eq("message_id", msgId).eq("user_id", currentUserId);
  }, [currentUserId]);

  const openImage = useCallback((url: string) => { setPhotoUrl(url); setPhotoOpen(true); }, []);

  // Group by date
  const grouped = useMemo(() => {
    const groups: { label: string; items: MessageData[] }[] = [];
    let currentLabel = "";
    for (const m of messages) {
      const d = new Date(m.created_at);
      const label = isToday(d) ? "Today" : isYesterday(d) ? "Yesterday" : format(d, "MMMM d, yyyy");
      if (label !== currentLabel) {
        groups.push({ label, items: [m] });
        currentLabel = label;
      } else {
        groups[groups.length - 1]!.items.push(m);
      }
    }
    return groups;
  }, [messages]);

  return (
    <div className="flex h-full w-full min-w-0 flex-1 flex-col bg-transparent">
      {/* Header */}
      <div className="neon-frame relative z-10 m-2 flex items-center gap-3 bg-black/70 px-3 py-2.5 sm:px-4">
        {onBack && (
          <button onClick={onBack} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10 md:hidden" aria-label="Back">
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <div className="relative shrink-0">
          <Avatar path={other.avatarUrl} name={other.displayName} size={40} onClick={() => onOpenProfilePic?.(other.avatarUrl)} />
          {!group && status.online && (
            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#0a0a0a] bg-emerald-500" aria-label="Active now" />
          )}
        </div>
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate font-semibold text-foreground">{other.displayName}</span>
            {profileBadgeLabel(other.id) && (
              <span className="shrink-0 text-[10px] font-semibold text-emerald-400">{profileBadgeLabel(other.id)}</span>
            )}
          </div>
          {otherTyping ? (
            <div className="flex items-center gap-1.5 truncate text-xs text-primary">
              <span className="typing-dots"><i /><i /><i /></span>
              <span>{group && otherTyping ? `${otherTyping} is typing…` : "typing…"}</span>
            </div>
          ) : (
            <div className={cn("truncate text-xs", status.online ? "text-emerald-500" : "text-muted-foreground")}>
              {group ? `${Object.keys(group.members).length + 1} members` : status.online ? "Active now" : status.label}
            </div>
          )}
        </div>

      </div>

      {/* Messages */}
      <div ref={scrollerRef} className="flex-1 overflow-y-auto bg-transparent px-2 py-4 scrollbar-thin sm:px-6">
        <div className="flex w-full flex-col gap-2">
          {hasMore && (
            <button
              type="button"
              onClick={() => void loadOlder()}
              disabled={loadingOlder}
              className="mx-auto mb-2 rounded-full border border-white/10 bg-black/40 px-4 py-1 text-[11px] text-muted-foreground hover:text-foreground disabled:opacity-60"
            >
              {loadingOlder ? "Loading…" : "Load earlier messages"}
            </button>
          )}
          {grouped.map((g) => (
            <div key={g.label} className="flex flex-col gap-2">
              <div className="my-2 self-center rounded-full bg-black/40 px-3 py-0.5 text-[11px] text-muted-foreground border border-white/10">{g.label}</div>
              {g.items.map((m) => {
                const isMe = m.sender_id === currentUserId;
                const read = isMe && otherLastRead ? new Date(otherLastRead) >= new Date(m.created_at) : false;
                const replyMsg = m.reply_to ? replyMap.get(m.reply_to) : null;
                const replyPreview = replyMsg
                  ? {
                      senderName: replyMsg.sender_id === currentUserId ? "You" : nameOf(replyMsg.sender_id),
                      preview: replyMsg.deleted_for_everyone ? "Deleted message" : messagePreview(replyMsg),
                    }
                  : null;
                return (
                  <div key={m.id} className="flex flex-col">
                  {group && !isMe && (
                    <span className="ml-3 mb-0.5 text-[10px] font-semibold text-primary">{nameOf(m.sender_id)}</span>
                  )}
                  <MessageBubble
                    key={m.id}
                    message={m}
                    isMe={isMe}
                    read={read}
                    replyPreview={replyPreview}
                    currentUserId={currentUserId}
                    onOpenImage={openImage}
                    onReact={(e) => react(m.id, e)}
                    onUnreact={() => unreact(m.id)}
                    onReply={() => setReply({
                      id: m.id,
                      senderName: isMe ? "Yourself" : nameOf(m.sender_id),
                      preview: messagePreview(m),
                    })}
                    onEdit={() => setEditing({ id: m.id, text: m.content ?? "" })}
                    onDelete={() => deleteMessage(m.id)}
                  />
                  </div>
                );

              })}
            </div>
          ))}
          {messages.length === 0 && (
            <div className="mt-20 text-center text-sm text-muted-foreground">
              {group ? "Say hi to the group 👋" : `Say hi to ${other.displayName} 👋`}
            </div>
          )}
        </div>
      </div>

      <MessageInput
        onSend={send}
        onSendImage={sendImage}
        onSendVoice={sendVoice}
        onSendGif={sendGif}
        onTyping={emitTyping}
        onStopTyping={emitStopTyping}
        replyTo={reply}
        onReplyCancel={() => setReply(null)}
        editingText={editing?.text ?? null}
        onEditCancel={() => setEditing(null)}
        onEditSave={saveEdit}
      />

      <PhotoPreview url={photoUrl} open={photoOpen} onOpenChange={setPhotoOpen} />
    </div>
  );
}

