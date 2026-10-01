export const FOUNDER_PROFILE_ID = "ededdb01-fc37-401e-805b-0105b28e1b9e";
export const CEO_PROFILE_ID = "f5ca2f4a-a7d4-450c-95be-eb5cfda3c6c6";

export function isFounderProfile(userId: string) {
  return userId === FOUNDER_PROFILE_ID;
}

export function isCeoProfile(userId: string) {
  return userId === CEO_PROFILE_ID;
}

/** Green title badge shown beside a user's name, or null. */
export function profileBadgeLabel(userId: string): string | null {
  if (isFounderProfile(userId)) return "Founder and CEO";
  if (isCeoProfile(userId)) return "CEO";
  return null;
}
