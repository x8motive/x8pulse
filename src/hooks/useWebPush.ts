import { useCallback, useEffect, useState } from "react";
import { getVapidPublicKey, savePushSubscription } from "@/lib/push.functions";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

const supported = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

/** Registers the SW and stores the browser push subscription for the signed-in user. */
export function useWebPush(userId: string | undefined) {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");

  useEffect(() => {
    if (!supported()) return setPermission("unsupported");
    setPermission(Notification.permission);
  }, []);

  const subscribe = useCallback(async () => {
    if (!supported() || !userId) return false;
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") return false;

      const { key } = await getVapidPublicKey();
      if (!key) return false;

      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(key),
        }));

      const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return false;
      await savePushSubscription({
        data: { endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth },
      });
      return true;
    } catch {
      return false;
    }
  }, [userId]);

  // Keep an already-granted device registered (e.g. after login on another day).
  useEffect(() => {
    if (!userId) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    void subscribe();
  }, [userId, subscribe]);

  return { permission, subscribe };
}
