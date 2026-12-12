// A field people never see and bots tend to fill in. This and the per-address
// rate limit guard the alerts form on every deployment.
export const HONEYPOT_FIELD = "website";

export function isHoneypotFilled(formData: FormData): boolean {
  const value = formData.get(HONEYPOT_FIELD);
  return typeof value === "string" && value.trim().length > 0;
}
