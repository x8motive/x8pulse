import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { clearIslandActivity, showIslandActivity } from "@/hooks/useDynamicIsland";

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
    const connectionKey = "notifications-connection";
    const offline = () => showIslandActivity(connectionKey, { kind: "connection", title: "Offline", detail: "Waiting for a connection" });
    const online = () => {
      if (channel.state === "joined") clearIslandActivity(connectionKey);
      else showIslandActivity(connectionKey, { kind: "connection", title: "Reconnecting…", busy: true });
    };
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    if (!navigator.onLine) offline();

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
            .select("display_name, username, avatar_url")
            .eq("id", row.sender_id)
            .maybeSingle();

          const name = prof?.display_name || (prof?.username ? `@${prof.username}` : "New message");
          const body = row.content?.trim() || (row.image_url ? "📷 Photo" : "Sent you a message");
          if (cancelled) return;
          showIslandActivity("message", {
            kind: "message", title: name, detail: body, avatar: prof?.avatar_url,
            userId: row.sender_id,
            action: () => { clearIslandActivity("message"); openRef.current?.(row.conversation_id); },
          }, 6000);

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
      .subscribe((status) => {
        if (cancelled) return;
        if (status === "SUBSCRIBED") clearIslandActivity(connectionKey);
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          if (!navigator.onLine) offline(); else online();
        }
      });

    return () => {
      cancelled = true;
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      clearIslandActivity(connectionKey);
      clearIslandActivity("message");
      supabase.removeChannel(channel);
    };
  }, [currentUserId]);
}
