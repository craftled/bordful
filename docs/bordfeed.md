# Bordfeed

Sample mode means there is no connected feed. A new Compose board starts empty.

## Sample mode

With startup samples enabled, Bordful loads up to 20 jobs from the template in `board.defaultTemplateId` (default `fully-remote`). That template id is stored on first boot, so a board that upgrades keeps its earlier template.

On a new board, click **Load sample jobs** on the admin dashboard. No account is needed. The listings become public immediately. For automatic loading, add `BORDFUL_SEED_SAMPLES=true` to `.env` and run `docker compose up -d web`. The app checks for samples on startup until it records a sync. The optional [Bordfeed timer](deploy.md#crons) can also fetch samples even when startup imports are off.

Sample jobs use origin `bordfeed_sample`. They are `noindex`. They are left out of the sitemap, the RSS, Atom and JSON feeds, and JobPosting JSON-LD. They are never included in alert emails.

The footer only shows "Jobs by Bordfeed" when the board has a published, unexpired sample or imported job. An empty or manual-only board has no credit. You can hide that credit only when the connection state is `connected`.

## Connect in the admin

Open `/admin` and expand **Import jobs with Bordfeed (optional)**. The Connect Bordfeed card asks for:

1. Your email and the board name.
2. The 6-digit code Bordfeed emails you.
3. A workspace, when that email belongs to several Bordfeed workspaces. Pick one. Bordful registers again with that workspace.

If the code was already used, Bordfeed does not return the API key again. The card tells you to paste the key from your Bordfeed dashboard instead.

If your Bordfeed account uses two-factor sign-in, an emailed code cannot create an API key. The card says so and opens the paste-key path. Sign in to Bordfeed, create a key under Organization, then API keys, and paste it. The card also opens the paste-key path when the Bordfeed account is disabled or Bordfeed is not accepting new sign-ups.

"Already have a Bordfeed API key?" opens the paste-key path. A wrong key is not stored. After a valid key, Bordful creates the feed and runs the first sync.

Bordfeed allows 5 signups per hour from one IP address. Shared hosts can hit that limit. Paste an API key, or try again in an hour.

Only admins can connect Bordfeed. Bordful also limits each admin to 5 sign-up attempts per 10 minutes, and each signup to 10 code attempts per 15 minutes. These counts are kept in memory on each server instance, so they are a first layer only. A pasted key must be 10 to 200 characters.

The API key is stored encrypted with `PAYLOAD_SECRET`. It is hidden from every API read and it is never shown again. The admin shows a hint (`bf_...` plus the last 4 characters). Rotating `PAYLOAD_SECRET` makes the stored key unreadable, so you reconnect. Reconnecting after a disconnect starts from the newest jobs; see [Daily sync](#daily-sync).

The feed Bordful creates uses your site name from Site settings. If the site still has the default name "Job Board", the feed takes the template name, for example "Fully Remote". It keeps the template filters.

A new Bordfeed account shows 0 credits until its first feed read, which adds the free starting credit (2,000 jobs on pay as you go). If Bordfeed answers with a credits or payment error, the admin card says so, and existing samples stay on the board.

The first nonempty import replaces existing samples. An empty first feed keeps any samples already on the board. A board without samples can remain empty.

## CLI

From the repo:

```bash
bun run bordful connect --email owner@example.com --board-name "Example Board"
bun run bordful sample
bun run bordful sync
bun run bordful status
```

`connect` uses the same email, code, and workspace steps as the admin. `utm_medium` is `cli` instead of `admin`. `sample` disconnects and returns the board to sample mode, like Disconnect in the admin. `sync` runs a sync now. `status` prints the state, the key hint, the feed id, and the last sync. It never prints the API key.

`connect` needs `--board-name` together with `--email`. Other options: `--code <code>` (without it, `connect` asks for the code, or reads it from stdin when stdin is not a terminal), `--workspace <slug>` (needed when the email belongs to several workspaces and there is no terminal; the command prints the slugs and exits 1), `--key <key>`, and `--json` for one JSON result on stdout. `connect` exits 0 when connected, 1 when it fails, and 2 when it is waiting for a code. `sync` exits 1 when the sync ends in an error and 0 otherwise. `sample` exits 1 when it cannot disconnect, for example while a sync is running. `BORDFEED_API_KEY` is used only when `--key` and `--email` are both absent, so passing `--email` always starts the email-code flow. `--database-host` belongs to `reset-password`.

The CLI process cannot refresh the Next.js cache. The board updates within 5 minutes.

## What Bordful sends

Register (`POST /api/agent/register`) sends:

| Field | Value |
| --- | --- |
| `email` | The address you entered |
| `agent_name` | `bordful` |
| `board_name` | Site name, or the CLI board name. Sent only when it is 1 to 80 characters, has no control character, and is not a URL or domain. Otherwise it is left out and Bordfeed names the workspace from the email. |
| `ref` | `bordful` |
| `utm_source` | `bordful` |
| `utm_medium` | `admin` or `cli` |
| `utm_campaign` | `connect` |
| `install_id` | SHA-256 hex of the random install id stored for this board |
| `template_id` | The connection template id |
| `workspace` | Only when you picked a workspace |

Every Bordfeed call also sends `X-Bordfeed-Client: bordful/<version>` (this release: `bordful/1.0.0`).

To turn off the header and `install_id`, set `telemetry.clientHeader` to `false` in `bordful.config.ts`. `ref` and the `utm_*` fields stay.

The footer credit URL is `https://bordfeed.com/?ref=bordful&utm_source=bordful&utm_medium=credit&utm_campaign=board`.

## Daily sync

Install the [Bordfeed timer](deploy.md#crons) to run `/api/cron/bordfeed` at 06:00 UTC. "Sync now" in the admin and `bun run bordful sync` run the same sync. A PostgreSQL transaction lock serializes connection changes so a stale sync cannot restore credentials after a reset. Only one sync runs at a time. A sync that starts while another is running fetches nothing and says so.

- The first sync after you connect fetches one page of the newest jobs: `jobsPerSync` jobs, 50 by default. It does not page through the rest of the feed, and it does not unpublish jobs that are not in that page.
- Every later sync does two things:
  - **Checks the board's jobs.** It looks up the next 200 published Bordfeed jobs on the board by id (`POST /api/v1/job-statuses`) and unpublishes the ones Bordfeed no longer shows, whether they closed, expired, filled or were archived. Unpublished jobs are not deleted. The next sync goes on from where this one stopped and wraps to the start, so a board of up to 200 Bordfeed jobs is fully checked every sync. With the daily cron, a board of 1,000 Bordfeed jobs notices a closed job within 5 days, and a board of 2,000 within 10. Jobs past their own expiry date (`valid_through`) are also handled by the board's expire cron.
  - **Adds new jobs.** It reads jobs that first appeared in the feed since the last sync (`since_field=first_visible`) and adds them, up to `jobsPerSync`.
- A job already on the board is not fetched again when Bordfeed edits it. Bordfeed touches `updated_at` on routine scrapes, so asking for every updated job would refetch most of the feed each day.
- If more new jobs appeared than `jobsPerSync`, the next sync continues from where this one stopped. The `since` point moves forward only after all of them are read, so no new job is skipped. A sync adds at most `jobsPerSync` jobs, so on a busy feed raise `jobsPerSync` or run the sync more often by changing the host timer for `/api/cron/bordfeed`.
- A job that closes and later reopens keeps its first-appeared time, so it does not come back as a new job. It stays unpublished.
- Requests to Bordfeed are paced about 500 ms apart. A read that gets a 5xx or 429 is retried up to 3 attempts in all, waiting for `Retry-After` up to 10 seconds, and a dropped connection gets one retry. A POST (register, verify, create feed) is retried only on a 429, because a 5xx can arrive after Bordfeed already created the feed or used the code.
- One free request checks up to 200 jobs previously billed to your workspace. Unknown jobs and older servers use individual `GET /api/v1/jobs/{id}` lookups at about two per second. Checks stop after 120 seconds so the rest of the sync fits in the cron's time limit. A failed check never holds back new jobs.
- An unpublished job stays down unless Bordfeed sends it again, which later syncs rarely do, so the sync guards against a Bordfeed incident. If at least 10 jobs were checked and 80% or more came back gone (or at least 5 and all of them), it unpublishes nothing and the admin shows: "Bordfeed reported most of the checked jobs as gone, so the board kept them published for now." The same slice must come back that way on two later syncs, at least 12 hours apart. The board still keeps those jobs until `BORDFEED_ALLOW_MASS_UNPUBLISH=1`. With that set, one sync unpublishes at most 10 of the held jobs and leaves the rest for a later sync. Normal churn stays well under that line and is unpublished as usual, with no cap from this guard.
- A job whose lookup keeps failing with an unexpected answer is skipped, so it cannot stop later checks. New jobs are read for at most 210 seconds of the sync, so the board write still fits in the cron's time limit.
- A sample job you unpublish stays unpublished.
- Disconnect removes the saved key and deletes imported Bordfeed jobs, including drafts. The confirmation shows the count. If deletion fails for a published job, Bordful tries to unpublish it. Manually posted jobs, companies and their logos stay. Reconnecting starts with the newest `jobsPerSync` jobs.
- Disconnect and sync cannot run together. If a sync is running, try Disconnect again when it finishes.
- Disconnect switches to sample mode and tries to load samples immediately. If the request fails, run [the CLI sync command](#cli) or wait for the next scheduled sync if you installed the timer.

## Import blocklist

**Globals → Import blocklist** in the admin keeps Bordfeed jobs you don't want off the board. It has three lists, one entry per line. None of them are case-sensitive.

| List | Matches |
| --- | --- |
| Companies | The exact company name. |
| Domains | The company domain, the apply link and the source listing link. `example.com` also covers `jobs.example.com`. |
| Keywords | Whole words or phrases in the job title and summary. `java` does not match `JavaScript`. |

- A sync drops matching jobs before it creates their companies, so a blocked company gets no page. They count as skipped in the sync summary.
- Saving the blocklist unpublishes imported jobs on the board that match it. Jobs are unpublished, not deleted.
- A blocked job stays unpublished when Bordfeed sends it again.
- Removing an entry does not republish anything. A job comes back only if Bordfeed sends it again.
- Manual and paid jobs are never affected.
- Bordfeed still delivers blocked jobs, so they still use credits.

## Credits per sync

Bordfeed charges one credit for each job your workspace receives for the first time. A job it sends again, even after it changed or closed, is free, and an empty page is free. Checks are free too: Bordfeed answers a lookup of a job that is no longer active with a 404 before it charges anything, and the board only checks jobs it already received. If a check is ever billed (a job fetched under a different workspace), the sync counts the credit against its caps and stops checking for that run. On pay as you go one credit is $0.01, and a new account starts with 2,000 credits ($20).

These caps apply to manual and scheduled syncs. They do not reserve credits.

| Setting | Default | Range | What it caps |
| --- | --- | --- | --- |
| `jobsPerSync` | 50 | 20 to 100 | Jobs one sync fetches. The first sync is one page of this size; later syncs fetch at most this many new jobs. |
| `jobsPerDay` | 200 | 20 to 5000 | Jobs fetched per UTC day across every sync, cron and manual. At the cap a sync makes no request and the admin says so. |

Set the defaults in `bordful.config.ts` under `bordfeed.sync`. Config values outside the range are clamped. Admins can set either one for this board in the Bordfeed Connection global, which rejects values outside the range. A value there wins. Leave it empty to use the config value.

Caps count fetched jobs, including those delivered for free. Actual charges can be lower.

If the balance cannot cover a page, Bordfeed answers 402 and the admin shows: "This Bordfeed workspace does not have enough credits for this sync." The board keeps its jobs. Top up in Bordfeed, then sync again.

## Disconnect performance

On local PostgreSQL 17 with synthetic imports and a mock sample feed, Disconnect took 1.33 seconds for 3,000 jobs and 2.32 seconds for 10,000. The CLI took 3.63 and 2.67 seconds respectively, including startup. These are single runs. Real feed latency and database load vary.

To time the shared reset on a disposable local database, set `DATABASE_URL_TEST` to a database ending in `_test` and run `BORDFUL_BENCH=1 bun run test:int disconnect-benchmark --reporter=verbose --silent=false`. The benchmark resets that database.
