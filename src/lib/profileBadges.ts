export const FOUNDER_PROFILE_ID = "ededdb01-fc37-401e-805b-0105b28e1b9e";
export const CEO_PROFILE_ID = "f5ca2f4a-a7d4-450c-95be-eb5cfda3c6c6";
export const MARZUQ_CEO_PROFILE_ID = "a6ce8732-69c8-4c26-a25f-054f56b5b1fc";
export const CO_CEO_PROFILE_IDS = [
  "8a45b71a-850d-4470-86b8-d421c483fe88", // Labib (@aseemmm)
  "b1eb109d-fbbc-423e-8e9e-8a993cd5dc07", // @sk_
] as const;

export function isFounderProfile(userId: string) {
  return userId === FOUNDER_PROFILE_ID;
}

export function isCeoProfile(userId: string) {
  return userId === CEO_PROFILE_ID || userId === MARZUQ_CEO_PROFILE_ID;
}

export function isCoCeoProfile(userId: string) {
  return (CO_CEO_PROFILE_IDS as readonly string[]).includes(userId);
}

/** Green title badge shown beside a user's name, or null. */
export function profileBadgeLabel(userId: string): string | null {
  if (isFounderProfile(userId)) return "Founder and CEO";
  if (isCeoProfile(userId)) return "CEO";
  if (isCoCeoProfile(userId)) return "Co-CEO";
  return null;
}
