import { memo, useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { CheckCheck, MoreVertical, Reply as ReplyIcon, Pencil, Trash2, Copy, Smile, Forward, Pin, Loader2, FileText, Download, Plus, X } from "lucide-react";
import EmojiPicker, { EmojiStyle, Theme } from "emoji-picker-react";
import { cn } from "@/lib/utils";
import { getQuickReactionEmojis, REACTION_EMOJIS, saveQuickReactionEmojis } from "@/lib/chat";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "sonner";
import { parseFileMeta, stripFileMeta, formatBytes } from "@/lib/fileMeta";

export interface MessageData {
  id: string;
  content: string | null;
  image_url?: string | null;
  sender_id: string;
  created_at: string;
  edited_at: string | null;
  deleted_for_everyone: boolean;
  reply_to: string | null;
  reactions: { user_id: string; emoji: string }[];
  pending?: boolean;
}


interface ReplyPreview {
  senderName: string;
  preview: string;
}


interface MessageBubbleProps {
  message: MessageData;
  isMe: boolean;
  read: boolean;
  replyPreview: ReplyPreview | null;
  currentUserId: string;
  onReact: (emoji: string) => void;
  onUnreact: () => void;
  onReply: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onOpenImage?: (url: string) => void;
}


function MessageBubbleBase({
  message, isMe, read, replyPreview, currentUserId,
  onReact, onUnreact, onReply, onEdit, onDelete, onOpenImage,
}: MessageBubbleProps) {

  const [reactOpen, setReactOpen] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [reactArmed, setReactArmed] = useState(false);
  const [quickReactions, setQuickReactions] = useState<string[]>([...REACTION_EMOJIS]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuArmed, setMenuArmed] = useState(false);
  const longPressTimer = useRef<number | null>(null);
  const longPressFired = useRef(false);

  useEffect(() => {
    const syncQuickReactions = () => setQuickReactions(getQuickReactionEmojis());
    syncQuickReactions();
    window.addEventListener("storage", syncQuickReactions);
    window.addEventListener("pulse-reaction-emojis-change", syncQuickReactions);
    return () => {
      window.removeEventListener("storage", syncQuickReactions);
      window.removeEventListener("pulse-reaction-emojis-change", syncQuickReactions);
    };
  }, []);


  const myReaction = message.reactions.find((r) => r.user_id === currentUserId)?.emoji;

  if (message.deleted_for_everyone) {
    return (
      <div className={cn("flex", isMe ? "justify-end" : "justify-start")}>
        <div className="max-w-[80%] rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-xs italic text-muted-foreground">
          🚫 This message was deleted
        </div>
      </div>
    );
  }

  const reactionCounts = message.reactions.reduce<Record<string, number>>((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] ?? 0) + 1;
    return acc;
  }, {});

  const copy = () => {
    navigator.clipboard.writeText(message.content ?? "");
    toast.success("Copied");
  };


  const openMenu = () => { setMenuArmed(true); setMenuOpen(true); };

  const startLongPress = () => {
    longPressFired.current = false;
    longPressTimer.current = window.setTimeout(() => {
      longPressFired.current = true;
      openMenu();
    }, 450);
  };

  const cancelLongPress = () => {
    if (longPressTimer.current) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const menuItems = [
    { label: "Reply", icon: ReplyIcon, onClick: onReply, show: true },
    ...(isMe ? [{ label: "Edit", icon: Pencil, onClick: onEdit, show: true }] : []),
    { label: "Forward", icon: Forward, onClick: () => toast("Forward coming soon"), show: true },
    { label: "Copy", icon: Copy, onClick: copy, show: true },
    { label: "Pin", icon: Pin, onClick: () => toast("Pin coming soon"), show: true },
    ...(isMe ? [{ label: "Unsend", icon: Trash2, onClick: onDelete, show: true, danger: true }] : []),
  ];

  const iconBtn = "grid h-6 w-6 place-items-center rounded-full text-muted-foreground/70 hover:text-foreground hover:bg-accent/60 transition-colors";

  return (
    <div className={cn("group flex flex-col gap-1", isMe ? "items-end" : "items-start")}>
      <div className={cn("flex max-w-[85%] flex-col sm:max-w-[70%]", isMe ? "items-end" : "items-start")}>
        <div
          onContextMenu={(e) => { e.preventDefault(); openMenu(); }}
          onTouchStart={startLongPress}
          onTouchEnd={cancelLongPress}
          onTouchMove={cancelLongPress}
          onTouchCancel={cancelLongPress}
          onPointerDown={(e) => { if (e.pointerType === "touch") startLongPress(); }}
          onPointerUp={cancelLongPress}
          onPointerLeave={cancelLongPress}
          className={cn(
            "relative rounded-2xl border px-3 py-2 shadow-sm select-none",
            isMe
              ? "border-white/10 bg-bubble-me/75 text-bubble-me-foreground rounded-br-sm"
              : "border-white/10 bg-bubble-them/65 text-bubble-them-foreground rounded-bl-sm",
          )}
        >
          {replyPreview && (
            <div className={cn(
              "mb-1.5 rounded-md border-l-2 px-2 py-1 text-xs",
              isMe ? "border-white/60 bg-white/10" : "border-primary bg-black/20",
            )}>
              <div className="font-semibold opacity-90">{replyPreview.senderName}</div>
              <div className="truncate opacity-75">{replyPreview.preview}</div>
            </div>
          )}
          {message.image_url && (() => {
            const meta = parseFileMeta(message.image_url);
            if (!meta) return null;
            const href = stripFileMeta(message.image_url);
            if (meta.kind === "gif") {
              return (
                <button
                  type="button"
                  onClick={() => onOpenImage?.(href)}
                  className="mb-1 block max-w-full overflow-hidden rounded-xl border border-white/10"
                  aria-label={`View GIF: ${meta.n}`}
                >
                  <img
                    src={href}
                    alt={meta.n || "GIF"}
                    className="max-h-80 w-auto max-w-full object-contain"
                    loading="lazy"
                  />
                </button>
              );
            }
            return meta.t.startsWith("audio/")
              ? <VoiceMessage meta={meta} href={href} />
              : <DocumentCard meta={meta} href={href} />;
          })()}
          {message.image_url && !parseFileMeta(message.image_url) && (
            <button
              type="button"
              onClick={() => onOpenImage?.(message.image_url!)}
              className="mb-1 block overflow-hidden rounded-xl border border-white/10"
            >
              <img
                src={message.image_url}
                alt="Photo"
                className="max-h-80 w-auto max-w-full object-contain"
                loading="lazy"
              />
            </button>
          )}
          {message.content && parseFileMeta(message.image_url)?.kind !== "gif" && (
            <div className="whitespace-pre-wrap break-words text-sm">{renderWithLinks(message.content, isMe)}</div>
          )}

          <div className={cn("mt-0.5 flex items-center gap-1 text-[10px]", isMe ? "justify-end text-bubble-me-foreground/80" : "text-muted-foreground")}>
            {message.edited_at && <span className="italic">edited</span>}
            <span>{format(new Date(message.created_at), "HH:mm")}</span>
            {isMe && (
              message.pending
                ? <Loader2 className="h-3 w-3 animate-spin opacity-80" aria-label="Sending" />
                : <CheckCheck className={cn("h-3.5 w-3.5", read ? "text-sky-300" : "opacity-70")} />
            )}
          </div>
        </div>

        {/* Action row: 3-dots · reply · smile */}
        <div className={cn(
          "mt-1 flex items-center gap-1 opacity-60 transition-opacity md:opacity-0 md:group-hover:opacity-100",
          isMe ? "flex-row-reverse" : "flex-row",
        )}>
          {/* 3-dots menu (also opens on long-press / right-click).
              Popover trees are mounted lazily — with 50+ messages on screen,
              always-mounted Radix roots dominate render cost. */}
          {menuArmed ? (
            <Popover open={menuOpen} onOpenChange={setMenuOpen}>
              <PopoverTrigger asChild>
                <button className={iconBtn} aria-label="More">
                  <MoreVertical className="h-3.5 w-3.5" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="center"
                side="top"
                sideOffset={6}
                collisionPadding={12}
                data-msg-menu={isMe ? "me" : "them"}
                className="w-56 rounded-2xl border border-white/10 bg-black/70 p-1.5 shadow-xl"
              >
                <div className="px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
                  {format(new Date(message.created_at), "hh:mm a")}
                </div>
                <div className="my-1 h-px bg-border/60" />
                <div className="flex flex-col">
                  {menuItems.filter((i) => i.show).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        onClick={() => { item.onClick(); setMenuOpen(false); }}
                        className={cn(
                          "flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm hover:bg-accent",
                          "danger" in item && item.danger && "text-destructive hover:bg-destructive/10",
                        )}
                      >
                        <span className="font-medium">{item.label}</span>
                        <Icon className="h-4 w-4 opacity-90" />
                      </button>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>
          ) : (
            <button className={iconBtn} aria-label="More" onClick={openMenu}>
              <MoreVertical className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Reply */}
          <button className={iconBtn} onClick={onReply} aria-label="Reply">
            <ReplyIcon className="h-3.5 w-3.5" />
          </button>

          {/* Reaction picker */}
          {reactArmed ? (
            <Popover open={reactOpen} onOpenChange={setReactOpen}>
              <PopoverTrigger asChild>
                <button className={iconBtn} aria-label="React">
                  <Smile className="h-3.5 w-3.5" />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-auto max-w-[calc(100vw-2rem)] p-1.5" align={isMe ? "end" : "start"} side="top">
                <div className="flex max-w-[min(360px,calc(100vw-3rem))] flex-wrap items-center gap-1">
                  {quickReactions.map((e) => (
                    <div key={e}>
                      <button
                        onClick={() => { if (myReaction === e) onUnreact(); else onReact(e); setReactOpen(false); }}
                        className={cn(
                          "grid h-8 w-8 place-items-center rounded-full text-lg hover:bg-accent",
                          myReaction === e && "bg-accent",
                        )}
                        aria-label={`React with ${e}`}
                      >
                        {e}
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => setShowEmojiPicker((show) => !show)}
                    className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                    aria-label={showEmojiPicker ? "Close reaction settings" : "Customize quick reactions"}
                    aria-expanded={showEmojiPicker}
                    title={showEmojiPicker ? "Close reaction settings" : "Customize quick reactions"}
                  >
                    {showEmojiPicker ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  </button>
                </div>
                {showEmojiPicker && (
                  <div className="mt-2 border-t border-border/60 pt-2">
                    <div className="mb-2 flex items-center justify-between px-1">
                      <span className="text-xs font-medium text-muted-foreground">Your quick reactions</span>
                    </div>
                    <div className="mb-2 flex max-w-[min(360px,calc(100vw-3rem))] flex-wrap gap-1">
                      {quickReactions.map((emoji) => (
                        <button
                          key={emoji}
                          onClick={() => setQuickReactions(saveQuickReactionEmojis(quickReactions.filter((item) => item !== emoji)))}
                          className="flex h-8 items-center gap-1 rounded-full border border-border/60 px-2 text-sm hover:bg-accent"
                          aria-label={`Remove ${emoji} from quick reactions`}
                          title="Remove quick reaction"
                        >
                          <span>{emoji}</span><X className="h-3 w-3 text-muted-foreground" />
                        </button>
                      ))}
                    </div>
                    <EmojiPicker
                      theme={Theme.DARK}
                      emojiStyle={EmojiStyle.NATIVE}
                      onEmojiClick={({ emoji }) => {
                        if (!quickReactions.includes(emoji)) {
                          setQuickReactions(saveQuickReactionEmojis([...quickReactions, emoji]));
                        }
                        onReact(emoji);
                        setShowEmojiPicker(false);
                        setReactOpen(false);
                      }}
                      width="min(300px, calc(100vw - 3rem))"
                      height={320}
                      lazyLoadEmojis
                    />
                  </div>
                )}
              </PopoverContent>
            </Popover>
          ) : (
            <button
              className={iconBtn}
              aria-label="React"
              onClick={() => { setReactArmed(true); setReactOpen(true); }}
            >
              <Smile className="h-3.5 w-3.5" />
            </button>
          )}

        </div>
      </div>

      {Object.keys(reactionCounts).length > 0 && (
        <div className={cn("flex gap-1", isMe ? "mr-1" : "ml-1")}>
          {Object.entries(reactionCounts).map(([emoji, count]) => (
            <button
              key={emoji}
              onClick={() => { if (myReaction === emoji) onUnreact(); else onReact(emoji); }}
              className={cn(
                "rounded-full border bg-black/40 px-2 py-0.5 text-xs shadow-sm",
                myReaction === emoji && "border-primary bg-primary/20",
              )}
            >
              {emoji} {count}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Memoized: the message list re-renders on every realtime event, so bubbles
 * only repaint when their own data (or read/reply preview) actually changes.
 * Handlers are intentionally excluded — they close over the same message.
 */
export const MessageBubble = memo(MessageBubbleBase, (a, b) =>
  a.message === b.message &&
  a.isMe === b.isMe &&
  a.read === b.read &&
  a.currentUserId === b.currentUserId &&
  a.replyPreview?.senderName === b.replyPreview?.senderName &&
  a.replyPreview?.preview === b.replyPreview?.preview,
);

function DocumentCard({ meta, href }: { meta: { n: string; s: number }; href: string }) {
  // Storage serves the file with "Content-Disposition: attachment" when the
  // `download` query param is present, so a plain link saves it natively
  // (phones, installed app, Android shell) without leaving the chat.
  const downloadHref = `${href}${href.includes("?") ? "&" : "?"}download=${encodeURIComponent(meta.n)}`;

  return (
    <a
      href={downloadHref}
      download={meta.n}
      rel="noopener"
      className="mb-1 flex min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-left hover:bg-black/40"
    >
      <FileText className="h-8 w-8 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{meta.n}</div>
        <div className="text-[11px] opacity-70">{formatBytes(meta.s)} · Original quality</div>
      </div>
      <Download className="h-4 w-4 shrink-0 opacity-80" />
    </a>
  );
}

function VoiceMessage({ meta, href }: { meta: { n: string; t: string; s: number }; href: string }) {
  return (
    <div className="mb-1 flex min-w-0 flex-col gap-1">
      <span className="text-[11px] font-medium opacity-80">Voice message · {formatBytes(meta.s)}</span>
      <audio
        controls
        preload="metadata"
        src={href}
        aria-label="Voice message"
        className="block w-64 max-w-full"
        onPointerDown={(event) => event.stopPropagation()}
        onTouchStart={(event) => event.stopPropagation()}
      />
    </div>
  );
}

const URL_RE = /((?:https?:\/\/|www\.)[^\s<>()]+[^\s<>().,!?:;'"])/gi;

function renderWithLinks(text: string, isMe: boolean) {
  const parts = text.split(URL_RE);
  return parts.map((part, i) => {
    if (i % 2 === 1) {
      const href = part.startsWith("http") ? part : `https://${part}`;
      return (
        <a
          key={i}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "underline underline-offset-2 break-all hover:opacity-80",
            isMe ? "text-white" : "text-primary",
          )}
        >
          {part}
        </a>
      );
    }
    return <span key={i}>{part}</span>;
  });
}
