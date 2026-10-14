import { useEffect, useRef, useState } from "react";
import EmojiPicker, { Theme, EmojiStyle } from "emoji-picker-react";
import { Smile, Send, X, Reply, ImageIcon, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ReplyContext {
  id: string;
  senderName: string;
  preview: string;
}

interface MessageInputProps {
  onSend: (text: string, replyTo: string | null) => Promise<void>;
  onSendImage?: (file: File, asDocument?: boolean) => Promise<void>;
  onTyping?: () => void;
  onStopTyping?: () => void;
  editingText?: string | null;
  onEditCancel?: () => void;
  onEditSave?: (text: string) => Promise<void>;
  replyTo?: ReplyContext | null;
  onReplyCancel?: () => void;
}

export function MessageInput({ onSend, onSendImage, onTyping, onStopTyping, editingText, onEditCancel, onEditSave, replyTo, onReplyCancel }: MessageInputProps) {

  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const handleDocChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!onSendImage) return;
    for (const f of files) await onSendImage(f, true);
  };

  const handlePickPhoto = () => fileRef.current?.click();
  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !onSendImage) return;
    await onSendImage(file);
  };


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
    <div className="relative z-10 bg-black/70 px-2 py-2 sm:px-4 sm:py-3">
      {replyTo && (
        <div className="mb-2 flex items-start gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
          <Reply className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-primary">Replying to {replyTo.senderName}</div>
            <div className="truncate text-sm text-muted-foreground">{replyTo.preview}</div>
          </div>
          <button onClick={onReplyCancel} className="p-1 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
        </div>
      )}
      {editingText !== null && editingText !== undefined && (
        <div className="mb-2 flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5 text-xs text-muted-foreground">
          <span>Editing message</span>
          <button onClick={onEditCancel} className="hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}
      <div className="msg-input-row flex min-w-0 items-end gap-2">
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowEmoji((s) => !s)}
            className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-foreground"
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

        {onSendImage && (
          <>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoChange}
            />
            <button
              type="button"
              onClick={handlePickPhoto}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-primary transition-colors"
              aria-label="Send photo"
              title="Send photo"
            >
              <ImageIcon className="h-5 w-5" />
            </button>
            <input ref={docRef} type="file" multiple className="hidden" onChange={handleDocChange} />
            <button
              type="button"
              onClick={() => docRef.current?.click()}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-primary transition-colors"
              aria-label="Send document"
              title="Send as document (original quality)"
            >
              <Paperclip className="h-5 w-5" />
            </button>
          </>
        )}

        <textarea

          ref={taRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (e.target.value.trim()) onTyping?.(); else onStopTyping?.();
          }}
          onBlur={() => onStopTyping?.()}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
          }}
          rows={1}
          placeholder="Type a message…"
          className={cn(
            "cyber-input max-h-[180px] flex-1 resize-none rounded-2xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground",
            "outline-none",
            "scrollbar-thin",
          )}
        />

        <Button onClick={submit} size="icon" className="neon-send h-10 w-10 shrink-0 rounded-full" aria-label="Send">
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
