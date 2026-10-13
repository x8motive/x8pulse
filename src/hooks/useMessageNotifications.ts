import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Options {
  /** Conversation currently open on screen — still notified when tab is hidden. */
  activeConversationId?: string | null;
  onOpenConversation?: (conversationId: string) => void;
}

export function useNotificationPermission() {
  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission === "default") {
      // Ask once on mount; browsers ignore repeats.
      Notification.requestPermission().catch(() => {});
    }
  }, []);
}

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
    osc.onended = () => ctx.close().catch(() => {});
  } catch {
    /* audio not available */
  }
}

export function useMessageNotifications(
  currentUserId: string | undefined,
  { activeConversationId, onOpenConversation }: Options = {},
) {
  const activeRef = useRef<string | null | undefined>(activeConversationId);
  activeRef.current = activeConversationId;
  const openRef = useRef(onOpenConversation);
  openRef.current = onOpenConversation;
  const seen = useRef<Set<string>>(new Set());

  useNotificationPermission();

  useEffect(() => {
    if (!currentUserId) return;
    let cancelled = false;

    const channel = supabase
      .channel(`msg-notify-${currentUserId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        async (payload) => {
          const row = payload.new as {
            id: string;
            conversation_id: string;
            sender_id: string;
            content: string | null;
            image_url?: string | null;
          };
          if (cancelled) return;
          if (row.sender_id === currentUserId) return;
          if (seen.current.has(row.id)) return;
          seen.current.add(row.id);

          // Don't disturb when the conversation is open and the tab is focused.
          const isViewing =
            activeRef.current === row.conversation_id &&
            typeof document !== "undefined" &&
            document.visibilityState === "visible";
          if (isViewing) return;

          const { data: prof } = await supabase
            .from("profiles")
            .select("display_name, username")
            .eq("id", row.sender_id)
            .maybeSingle();

          const name = prof?.display_name || (prof?.username ? `@${prof.username}` : "New message");
          const body = row.content?.trim() || (row.image_url ? "📷 Photo" : "Sent you a message");

          beep();

          if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
            try {
              const n = new Notification(name, { body, tag: row.conversation_id, icon: "/favicon.ico" });
              n.onclick = () => {
                window.focus();
                openRef.current?.(row.conversation_id);
                n.close();
              };
            } catch {
              /* notification constructor unavailable */
            }
          }

          toast(name, {
            description: body,
            action: openRef.current
              ? { label: "Open", onClick: () => openRef.current?.(row.conversation_id) }
              : undefined,
          });
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [currentUserId]);
}
