import { buildPushPayload } from "@block65/webcrypto-web-push";

export interface StoredSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Sends one encrypted push. Returns "ok" | "gone" | "failed". */
export async function sendWebPush(
  sub: StoredSubscription,
  data: { title: string; body: string; url: string; tag: string },
): Promise<"ok" | "gone" | "failed"> {
  const vapid = {
    subject: process.env["VAPID_SUBJECT"] || "mailto:push@x8pulse.lovable.app",
    publicKey: process.env["VAPID_PUBLIC_KEY"],
    privateKey: process.env["VAPID_PRIVATE_KEY"],
  };
  if (!vapid.publicKey || !vapid.privateKey) return "failed";

  try {
    const payload = await buildPushPayload(
      { data, options: { ttl: 60 * 60 * 24, urgency: "high" } },
      { endpoint: sub.endpoint, expirationTime: null, keys: { auth: sub.auth, p256dh: sub.p256dh } },
      vapid,
    );
    const res = await fetch(sub.endpoint, {
      method: "POST",
      headers: payload.headers,
      body: payload.body as unknown as BodyInit,
    });
    if (res.ok) return "ok";
    if (res.status === 404 || res.status === 410) return "gone";
    return "failed";
  } catch {
    return "failed";
  }
}

/** Sends a native Android push via Firebase Cloud Messaging. */
export async function sendFcm(
  token: string,
  data: { title: string; body: string; url: string; tag: string },
): Promise<"ok" | "gone" | "failed"> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const fcmKey = process.env["FIREBASE_MESSAGING_API_KEY"];
  if (!lovableKey || !fcmKey) return "failed";
  try {
    const res = await fetch("https://connector-gateway.lovable.dev/firebase_messaging/v1/projects/_/messages:send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": fcmKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          token,
          notification: { title: data.title, body: data.body },
          data: { url: data.url, tag: data.tag },
          android: { priority: "HIGH", notification: { tag: data.tag, sound: "default", channel_id: "messages" } },
        },
      }),
    });
    if (res.ok) return "ok";
    const text = await res.text();
    console.error(`FCM send failed [${res.status}]: ${text}`);
    if (res.status === 404 || (res.status === 400 && text.includes("registration"))) return "gone";
    return "failed";
  } catch {
    return "failed";
  }
}
