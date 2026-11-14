export type MobileBackAction = "return-to-chat-list" | "confirm-exit" | "exit";

export interface MobileBackResult {
  action: MobileBackAction;
  lastListBackAt: number | null;
}

export function resolveMobileBack(
  hasActiveChat: boolean,
  now: number,
  lastListBackAt: number | null,
): MobileBackResult {
  if (hasActiveChat) return { action: "return-to-chat-list", lastListBackAt: null };
  if (lastListBackAt !== null && now >= lastListBackAt && now - lastListBackAt <= 2000) {
    return { action: "exit", lastListBackAt: null };
  }
  return { action: "confirm-exit", lastListBackAt: now };
}