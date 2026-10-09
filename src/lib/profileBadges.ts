export const FOUNDER_PROFILE_ID = "ededdb01-fc37-401e-805b-0105b28e1b9e";
export const CEO_PROFILE_ID = "f5ca2f4a-a7d4-450c-95be-eb5cfda3c6c6";
export const CO_CEO_PROFILE_IDS = [
  "8a45b71a-850d-4470-86b8-d421c483fe88", // Labib (@aseemmm)
  "a6d5737a-c3c1-460a-9f2b-9c7ef275e5fb", // Sahil (@sahil)
] as const;

export function isFounderProfile(userId: string) {
  return userId === FOUNDER_PROFILE_ID;
}

export function isCeoProfile(userId: string) {
  return userId === CEO_PROFILE_ID;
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
