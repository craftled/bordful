# Post a Job

Post a Job is a Stripe payment link plus a job you publish in the admin. Bordful does not run Stripe Checkout or a webhook.

The page (`/post`) and the nav item stay hidden until Post a Job is enabled and a payment link or a free listing link is set. With the defaults (`enabled` false, empty links, empty price label), `/post` and `/post/thanks` respond 404.

## Set up the payment link

1. In Stripe, create a payment link. Use test mode first.
2. Add custom fields for job title, company, and apply URL.
3. Set the after-payment redirect to `{your site}/post/thanks` (for example `https://board.example/post/thanks`).
4. In Site settings, Post Job, paste the link into Payment Link Url. The link must be `https`.
5. Set Price Label (for example `$99`). The label is display text. Stripe charges whatever the payment link charges. It is optional: with it empty the button reads "Post a job", otherwise "Post a job for $99".
6. Leave Duration Days at 30, or set 1 to 365. A change applies to jobs you publish afterwards, not to listings that are already live.
7. Enable Post Job.

Enabling requires a payment link or a free listing link. After that, the nav item and the footer link "Post a job" appear. With a payment link, `/post` shows the price, the duration ("Listed for 30 days"), and a link to the payment URL. A Stripe test-mode link (a `buy.stripe.com` or `checkout.stripe.com` path that starts with `/test_`) shows a test-mode notice on `/post`.

`/post/thanks` is the page visitors see after Stripe redirects them. It is `noindex`.

## Free listings and featured upgrades

Set Free Listing URL to an HTTPS form you control. Without a payment link, visitors only see the free option. Add a Stripe link to offer an optional featured upgrade. Review free submissions manually and publish accepted jobs in the admin. After verifying an upgrade payment, mark the listing as featured.

## Publish the job

When a free submission arrives, review it and create the job manually in `/admin` with origin manual. When a payment arrives, open the Stripe receipt and create the job in `/admin`:

1. Set Origin to `paid`.
2. Put the Stripe payment id in Payment Reference.
3. Fill the listing, including the apply URL from the custom field.
4. Publish it.

Saving a published `paid` job that has no Valid Through sets it to the publish time plus Duration Days (30 days by default).

## Expiry

The expire cron runs daily at 05:30 UTC (`/api/cron/expire`). It unpublishes jobs whose Valid Through is in the past. The row stays in the admin as a draft.

To extend a listing, edit Valid Through and publish again. A date you set is kept. The hook does not overwrite it with a new 30 day window. When someone signed in to the admin publishes a draft with a Valid Through in the past, the admin shows an error until they set a future date. This applies to every origin. Writes from the Bordfeed sync and the crons are exempt. To end a live listing early, unpublish it or set Valid Through to a past date.

Other origins are not given a duration by this feature. The same cron still unpublishes them when Valid Through is set and has passed.
