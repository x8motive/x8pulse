import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const subscriptionSchema = z.object({
  endpoint: z.string().url(),
  p256dh: z.string().min(1),
  auth: z.string().min(1),
  userAgent: z.string().max(400).optional(),
});

/** Public: the VAPID public key is safe to expose (it is the browser-side key). */
export const getVapidPublicKey = createServerFn({ method: "GET" }).handler(async () => {
  return { publicKey: process.env["VAPID_PUBLIC_KEY"] ?? null };
});

export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => subscriptionSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("push_subscriptions")
      .upsert(
        {
          user_id: context.userId,
          endpoint: data.endpoint,
          p256dh: data.p256dh,
          auth: data.auth,
          user_agent: data.userAgent ?? null,
          enabled: true,
          last_used_at: new Date().toISOString(),
        },
        { onConflict: "endpoint" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ endpoint: z.string().url() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", data.endpoint)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const sendTestNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendPush } = await import("./push.server");

    const { data: subs } = await supabaseAdmin
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth")
      .eq("user_id", context.userId)
      .eq("enabled", true);

    if (!subs || subs.length === 0) return { sent: 0, devices: 0, reason: "no-subscription" as const };

    let sent = 0;
    for (const sub of subs) {
      const result = await sendPush(sub, {
        title: "x8pulse test notification",
        body: "Push notifications are working on this device 🎉",
        url: "/chat",
        conversationId: null,
        tag: "x8pulse-test",
      });
      if (result === "sent") sent += 1;
      if (result === "expired") {
        await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      }
    }
    return { sent, devices: subs.length, reason: null };
  });

/** Called by the sender right after a message row is created. */
export const notifyNewMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ messageId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendPush } = await import("./push.server");

    const { data: message } = await supabaseAdmin
      .from("messages")
      .select("id, conversation_id, sender_id, content, image_url, deleted_for_everyone")
      .eq("id", data.messageId)
      .maybeSingle();

    // Only the sender of the message may trigger its notification.
    if (!message || message.sender_id !== context.userId || message.deleted_for_everyone) {
      return { sent: 0 };
    }

    const { data: members } = await supabaseAdmin
      .from("conversation_members")
      .select("user_id")
      .eq("conversation_id", message.conversation_id)
      .neq("user_id", context.userId);

    const recipientIds = (members ?? []).map((m) => m.user_id);
    if (recipientIds.length === 0) return { sent: 0 };

    const { data: senderProfile } = await supabaseAdmin
      .from("profiles")
      .select("display_name, username")
      .eq("id", context.userId)
      .maybeSingle();

    const senderName =
      senderProfile?.display_name || (senderProfile?.username ? `@${senderProfile.username}` : "Someone");
    const body = message.content?.trim()
      ? message.content.trim().slice(0, 180)
      : message.image_url
        ? "Sent you an attachment"
        : "Sent you a message";

    // Respect each recipient's notification preference.
    const { data: prefs } = await supabaseAdmin
      .from("profiles")
      .select("id, message_notifications")
      .in("id", recipientIds);
    const allowed = (prefs ?? []).filter((p) => p.message_notifications !== false).map((p) => p.id);
    if (allowed.length === 0) return { sent: 0 };

    const { data: subs } = await supabaseAdmin
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth")
      .in("user_id", allowed)
      .eq("enabled", true);

    let sent = 0;
    for (const sub of subs ?? []) {
      // Dedupe: one notification per message per device.
      const { error: dedupeErr } = await supabaseAdmin
        .from("push_deliveries")
        .insert({ message_id: message.id, endpoint: sub.endpoint });
      if (dedupeErr) continue; // already delivered to this device

      const result = await sendPush(sub, {
        title: `New message from ${senderName}`,
        body,
        url: `/chat?c=${message.conversation_id}`,
        conversationId: message.conversation_id,
        tag: `conv-${message.conversation_id}`,
      });
      if (result === "sent") sent += 1;
      if (result === "expired") {
        await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      }
    }

    return { sent };
  });
