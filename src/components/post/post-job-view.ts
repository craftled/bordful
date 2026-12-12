import type { SiteSettingsView } from "@/lib/read/types";

export interface PostJobView {
  ctaHref: string | null;
  ctaLabel: string | null;
  durationLabel: string | null;
  freeCtaHref: string | null;
  freeCtaLabel: string | null;
  hasFreeListing: boolean;
  hasPaidListing: boolean;
  priceLabel: string | null;
  // A Stripe test-mode link takes no real money, as on the demo board.
  testMode: boolean;
}

const STRIPE_HOSTS = new Set(["buy.stripe.com", "checkout.stripe.com"]);

/** True for a Stripe payment link in test mode (its path starts with "test_"). */
export function isStripeTestLink(url: string): boolean {
  try {
    const { hostname, pathname } = new URL(url);
    return STRIPE_HOSTS.has(hostname) && pathname.startsWith("/test_");
  } catch {
    return false;
  }
}

export function buildPostJobView(
  postJob: SiteSettingsView["postJob"]
): PostJobView | null {
  if (!postJob.enabled) {
    return null;
  }

  const ctaHref = postJob.paymentLinkUrl === "" ? null : postJob.paymentLinkUrl;
  const freeCtaHref = postJob.freeListingUrl?.trim() || null;

  if (ctaHref === null && freeCtaHref === null) {
    return null;
  }

  const hasPaidListing = ctaHref !== null;
  const hasFreeListing = freeCtaHref !== null;
  const priceLabel =
    hasPaidListing && postJob.priceLabel !== "" ? postJob.priceLabel : null;
  const dayWord = postJob.durationDays === 1 ? "day" : "days";
  const durationLabel = hasPaidListing
    ? `Listed for ${postJob.durationDays} ${dayWord}`
    : null;

  const action = hasFreeListing
    ? "Upgrade to a featured listing"
    : "Post a job";
  const label = priceLabel ? `${action} for ${priceLabel}` : action;
  const ctaLabel = hasPaidListing ? label : null;

  return {
    ctaHref,
    ctaLabel,
    durationLabel,
    freeCtaHref,
    freeCtaLabel: hasFreeListing ? "Submit a job for free" : null,
    hasFreeListing,
    hasPaidListing,
    priceLabel,
    testMode: ctaHref !== null && isStripeTestLink(ctaHref),
  };
}

export function postJobPageDescription(view: PostJobView): string {
  const parts: string[] = [];
  if (view.freeCtaLabel !== null) {
    parts.push(view.freeCtaLabel);
  }
  if (view.ctaLabel !== null) {
    parts.push(view.ctaLabel);
  }
  if (view.durationLabel !== null) {
    parts.push(view.durationLabel);
  }
  return `${parts.join(". ")}.`;
}
