import {
  getVapidPublicKey,
  savePushSubscription,
  removePushSubscription,
} from "./push.functions";

export type PushSupport = "supported" | "unsupported" | "insecure";

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return "unsupported";
  }
  if (!window.isSecureContext) return "insecure";
  return "supported";
}

export function permissionState(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function keyToBase64(key: ArrayBuffer | null) {
  if (!key) return "";
  const bytes = new Uint8Array(key);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return window.btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function getRegistration() {
  if (pushSupport() !== "supported") return null;
  return navigator.serviceWorker.register("/push-sw.js", { scope: "/" });
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== "supported") return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  if (!reg) return null;
  return reg.pushManager.getSubscription();
}

/** Requests permission (if needed), subscribes this device and stores it server-side. */
export async function enablePush(): Promise<{ ok: boolean; error?: string }> {
  const support = pushSupport();
  if (support === "unsupported") return { ok: false, error: "This browser doesn't support push notifications." };
  if (support === "insecure") return { ok: false, error: "Push notifications require a secure (https) connection." };

  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      ok: false,
      error:
        permission === "denied"
          ? "Notifications are blocked. Allow them for this site in your browser settings, then try again."
          : "Notification permission was dismissed.",
    };
  }

  const { publicKey } = await getVapidPublicKey();
  if (!publicKey) return { ok: false, error: "Push is not configured on the server." };

  const reg = await getRegistration();
  if (!reg) return { ok: false, error: "Could not register the notification service worker." };
  await navigator.serviceWorker.ready;

  let sub = await reg.pushManager.getSubscription();
  if (sub) {
    // Re-subscribe when the stored key doesn't match the server key.
    const existingKey = keyToBase64(sub.options.applicationServerKey ?? null);
    if (existingKey && existingKey !== publicKey) {
      await sub.unsubscribe().catch(() => {});
      sub = null;
    }
  }
  if (!sub) {
    try {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Could not subscribe this device." };
    }
  }

  const json = sub.toJSON();
  if (!json.keys?.p256dh || !json.keys?.auth) return { ok: false, error: "Invalid push subscription." };

  try {
    await savePushSubscription({
      data: {
        endpoint: sub.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
        userAgent: navigator.userAgent.slice(0, 400),
      },
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save this device." };
  }

  return { ok: true };
}

/** Unsubscribes this device and removes it server-side. */
export async function disablePush(): Promise<{ ok: boolean; error?: string }> {
  try {
    const sub = await currentSubscription();
    if (sub) {
      const endpoint = sub.endpoint;
      await sub.unsubscribe().catch(() => {});
      await removePushSubscription({ data: { endpoint } });
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not disable notifications." };
  }
}
