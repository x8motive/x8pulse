import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const uuid = z.string().uuid();

export const getOrCreateDirectConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ otherUser: uuid }).parse(data))
  .handler(async ({ data, context }) => {
    const me = context.userId;
    if (data.otherUser === me) throw new Error("Cannot start a conversation with yourself");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Look for an existing 1:1 conversation with exactly these two members.
    const { data: mine, error: mineErr } = await supabaseAdmin
      .from("conversation_members")
      .select("conversation_id")
      .eq("user_id", me);
    if (mineErr) throw new Error(mineErr.message);

    const myIds = (mine ?? []).map((r) => r.conversation_id);
    if (myIds.length > 0) {
      const { data: shared } = await supabaseAdmin
        .from("conversation_members")
        .select("conversation_id")
        .eq("user_id", data.otherUser)
        .in("conversation_id", myIds);

      for (const row of shared ?? []) {
        const { count } = await supabaseAdmin
          .from("conversation_members")
          .select("user_id", { count: "exact", head: true })
          .eq("conversation_id", row.conversation_id);
        if (count === 2) return { conversationId: row.conversation_id as string };
      }
    }

    // Create a new conversation and add both members.
    const { data: conv, error: convErr } = await supabaseAdmin
      .from("conversations")
      .insert({})
      .select("id")
      .single();
    if (convErr || !conv) throw new Error(convErr?.message ?? "Could not create conversation");

    const { error: memErr } = await supabaseAdmin
      .from("conversation_members")
      .insert([
        { conversation_id: conv.id, user_id: me },
        { conversation_id: conv.id, user_id: data.otherUser },
      ]);
    if (memErr) throw new Error(memErr.message);

    return { conversationId: conv.id as string };
  });

export const markConversationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ conversationId: uuid }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("conversation_members")
      .update({ last_read_at: new Date().toISOString() })
      .eq("conversation_id", data.conversationId)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
