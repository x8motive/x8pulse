export const FOUNDER_PROFILE_ID = "ededdb01-fc37-401e-805b-0105b28e1b9e";

export function isFounderProfile(userId: string) {
  return userId === FOUNDER_PROFILE_ID;
}