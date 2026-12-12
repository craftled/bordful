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

Bordful always answers "Check your inbox to confirm your job alerts." It does not say whether that address was already subscribed.

On Vercel, BotID checks each `/alerts` signup before any subscriber write or email. Deep Analysis can be enabled under Firewall, then Rules (Pro or Enterprise). Off Vercel the check is skipped, and the per-IP window (5 signups per 10 minutes, kept in memory on each server instance) and the per-email confirmation cooldown still apply. BotID turns on when `NEXT_PUBLIC_VERCEL_ENV` is set, so do not set it by hand off Vercel: the check would fail and every signup would be dropped.

The confirmation email links to `/alerts/confirm`. The visitor must submit the confirm button. Opening the link does not confirm, so a mail scanner that prefetches the URL does not subscribe them.

A signup nobody confirms is deleted after 7 days by the daily `/api/cron/expire` run, and its confirm link stops working. The visitor can sign up again.

## Digests and unsubscribe

`/api/cron/alerts` runs daily at 08:00 UTC. A subscriber receives a digest only when both are true:

- Their period has passed since the last digest, or since they confirmed (7 days for weekly, 1 day for daily).
- At least one new published job matches their filters. A job counts as new from when it reaches your board, even if it was posted earlier. A digest lists the 20 matching jobs that reached your board last. When nothing matches, nothing is sent and the subscriber is checked again at the next run.

A subscriber counts as due one hour before the period ends, so a daily subscriber is not skipped when the cron runs a few minutes earlier than the day before.

A run looks at the 1000 newest published jobs, sorted by their posted date. On a board with more published jobs than that, a job imported late with a posted date older than all of them is not seen. A failed send is retried at the next run.

Sample jobs are never emailed. Jobs already covered by an earlier digest are not sent again. A second run in the same period does not send another copy.

Every digest includes a one-click unsubscribe link and says how to change filters: unsubscribe and sign up again. Submitting `/alerts` with an already active address changes nothing. The message also sets `List-Unsubscribe` and `List-Unsubscribe-Post`. Mail clients that support one-click unsubscribe call `POST /alerts/unsubscribe/one-click` and receive an empty 200 response. GET redirects to the confirmation page without changing the subscription. Visitors can also open `/alerts/unsubscribe` and submit the button.

Confirm and unsubscribe pages stay available after you disable alerts, so people can still stop mail. Both pages are `noindex`.

Unsubscribe tokens and confirm tokens are stored as hashes. The unsubscribe token is derived from the subscriber id, the email, and `PAYLOAD_SECRET`. Each digest stores the current hash before it is sent, so the newest email's link works even if the secret or the address changed. Links in older emails stop working after such a change.

## Sending compliantly

Publish SPF, DKIM and DMARC records for your sending domain. Review bounces and complaints in Resend. Bordful relies on the Resend account suppression list and has no webhook for these events.

Use a verified domain and an accurate sender name and postal address. Send a test digest, check both email formats and confirm that unsubscribing stops delivery. Keep `PAYLOAD_SECRET` stable so old links keep working.

A first signup records `subscribedAt`. A repeat request stays separate in `pendingSubscribedAt` until confirmation. Bordful keeps the first confirmed signup’s `consentSource` and `consentText`, plus `firstConfirmedAt` and the most recent `confirmedAt`. Older records can have missing fields. `consentConfirmedAt` dates the first known wording, which can be later than a legacy confirmation. Consent records exclude IP addresses and browser identifiers.

Unsubscribing sets `unsubscribedAt`. Only a new confirmation clears it and resumes delivery. After seven days, cleanup deletes never-confirmed signups and returns abandoned repeat attempts to unsubscribed status. Keep suppressed addresses out of imports. Review retention and deletion requests, including how long copies remain in backups. Deleting a subscriber removes their consent and suppression records from the live database.
