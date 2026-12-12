export const ALERT_CONSENT_SOURCE = "alerts-form";

export type AlertConsentSource = typeof ALERT_CONSENT_SOURCE;

// Shown in the alerts form and stored verbatim with each signup so the
// persisted record always matches the text the subscriber actually saw.
export const ALERT_CONSENT_TEXT =
  "We keep your email address and alert preferences only to send these alerts. Every email has a one-click unsubscribe link.";
