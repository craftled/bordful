# Job alerts

Alerts email matching jobs through Resend. They stay off until you add `RESEND_API_KEY`, set a sender and mailing address, and enable them in Site settings. Until then, `/alerts` responds 404.

## Turn alerts on

1. Add `RESEND_API_KEY` to the environment. See [Deploy](deploy.md).
2. In Resend, verify the domain you will send from. See [Sending compliantly](#sending-compliantly).
3. In Site settings, Alerts, set From Name and From Email (for example `Example Board` and `alerts@board.example`).
4. Leave Default Frequency on `weekly`, or choose `daily`.
5. Enter the sender’s postal address in Mailing Address. It appears below the unsubscribe link in both email formats. A blank address pauses signups and digests, including after an upgrade.
6. Enable Alerts.

The From line is From Name, or the site name when From Name is empty, and From Email.

`RESEND_BASE_URL` is optional. Leave it empty to use the Resend API.

## What visitors do

On `/alerts` they enter an email, pick filters, and choose weekly (the default) or daily. If you set the site default to daily, the form selects daily.

For a valid signup, the response “Check your inbox to confirm your job alerts.” does not reveal whether the address is already subscribed. An active subscriber keeps their current filters.

A hidden field catches automated form submissions. Each server also limits signups to five per IP address in ten minutes and enforces a confirmation cooldown per email. Configure your reverse proxy to overwrite incoming client IP headers. See [Deploy](deploy.md#custom-domain).

The confirmation email links to `/alerts/confirm`. The visitor must submit the confirm button. Opening the link does not confirm, so a mail scanner that prefetches the URL does not subscribe them.

The daily `/api/cron/expire` run clears pending requests whose last update was more than seven days ago. Resending a confirmation restarts that window. See [subscriber records](#sending-compliantly) for how repeat requests differ.

## Digests and unsubscribe

Install the [alerts timer](deploy.md#crons) to run `/api/cron/alerts` daily at 08:00 UTC. A subscriber receives a digest only when both are true:

- Their period has passed since the last digest, or since they confirmed (7 days for weekly, 1 day for daily).
- At least one new published job matches their filters. A job counts as new from when it reaches your board, even if it was posted earlier. A digest lists the 20 matching jobs that reached your board last. When nothing matches, nothing is sent and the subscriber is checked again at the next run.

A one-hour grace period keeps small changes in cron timing from delaying delivery by a day.

For each due subscriber, the run scans published jobs in bounded pages using a database cutoff on the later of publication and arrival on the board, then orders matches the same way and keeps only the newest 20. There is no fixed pool size, so an eligible older or late-imported job is not missed merely because many newer jobs exist. After a successful send the watermark advances to the run time, so matches beyond the first 20 do not carry over. A failed send leaves the watermark unchanged.

Sample jobs are excluded. If both attempts to save the watermark fail after delivery, the next run can repeat a digest. Check the server logs for `Alert digest bookkeeping failed after the email was sent`.

Every digest includes a one-click unsubscribe link and says how to change filters: unsubscribe and sign up again. The message also sets `List-Unsubscribe` and `List-Unsubscribe-Post`. Mail clients that support one-click unsubscribe call `POST /alerts/unsubscribe/one-click` and receive an empty 200 response. GET redirects to the confirmation page without changing the subscription. Visitors can also open `/alerts/unsubscribe` and submit the button.

Confirm and unsubscribe pages stay available after you disable alerts, so people can still stop mail. Both pages are `noindex`.

Unsubscribe tokens and confirm tokens are stored as hashes. The unsubscribe token is derived from the subscriber id, the email, and `PAYLOAD_SECRET`. Each digest stores the current hash before it is sent, so the newest email's link works even if the secret or the address changed. Links in older emails stop working after such a change.

## Sending compliantly

Publish SPF, DKIM and DMARC records for your sending domain. Review bounces and complaints in Resend. Bordful relies on the Resend account suppression list and has no webhook for these events.

Use a verified domain and an accurate sender name and postal address. Send a test digest, check both email formats and confirm that unsubscribing stops delivery. Keep `PAYLOAD_SECRET` stable so old links keep working.

A first signup records `subscribedAt`. A repeat request stays separate in `pendingSubscribedAt` until confirmation. Bordful keeps the first confirmed signup’s `consentSource` and `consentText`, plus `firstConfirmedAt` and the most recent `confirmedAt`. Older records can have missing fields. `consentConfirmedAt` dates the first known wording, which can be later than a legacy confirmation. Consent records exclude IP addresses and browser identifiers.

Unsubscribing sets `unsubscribedAt`. Only confirmation clears it. Cleanup deletes abandoned first requests but restores unsubscribed status for abandoned repeat requests. Keep suppressed addresses out of imports. Deleting a subscriber removes consent and suppression records from the live database. Review retention in backups too.
