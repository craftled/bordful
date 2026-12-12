import { expect, test } from "vitest";

import {
  buildPostJobView,
  isStripeTestLink,
  postJobPageDescription,
} from "./post-job-view";

const link = "https://buy.stripe.com/test_example";
const freeLink = "https://forms.example/submit-a-job";

test("post a job stays hidden until a payment link or a free listing link is enabled", () => {
  expect(
    buildPostJobView({
      durationDays: 30,
      enabled: false,
      paymentLinkUrl: "",
      priceLabel: "",
    })
  ).toBeNull();
  expect(
    buildPostJobView({
      durationDays: 30,
      enabled: true,
      paymentLinkUrl: "",
      priceLabel: "",
    })
  ).toBeNull();
  expect(
    buildPostJobView({
      durationDays: 30,
      enabled: true,
      freeListingUrl: null,
      paymentLinkUrl: "",
      priceLabel: "",
    })
  ).toBeNull();
  expect(
    buildPostJobView({
      durationDays: 30,
      enabled: true,
      freeListingUrl: "   ",
      paymentLinkUrl: "",
      priceLabel: "",
    })
  ).toBeNull();
  expect(
    buildPostJobView({
      durationDays: 30,
      enabled: false,
      freeListingUrl: freeLink,
      paymentLinkUrl: "",
      priceLabel: "",
    })
  ).toBeNull();
});

test("a priced link names the price and the listing length", () => {
  const view = buildPostJobView({
    durationDays: 30,
    enabled: true,
    paymentLinkUrl: link,
    priceLabel: "$99",
  });

  expect(view).toEqual({
    ctaHref: link,
    ctaLabel: "Post a job for $99",
    durationLabel: "Listed for 30 days",
    freeCtaHref: null,
    freeCtaLabel: null,
    hasFreeListing: false,
    hasPaidListing: true,
    priceLabel: "$99",
    testMode: true,
  });
  expect(view).not.toBeNull();
  if (view !== null) {
    expect(postJobPageDescription(view)).toBe(
      "Post a job for $99. Listed for 30 days."
    );
  }
});

test("only a Stripe test link counts as test mode", () => {
  expect(isStripeTestLink("https://buy.stripe.com/test_abc")).toBe(true);
  expect(isStripeTestLink("https://buy.stripe.com/abc")).toBe(false);
  expect(isStripeTestLink("https://example.com/test_abc")).toBe(false);
  expect(isStripeTestLink("not a url")).toBe(false);
});

test("an empty price label uses a plain call to action and singular day", () => {
  expect(
    buildPostJobView({
      durationDays: 1,
      enabled: true,
      paymentLinkUrl: link,
      priceLabel: "",
    })
  ).toEqual({
    ctaHref: link,
    ctaLabel: "Post a job",
    durationLabel: "Listed for 1 day",
    freeCtaHref: null,
    freeCtaLabel: null,
    hasFreeListing: false,
    hasPaidListing: true,
    priceLabel: null,
    testMode: true,
  });
});

test("a free listing works without a payment link or a paid price", () => {
  const view = buildPostJobView({
    durationDays: 30,
    enabled: true,
    freeListingUrl: freeLink,
    paymentLinkUrl: "",
    priceLabel: "$99",
  });

  expect(view).toEqual({
    ctaHref: null,
    ctaLabel: null,
    durationLabel: null,
    freeCtaHref: freeLink,
    freeCtaLabel: "Submit a job for free",
    hasFreeListing: true,
    hasPaidListing: false,
    priceLabel: null,
    testMode: false,
  });
  expect(view).not.toBeNull();
  if (view !== null) {
    expect(postJobPageDescription(view)).toBe("Submit a job for free.");
  }
});

test("a free listing beside a paid link makes the paid action an optional upgrade", () => {
  const view = buildPostJobView({
    durationDays: 30,
    enabled: true,
    freeListingUrl: freeLink,
    paymentLinkUrl: link,
    priceLabel: "$99",
  });

  expect(view).toEqual({
    ctaHref: link,
    ctaLabel: "Upgrade to a featured listing for $99",
    durationLabel: "Listed for 30 days",
    freeCtaHref: freeLink,
    freeCtaLabel: "Submit a job for free",
    hasFreeListing: true,
    hasPaidListing: true,
    priceLabel: "$99",
    testMode: true,
  });
  expect(view).not.toBeNull();
  if (view !== null) {
    expect(postJobPageDescription(view)).toBe(
      "Submit a job for free. Upgrade to a featured listing for $99. Listed for 30 days."
    );
  }
});

test("a combined view without a price label does not invent a price", () => {
  const view = buildPostJobView({
    durationDays: 7,
    enabled: true,
    freeListingUrl: `  ${freeLink}  `,
    paymentLinkUrl: "https://buy.stripe.com/example",
    priceLabel: "",
  });

  expect(view).toEqual({
    ctaHref: "https://buy.stripe.com/example",
    ctaLabel: "Upgrade to a featured listing",
    durationLabel: "Listed for 7 days",
    freeCtaHref: freeLink,
    freeCtaLabel: "Submit a job for free",
    hasFreeListing: true,
    hasPaidListing: true,
    priceLabel: null,
    testMode: false,
  });
});
