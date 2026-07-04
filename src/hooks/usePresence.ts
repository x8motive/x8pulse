import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNowStrict } from "date-fns";

const ONLINE_THRESHOLD_MS = 60_000; // last_seen within 60s = active now
const HEARTBEAT_MS = 30_000;

/** Bumps `profiles.last_seen` for the current user every 30s while the tab is alive. */
export function usePresenceHeartbeat(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const bump = async () => {
      if (cancelled || document.visibilityState === "hidden") return;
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

/** Subscribes to last_seen updates for the given user ids. Returns a map of id -> ISO timestamp. */
export function usePresenceMap(userIds: string[]) {
  const [map, setMap] = useState<Record<string, string>>({});
  const key = userIds.slice().sort().join(",");

  useEffect(() => {
    if (userIds.length === 0) { setMap({}); return; }
    let active = true;
    supabase.from("profiles").select("id, last_seen" as never).in("id", userIds).then(({ data }) => {
      if (!active || !data) return;
      const rows = data as unknown as Array<{ id: string; last_seen: string }>;
      const next: Record<string, string> = {};
      for (const p of rows) next[p.id] = p.last_seen;
      setMap(next);
    });

    const channel = supabase
      .channel(`presence-profiles-${key}-${Math.random().toString(36).slice(2, 10)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, (payload) => {
        const row = payload.new as { id: string; last_seen: string };
        if (!userIds.includes(row.id)) return;
        setMap((m) => ({ ...m, [row.id]: row.last_seen }));
      })
      .subscribe();
    // Re-render every 30s so "X minutes ago" ticks along.
    const iv = window.setInterval(() => setMap((m) => ({ ...m })), 30_000);
    return () => { active = false; supabase.removeChannel(channel); window.clearInterval(iv); };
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
