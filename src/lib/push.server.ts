import { buildPushPayload } from "@block65/webcrypto-web-push";

export interface StoredSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushPayload {
  [key: string]: string | null | undefined;
  title: string;
  body: string;
  url?: string;
  conversationId?: string | null;
  tag?: string;
}


function vapid() {
  const publicKey = process.env["VAPID_PUBLIC_KEY"];
  const privateKey = process.env["VAPID_PRIVATE_KEY"];
  const subject = process.env["VAPID_SUBJECT"] ?? "mailto:push@x8pulse.lovable.app";
  if (!publicKey || !privateKey) throw new Error("Push is not configured on the server");
  return { publicKey, privateKey, subject };
}

/** Sends one push. Returns "sent", "expired" (subscription should be deleted) or "failed". */
export async function sendPush(
  sub: StoredSubscription,
  payload: PushPayload,
): Promise<"sent" | "expired" | "failed"> {
  try {
    const request = await buildPushPayload(
      { data: payload, options: { ttl: 60 * 60 * 24, urgency: "high" } },
      {
        endpoint: sub.endpoint,
        expirationTime: null,
        keys: { auth: sub.auth, p256dh: sub.p256dh },
      },
      vapid(),
    );

    const res = await fetch(sub.endpoint, {
      method: "POST",
      headers: request.headers,
      body: request.body as BodyInit,
    });

    if (res.ok) return "sent";
    if (res.status === 404 || res.status === 410) return "expired";
    console.error("Push delivery failed", res.status, await res.text().catch(() => ""));
    return "failed";
  } catch (error) {
    console.error("Push send error", error);
    return "failed";
  }
}
