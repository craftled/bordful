# Post a Job

Employers can submit a job through an external form, pay through a Stripe payment link, or submit for free and pay to feature the listing. You review and publish jobs manually. Bordful has no payment webhook.

The page (`/post`) and the nav item stay hidden until Post a Job is enabled and a payment link or a free listing link is set. With the defaults (`enabled` false, empty links, empty price label), `/post` and `/post/thanks` respond 404.

## Set up the payment link

1. In Stripe, create a payment link. Use test mode first.
2. Add custom fields for job title, company, and apply URL.
3. Set the after-payment redirect to `{your site}/post/thanks` (for example `https://board.example/post/thanks`).
4. In Site settings, Post Job, paste the link into Payment Link Url. The link must be `https`.
5. Optionally set Price Label (for example `$99`). This adds “for $99” to “Post a job” or, when a free listing link is also set, “Upgrade to a featured listing”. Stripe controls the actual price.
6. Leave Duration Days at 30, or set 1 to 365. A change applies to jobs you publish afterwards, not to listings that are already live.
7. Enable Post Job.

A payment link shows the listing duration and an optional price label. Stripe links on `buy.stripe.com` or `checkout.stripe.com` with a path starting with `/test_` show a test-mode notice.

`/post/thanks` is `noindex` and returns 404 unless Post Job is enabled with a payment link. Visiting this URL does not verify a payment.

## Free listings and featured upgrades

In Site settings, Post Job, set Free Listing Url to an HTTPS form you control and enable Post Job. Leave the payment link blank to offer only free submissions. Add one to offer a featured upgrade.

## Publish the job

Review free submissions and create accepted jobs with origin `manual`. For an upgrade, verify the payment and mark the existing job as featured. Featuring a manual job does not give it a paid expiry date.

For a new paid job, check the Stripe receipt and create the listing in `/admin`.

1. Set Origin to `paid`.
2. Put the Stripe payment id in Payment Reference.
3. Fill the listing, including the apply URL from the custom field.
4. Publish it.

Saving a published `paid` job that has no Valid Through sets it to the publish time plus Duration Days (30 days by default).

## Expiry

The recommended expiry timer runs daily at 05:30 UTC (`/api/cron/expire`). It unpublishes jobs whose Valid Through is in the past. The row stays in the admin as a draft.

To extend a listing, edit Valid Through and publish again. A date you set is kept. The hook does not overwrite it with a new 30 day window. When someone signed in to the admin publishes a draft with a Valid Through in the past, the admin shows an error until they set a future date. This applies to every origin. Writes from the Bordfeed sync and the crons are exempt. To end a live listing early, unpublish it or set Valid Through to a past date.

Other origins are not given a duration by this feature. The same cron still unpublishes them when Valid Through is set and has passed.
