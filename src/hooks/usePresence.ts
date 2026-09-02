import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNowStrict } from "date-fns";

const ONLINE_THRESHOLD_MS = 90_000; // last_seen within 90s = active now
const HEARTBEAT_MS = 60_000;

/** Bumps `profiles.last_seen` for the current user every 60s while the tab is visible. */
export function usePresenceHeartbeat(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    let last = 0;
    const bump = async () => {
      if (cancelled || document.visibilityState === "hidden") return;
      if (Date.now() - last < HEARTBEAT_MS - 5_000) return; // coalesce focus/visibility bursts
      last = Date.now();
      await supabase.from("profiles").update({ last_seen: new Date().toISOString() } as never).eq("id", userId);
    };

    bump();
    const iv = window.setInterval(bump, HEARTBEAT_MS);
    const onVis = () => { if (document.visibilityState === "visible") bump(); };
    const onFocus = () => bump();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.clearInterval(iv);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onFocus);
    };
  }, [userId]);
}

/* ── One shared profiles-presence channel for the whole app ──────────────
   Previously every ChatView/ChatList instance opened its own channel and
   re-rendered on every profile UPDATE. Now a single channel fans out to
   subscribers, and each subscriber filters to the ids it cares about. */

type Listener = (id: string, lastSeen: string) => void;
const listeners = new Set<Listener>();
const lastSeenCache = new Map<string, string>();
let sharedChannel: ReturnType<typeof supabase.channel> | null = null;

function subscribePresence(fn: Listener) {
  listeners.add(fn);
  if (!sharedChannel) {
    sharedChannel = supabase
      .channel("presence-profiles-shared")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, (payload) => {
        const row = payload.new as { id: string; last_seen: string };
        if (!row?.id || !row.last_seen) return;
        if (lastSeenCache.get(row.id) === row.last_seen) return;
        lastSeenCache.set(row.id, row.last_seen);
        for (const l of listeners) l(row.id, row.last_seen);
      })
      .subscribe();
  }
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0 && sharedChannel) {
      supabase.removeChannel(sharedChannel);
      sharedChannel = null;
    }
  };
}

/** Subscribes to last_seen updates for the given user ids. Returns a map of id -> ISO timestamp. */
export function usePresenceMap(userIds: string[]) {
  const [map, setMap] = useState<Record<string, string>>({});
  const key = userIds.slice().sort().join(",");

  useEffect(() => {
    if (userIds.length === 0) { setMap({}); return; }
    let active = true;
    const ids = new Set(userIds);

    // Seed from cache immediately, then fetch anything missing.
    const seeded: Record<string, string> = {};
    for (const id of ids) { const v = lastSeenCache.get(id); if (v) seeded[id] = v; }
    if (Object.keys(seeded).length) setMap((m) => ({ ...m, ...seeded }));

    supabase.from("profiles").select("id, last_seen" as never).in("id", userIds).then(({ data }) => {
      if (!active || !data) return;
      const rows = data as unknown as Array<{ id: string; last_seen: string }>;
      const next: Record<string, string> = {};
      for (const p of rows) { next[p.id] = p.last_seen; lastSeenCache.set(p.id, p.last_seen); }
      setMap(next);
    });

    const unsub = subscribePresence((id, lastSeen) => {
      if (!ids.has(id)) return;
      setMap((m) => (m[id] === lastSeen ? m : { ...m, [id]: lastSeen }));
    });

    // Re-render every 60s so "X minutes ago" ticks along.
    const iv = window.setInterval(() => setMap((m) => ({ ...m })), 60_000);
    return () => { active = false; unsub(); window.clearInterval(iv); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return map;
}

export function presenceStatus(lastSeen: string | null | undefined): { online: boolean; label: string } {
  if (!lastSeen) return { online: false, label: "Offline" };
  const diff = Date.now() - new Date(lastSeen).getTime();
  if (diff <= ONLINE_THRESHOLD_MS) return { online: true, label: "Active now" };
  return { online: false, label: `Active ${formatDistanceToNowStrict(new Date(lastSeen), { addSuffix: true })}` };
}
