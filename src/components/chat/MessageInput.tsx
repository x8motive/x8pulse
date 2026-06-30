import { useEffect, useRef, useState } from "react";
import EmojiPicker, { Theme, EmojiStyle } from "emoji-picker-react";
import { Smile, Send, X, Reply } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ReplyContext {
  id: string;
  senderName: string;
  preview: string;
}

interface MessageInputProps {
  onSend: (text: string, replyTo: string | null) => Promise<void>;
  editingText?: string | null;
  onEditCancel?: () => void;
  onEditSave?: (text: string) => Promise<void>;
  replyTo?: ReplyContext | null;
  onReplyCancel?: () => void;
}

export function MessageInput({ onSend, editingText, onEditCancel, onEditSave, replyTo, onReplyCancel }: MessageInputProps) {
  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editingText !== null && editingText !== undefined) {
      setText(editingText);
      taRef.current?.focus();
    }
  }, [editingText]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (showEmoji && emojiRef.current && !emojiRef.current.contains(e.target as Node)) {
        setShowEmoji(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [showEmoji]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 180) + "px";
  }, [text]);

  const submit = async () => {
    const value = text.trim();
    if (!value) return;
    if (editingText !== null && editingText !== undefined && onEditSave) {
      await onEditSave(value);
    } else {
      await onSend(value, replyTo?.id ?? null);
    }
    setText("");
    setShowEmoji(false);
  };

  return (
    <div className="border-t bg-card/80 backdrop-blur px-2 py-2 sm:px-4 sm:py-3">
      {replyTo && (
        <div className="mb-2 flex items-start gap-2 rounded-lg border-l-2 border-primary bg-muted/50 px-3 py-2">
          <Reply className="mt-0.5 h-4 w-4 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-primary">Replying to {replyTo.senderName}</div>
            <div className="truncate text-sm text-muted-foreground">{replyTo.preview}</div>
          </div>
          <button onClick={onReplyCancel} className="p-1 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
        </div>
      )}
      {editingText !== null && editingText !== undefined && (
        <div className="mb-2 flex items-center justify-between rounded-lg bg-muted/50 px-3 py-1.5 text-xs text-muted-foreground">
          <span>Editing message</span>
          <button onClick={onEditCancel} className="hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowEmoji((s) => !s)}
            className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Emoji"
          >
            <Smile className="h-5 w-5" />
          </button>
          {showEmoji && (
            <div ref={emojiRef} className="absolute bottom-12 left-0 z-40">
              <EmojiPicker
                theme={Theme.DARK}
                emojiStyle={EmojiStyle.NATIVE}
                onEmojiClick={(d) => setText((t) => t + d.emoji)}
                width={320}
                height={380}
                lazyLoadEmojis
              />
            </div>
          )}
        </div>

        <textarea
          ref={taRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
          }}
          rows={1}
          placeholder="Type a message…"
          className={cn(
            "max-h-[180px] flex-1 resize-none rounded-2xl border bg-muted/50 px-4 py-2.5 text-sm",
            "outline-none focus-visible:bg-card focus-visible:ring-2 focus-visible:ring-ring",
            "scrollbar-thin",
          )}
        />

        <Button onClick={submit} size="icon" className="h-10 w-10 rounded-full shrink-0" aria-label="Send">
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
