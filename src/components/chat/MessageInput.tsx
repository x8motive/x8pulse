import { useEffect, useRef, useState } from "react";
import EmojiPicker, { Theme, EmojiStyle } from "emoji-picker-react";
import { Smile, Send, X, Reply, ImageIcon, Paperclip, Mic, Square, Film } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { GifPicker } from "./GifPicker";
import type { GifResult } from "@/lib/gif.functions";

export interface ReplyContext {
  id: string;
  senderName: string;
  preview: string;
}

interface MessageInputProps {
  onSend: (text: string, replyTo: string | null) => Promise<void>;
  onSendImage?: (file: File, asDocument?: boolean) => Promise<void>;
  onSendVoice?: (file: File) => Promise<void>;
  onSendGif?: (gif: GifResult) => Promise<void>;
  onTyping?: () => void;
  onStopTyping?: () => void;
  editingText?: string | null;
  onEditCancel?: () => void;
  onEditSave?: (text: string) => Promise<void>;
  replyTo?: ReplyContext | null;
  onReplyCancel?: () => void;
}

export function MessageInput({ onSend, onSendImage, onSendVoice, onSendGif, onTyping, onStopTyping, editingText, onEditCancel, onEditSave, replyTo, onReplyCancel }: MessageInputProps) {

  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [pickerMode, setPickerMode] = useState<"emoji" | "gif">("emoji");
  const [recording, setRecording] = useState(false);
  const [startingRecording, setStartingRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const discardRecordingRef = useRef(false);
  const startedAtRef = useRef(0);
  const durationTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(false);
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

  const formatRecordingTime = (seconds: number) =>
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  const finishRecording = (discard = false) => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    discardRecordingRef.current = discard;
    recorder.stop();
  };

  const startRecording = async () => {
    if (startingRecording || recording) return;
    if (!onSendVoice) {
      toast.error("Voice messages are unavailable in this chat.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast.error("Voice recording isn't supported in this browser.");
      return;
    }

    setStartingRecording(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      chunksRef.current = [];
      discardRecordingRef.current = false;

      const supportedType = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/webm",
        "audio/ogg;codecs=opus",
      ].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        if (durationTimerRef.current !== null) {
          window.clearInterval(durationTimerRef.current);
          durationTimerRef.current = null;
        }
        const chunks = chunksRef.current;
        chunksRef.current = [];
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        if (mountedRef.current) {
          setRecording(false);
          setRecordingSeconds(0);
        }
        if (discardRecordingRef.current) return;

        const mimeType = recorder.mimeType || chunks[0]?.type || "audio/webm";
        const blob = new Blob(chunks, { type: mimeType });
        if (!blob.size) {
          toast.error("No audio was recorded. Try again.");
          return;
        }
        const extension = mimeType.includes("mp4") ? "m4a" : mimeType.includes("ogg") ? "ogg" : "webm";
        const file = new File([blob], `voice-message-${Date.now()}.${extension}`, { type: mimeType });
        void onSendVoice(file).catch(() => toast.error("Voice message failed to send."));
      };
      recorder.onerror = () => {
        toast.error("Voice recording failed. Try again.");
        finishRecording(true);
      };
      recorder.start(250);
      startedAtRef.current = Date.now();
      setRecordingSeconds(0);
      setRecording(true);
      onStopTyping?.();
      durationTimerRef.current = window.setInterval(() => {
        setRecordingSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }, 1000);
    } catch (error) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      const denied = error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "PermissionDeniedError");
      toast.error(denied ? "Allow microphone access to record a voice message." : "Couldn't start voice recording.");
    } finally {
      if (mountedRef.current) setStartingRecording(false);
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      discardRecordingRef.current = true;
      if (durationTimerRef.current !== null) window.clearInterval(durationTimerRef.current);
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorder.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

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
            disabled={recording}
            className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-foreground"
            aria-label="Emoji"
          >
            <Smile className="h-5 w-5" />
          </button>
          {showEmoji && (
            <div ref={emojiRef} className="absolute bottom-12 left-0 z-40 w-[min(20rem,calc(100vw-1rem))] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl">
              <div className="flex gap-1 border-b border-border p-1" role="tablist" aria-label="Message picker">
                <Button
                  type="button"
                  size="sm"
                  variant={pickerMode === "emoji" ? "secondary" : "ghost"}
                  className="h-7 flex-1"
                  role="tab"
                  aria-selected={pickerMode === "emoji"}
                  onClick={() => setPickerMode("emoji")}
                >
                  <Smile className="h-3.5 w-3.5" /> Emoji
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={pickerMode === "gif" ? "secondary" : "ghost"}
                  className="h-7 flex-1"
                  role="tab"
                  aria-selected={pickerMode === "gif"}
                  onClick={() => setPickerMode("gif")}
                >
                  <Film className="h-3.5 w-3.5" /> GIF
                </Button>
              </div>
              {pickerMode === "emoji" ? (
                <EmojiPicker
                  theme={Theme.DARK}
                  emojiStyle={EmojiStyle.NATIVE}
                  onEmojiClick={(d) => setText((t) => t + d.emoji)}
                  width="min(320px, calc(100vw - 1rem))"
                  height={340}
                  lazyLoadEmojis
                />
              ) : (
                <div className="h-[340px] min-h-0">
                  <GifPicker
                    onPick={(gif) => {
                      setShowEmoji(false);
                      return onSendGif?.(gif);
                    }}
                  />
                </div>
              )}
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
              disabled={recording}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-primary transition-colors"
              aria-label="Send photo"
              title="Send photo"
            >
              <ImageIcon className="h-5 w-5" />
            </button>
            <input ref={docRef} type="file" multiple className="hidden" disabled={recording} onChange={handleDocChange} />
            <button
              type="button"
              onClick={() => docRef.current?.click()}
              disabled={recording}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-primary transition-colors"
              aria-label="Send document"
              title="Send as document (original quality)"
            >
              <Paperclip className="h-5 w-5" />
            </button>
          </>
        )}

        {recording ? (
          <div className="cyber-input flex h-10 min-w-0 flex-1 items-center gap-2 overflow-hidden rounded-2xl px-4 text-sm text-muted-foreground" role="status" aria-live="polite">
            <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-primary" />
            <span className="truncate">Recording voice message · {formatRecordingTime(recordingSeconds)}</span>
          </div>
        ) : (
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
        )}

        <Button
          onClick={() => {
            if (recording) finishRecording();
            else if (text.trim() || (editingText !== null && editingText !== undefined)) void submit();
            else void startRecording();
          }}
          disabled={startingRecording}
          size="icon"
          className="neon-send h-10 w-10 shrink-0 rounded-full"
          aria-label={recording ? "Stop and send voice message" : text.trim() || (editingText !== null && editingText !== undefined) ? "Send" : "Record voice message"}
          aria-pressed={recording}
          title={recording ? "Stop and send voice message" : text.trim() || (editingText !== null && editingText !== undefined) ? "Send" : "Record voice message"}
        >
          {recording ? <Square className="h-4 w-4" /> : text.trim() || (editingText !== null && editingText !== undefined) ? <Send className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
}
