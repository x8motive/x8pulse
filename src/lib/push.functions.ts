import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getVapidPublicKey = createServerFn({ method: "GET" }).handler(async () => ({
  key: process.env["VAPID_PUBLIC_KEY"] ?? null,
}));

export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({ endpoint: z.string().url(), p256dh: z.string().min(1), auth: z.string().min(1) })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("push_subscriptions")
      .upsert(
        { ...data, user_id: context.userId, enabled: true },
        { onConflict: "endpoint" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const saveNativePushToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ token: z.string().min(10).max(4096) }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("push_subscriptions").upsert(
      { endpoint: `fcm:${data.token}`, p256dh: "fcm", auth: "fcm", user_id: context.userId, enabled: true },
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
    await supabaseAdmin
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", data.endpoint)
      .eq("user_id", context.userId);
    return { ok: true };
  });

/** Push the given message to every recipient device (never the sender). */
export const pushNewMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ messageId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendWebPush, sendFcm } = await import("./push.server");

    const { data: msg } = await supabaseAdmin
      .from("messages")
      .select("id, conversation_id, sender_id, content, image_url")
      .eq("id", data.messageId)
      .maybeSingle();
    if (!msg || msg.sender_id !== context.userId) return { sent: 0 };

    const { data: members } = await supabaseAdmin
      .from("conversation_members")
      .select("user_id")
      .eq("conversation_id", msg.conversation_id)
      .neq("user_id", msg.sender_id);
    const recipients = (members ?? []).map((m) => m.user_id);
    if (recipients.length === 0) return { sent: 0 };

    const { data: sender } = await supabaseAdmin
      .from("profiles")
      .select("display_name, username")
      .eq("id", msg.sender_id)
      .maybeSingle();
    const name = sender?.display_name || (sender?.username ? `@${sender.username}` : "someone");

    const raw = (msg.content ?? "").trim();
    const preview = msg.image_url && !raw ? "📷 Photo" : raw.slice(0, 120) || "Sent you a message";

    const { data: subs } = await supabaseAdmin
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth")
      .in("user_id", recipients)
      .eq("enabled", true);

    const payload = {
      title: `💬 New message from ${name}`,
      body: preview,
      url: `/chat?c=${msg.conversation_id}`,
      tag: msg.conversation_id,
    };
    // Send to all devices in parallel so delivery isn't delayed by slow endpoints.
    const results = await Promise.all((subs ?? []).map(async (sub) => {
      const { error: dupErr } = await supabaseAdmin
        .from("push_deliveries")
        .insert({ message_id: msg.id, endpoint: sub.endpoint });
      if (dupErr) return "dup";
      const result = sub.endpoint.startsWith("fcm:")
        ? await sendFcm(sub.endpoint.slice(4), payload)
        : await sendWebPush(sub, payload);
      if (result === "gone") {
        await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      }
      return result;
    }));
    const sent = results.filter((r) => r === "ok").length;
    return { sent };
  });
