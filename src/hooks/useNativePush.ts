import { useEffect } from "react";
import { saveNativePushToken } from "@/lib/push.functions";

type Listener = { remove: () => void };
type PushPlugin = {
  requestPermissions: () => Promise<{ receive: string }>;
  register: () => Promise<void>;
  createChannel?: (c: Record<string, unknown>) => Promise<void>;
  addListener: (ev: string, cb: (d: any) => void) => Promise<Listener>;
};

/** Native Android push (Pulse APK only). No-op in normal browsers. */
export function useNativePush(userId: string | undefined, onOpen?: (conversationId: string) => void) {
  // Token handed over by the native MainActivity shell.
  useEffect(() => {
    if (!userId || typeof window === "undefined") return;
    const w = window as any;
    let saved = "";
    const trySave = () => {
      const token: string = w.PulseNative?.getFcmToken?.() || w.__pulseFcmToken || "";
      if (!token || token === saved) return;
      saved = token;
      void saveNativePushToken({ data: { token } }).catch(() => { saved = ""; });
    };
    trySave();
    window.addEventListener("pulse-fcm", trySave);
    let n = 0;
    const iv = window.setInterval(() => {
      trySave();
      if (saved || ++n > 30) window.clearInterval(iv);
    }, 2000);
    return () => {
      window.removeEventListener("pulse-fcm", trySave);
      window.clearInterval(iv);
    };
  }, [userId]);

  // Capacitor plugin path (when the bridge exposes it).
  useEffect(() => {
    if (!userId || typeof window === "undefined") return;
    const cap = (window as any).Capacitor;
    const push: PushPlugin | undefined = cap?.isNativePlatform?.() ? cap.Plugins?.PushNotifications : undefined;
    if (!push) return;
    const subs: Listener[] = [];
    (async () => {
      subs.push(
        await push.addListener("registration", (t: { value: string }) => {
          void saveNativePushToken({ data: { token: t.value } }).catch(() => {});
        }),
      );
      subs.push(
        await push.addListener("pushNotificationActionPerformed", (a: any) => {
          const url: string | undefined = a?.notification?.data?.url;
          const c = url ? new URL(url, location.origin).searchParams.get("c") : null;
          if (c) onOpen?.(c);
        }),
      );
      const perm = await push.requestPermissions();
      if (perm.receive !== "granted") return;
      await push.createChannel?.({ id: "messages", name: "Messages", importance: 5, sound: "default" }).catch(() => {});
      await push.register();
    })().catch(() => {});
    return () => subs.forEach((s) => s.remove());
  }, [userId, onOpen]);
}
