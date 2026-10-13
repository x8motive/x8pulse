import { useSyncExternalStore } from "react";

export type IslandActivity = {
  kind: "connection" | "upload" | "message" | "typing";
  title: string;
  detail?: string;
  avatar?: string | null;
  userId?: string;
  busy?: boolean;
  action?: () => void;
};
const activities = new Map<string, IslandActivity>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();
const priority = { connection: 4, upload: 3, message: 2, typing: 1 };
let snapshot: IslandActivity | null = null;
function notify() {
  snapshot = [...activities.values()].reverse().sort((a, b) => priority[b.kind] - priority[a.kind])[0] ?? null;
  listeners.forEach((listener) => listener());
}
export function clearIslandActivity(key: string) {
  clearTimeout(timers.get(key));
  timers.delete(key);
  activities.delete(key);
  notify();
}
export function showIslandActivity(key: string, activity: IslandActivity, duration?: number) {
  clearTimeout(timers.get(key));
  activities.delete(key);
  activities.set(key, activity);
  if (duration) timers.set(key, setTimeout(() => clearIslandActivity(key), duration));
  notify();
}
export function resetIsland() {
  timers.forEach(clearTimeout);
  timers.clear();
  activities.clear();
  notify();
}
export function useDynamicIsland() {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    () => snapshot,
    () => null,
  );
}