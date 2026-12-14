# Deploy

Run Bordful on one server with Docker Compose. The stack includes PostgreSQL 17 and a Next.js server with local file storage. No hosted database, storage account or job feed is required.

## What you need

For a local trial, use Docker on your computer. For a public board, budget for a server that can run the app and PostgreSQL together, persistent storage, off-site backups and a domain. For example, a $10/month server, $2/month backups and a $12/year domain would total $13/month before taxes and usage charges. This is a budgeting example. Check your host’s prices for traffic and storage. You manage updates, backups and HTTPS. Stripe payments, Resend email and a live Bordfeed feed are optional and have separate pricing.

Developers with an existing PostgreSQL 17 server can use [interactive local setup](../README.md#local-development-without-docker) instead of Compose.

## Quick start

Install Git, OpenSSL and Docker. Run `docker info` to check the engine and `docker compose version` to check Compose. If Docker reports an unknown `compose` command, install the Compose plugin before continuing.

```sh
(
  set -eC
  umask 077
  git clone https://github.com/craftled/bordful.git
  cd bordful
  for key in POSTGRES_PASSWORD PAYLOAD_SECRET CRON_SECRET; do
    value=$(openssl rand -hex 32)
    echo "$key=$value"
  done > .env
  docker compose up -d --build
)
```

Run the remaining commands inside `bordful`. Back up `.env` privately. To restart, run `docker compose up -d` without regenerating credentials. Changing `POSTGRES_PASSWORD` in the file won't change an initialized database's password.

### First sign-in

1. Keep the board private until you create the first administrator. On a remote host, run `ssh -N -L 3000:127.0.0.1:3000 user@your-server` from your computer and leave it running.
2. Open [the admin](http://localhost:3000/admin) and create your account. The first user automatically becomes an administrator. If the page isn't ready, check `docker compose ps` and `docker compose logs web`.
3. Choose **Publish your first job**. Enter a title and company name. Select an existing company or leave Company blank to match or create a profile by name. Open **Description & apply**, add a description and an application URL or email, then select **Publish changes**. You can save incomplete work as a draft. Check [the board](http://localhost:3000/) for your listing. An empty board before your first post is expected. [Sample jobs](bordfeed.md#sample-mode) are optional.
4. Before going live, [schedule expiry](#crons) on the host. Compose runs the app and database only.

## Custom domain

Choose an unused hostname and point it at the server. If the name still fails to resolve, check the DNS record and allow time for cached lookups to expire. Set `NEXT_PUBLIC_SERVER_URL=https://jobs.example.org` in `.env` using your domain and rebuild with `docker compose up -d --build`. The app uses that origin for links, admin requests and metadata.

Terminate HTTPS at your reverse proxy and forward to `127.0.0.1:3000`. Keep PostgreSQL private. Preserve the public Host and scheme and replace client-supplied IP headers with the real address. Apply request limits to search and signup routes. Only set `TRUST_CLOUDFLARE_IP=1` when the origin accepts traffic exclusively from Cloudflare.

## Storage and upgrades

Compose stores PostgreSQL and uploads in separate named volumes. Back up the database, media and secrets together. Test restoring them on a separate server. Avoid `docker compose down -v`, which deletes the volumes. To change the image, rebuild with the same project name and credentials. Payload runs pending migrations on the first production database connection.

For an existing deployment, read [Upgrading](../UPGRADING.md) before switching storage. If you already manage PostgreSQL, build the root Dockerfile directly, supply `DATABASE_URL` at runtime and mount a persistent writable volume at `/app/media`. See [host setup](../deploy/selfhost/README.md).

## Environment variables

Compose reads `.env` for the settings declared in `compose.yaml`. For a custom deployment, pass the other settings directly to the server or build. Rebuild after changing any `NEXT_PUBLIC_*` value. Never pass database credentials or private keys as build arguments.

| Variable | Required | Who sets it | Notes |
| --- | --- | --- | --- |
| `POSTGRES_PASSWORD` | Compose | You | Generate a random hex string so it is safe in the connection URL. |
| `DATABASE_URL` | Yes | Compose or you | PostgreSQL connection URL. The app maps `prefer`, `require` and `verify-ca` to `verify-full` unless you opt into libpq compatibility. |
| `PAYLOAD_SECRET` | Yes | You | At least 32 random characters. Keep the same secret across deployments. |
| `CRON_SECRET` | Yes for Compose and scheduled jobs | You | Private bearer secret for cron routes. |
| `NEXT_PUBLIC_SERVER_URL` | Public boards | You | Public origin without a trailing slash. Defaults to `http://localhost:3000`. Set at build and runtime. |
| `BORDFUL_SEED_SAMPLES` | No | You | Compose defaults to `false`. See [Sample mode](bordfeed.md#sample-mode) to enable startup imports. Outside Compose, an unset variable preserves automatic seeding. |
| `TRUST_CLOUDFLARE_IP` | No | You | Defaults to `0`. Use `1` only with a Cloudflare-only origin. See [Custom domain](#custom-domain). |
| `APP_PORT` | No | You | Compose host port, default 3000. Update the public origin if needed. |
| `BORDFUL_MARKETING` | No | You, only on bordful.com | `true` only for bordful.com. Leave unset or `false` on a fork. Marketing routes stay off unless this is `true`. |
| `RESEND_API_KEY` | No | You | Job alerts stay off without it. See [Job alerts](alerts.md). |
| `RESEND_BASE_URL` | No | You | Resend API origin. Empty uses the SDK default. |
| `NEXT_PUBLIC_LOGO_DEV_TOKEN` | No | You | A [Logo.dev](https://logo.dev) publishable key (`pk_...`). Companies with no uploaded logo then show their Logo.dev logo by domain, or by the company website if no domain is stored, ahead of any logo URL. The footer credits Logo.dev. A secret key (`sk_...`) is ignored, because the key is visible in page HTML. Inlined at build time, so redeploy after changing it. |
| `BORDFEED_BASE_URL` | No | You | Overrides `bordfeed.baseUrl` in `bordful.config.ts`. `http` is allowed here for local mocks. Use `https` for a real board. |
| `BORDFEED_API_KEY` | No | You | CLI fallback for `bun run bordful connect` when neither `--email` nor `--key` is supplied. Leave empty to connect in the admin. |
| `BORDFEED_ALLOW_MASS_UNPUBLISH` | No | You | Set to `1` only to let a confirmed Bordfeed incident unpublish jobs. Leave unset. See [Daily sync](bordfeed.md#daily-sync). |
| `BORDFUL_RELEASES_URL` | No | You | Update check endpoint. The check runs at most once every 24 hours. Default: `https://api.github.com/repos/craftled/bordful/releases?per_page=20`. |
| `SENTRY_DSN` | No | You | Server and edge error capture. Unset means Sentry is off. |
| `NEXT_PUBLIC_SENTRY_DSN` | No | You | Browser error capture. The ingest origin is also added to the CSP `connect-src`. Inlined at build, so redeploy after changing it. |
| `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` | No | You | Trace sample rate, `0` to `1`. Empty uses `0.1`. |
| `NEXT_PUBLIC_SENTRY_REPLAY` | No | You | Session Replay in the browser. Only `true` after trimming turns it on. |
| `SENTRY_AUTH_TOKEN` | No | You, for source maps | Source map upload token. Mark Sensitive. Upload needs this plus `SENTRY_ORG` and `SENTRY_PROJECT`. |
| `SENTRY_ORG` | No | You, for source maps | Sentry org slug. Craftled uses `craftled-se`. |
| `SENTRY_PROJECT` | No | You, for source maps | Sentry project slug. Craftled uses `bordful`. |

Company logos on the board use the first of these that applies: the uploaded logo, Logo.dev by domain (when `NEXT_PUBLIC_LOGO_DEV_TOKEN` is set), the company's logo URL only if its host is already in the CSP `img-src` list, and otherwise a letter tile. Sample or imported `logo_url` values can point at employer ATS hosts such as `myworkdayjobs.com`. Those hosts are not added to CSP `img-src`, so their logos show the letter tile. A logo that fails to load in the browser also falls back to the letter tile.

## Error monitoring (optional)

Sentry is off by default. Set `SENTRY_DSN` to capture server and edge errors, and `NEXT_PUBLIC_SENTRY_DSN` to capture browser errors. Events use `NODE_ENV` as the environment tag.

`NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` sets the trace sample rate, a number from `0` to `1`, with `0.1` the default. `NEXT_PUBLIC_SENTRY_REPLAY` turns on Session Replay in the browser, and only the exact value `true` after trimming turns it on: `1` and `TRUE` mean off. Replay masks all text and all inputs and blocks all media. Its compression worker runs from a blob URL, so the CSP gains `worker-src 'self' blob:`, and its events go to the ingest origin from `NEXT_PUBLIC_SENTRY_DSN`, which the CSP `connect-src` allows.

Bordful turns off everything Sentry collects about people: request bodies, cookies, query strings, IP addresses and most headers. It also removes database values and link tokens from error messages and URLs before they are sent.

Readable stack traces need source maps. Set all three of `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, and `SENTRY_PROJECT` to upload them during the build. With any of the three unset the build skips the source map upload. Keep the upload token out of image layers. The supplied Dockerfile does not upload source maps.

Set the DSNs in the build environment too, not only at runtime. `NEXT_PUBLIC_*` values are inlined at build time, and whether `withSentryConfig` wraps the build is decided at build time, so a DSN that exists only at `docker run` leaves that build wiring off. Redeploy after changing any of them.

Browser capture starts only after the Sentry module loads asynchronously, so an error thrown before that, such as during first hydration, is not captured, and the page-load trace starts late. See the [Sentry Next.js manual setup](https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/).

## Crons

The application exposes authenticated GET routes. Install the [systemd timers](../deploy/selfhost/README.md) or have your scheduler send `Authorization: Bearer <CRON_SECRET>` to these routes. Run each schedule in only one place. Enable expiry for every board, alerts when configured, and the Bordfeed timer only for boards using a feed or samples. The Bordfeed route can fetch samples even if startup seeding is off.

| Path | UTC schedule |
| --- | --- |
| `/api/cron/bordfeed` | 06:00 (`0 6 * * *`) |
| `/api/cron/expire` | 05:30 (`30 5 * * *`) |
| `/api/cron/alerts` | 08:00 (`0 8 * * *`) |

See [Daily sync](bordfeed.md#daily-sync) for import behavior and [Credits per sync](bordfeed.md#credits-per-sync) for limits.

## Admin sign-in

Create the first admin as soon as the board is deployed. Until then, anyone who opens `/admin` can create it.

After 5 failed sign-ins an account locks for 10 minutes, then it can sign in again. An admin can unlock it sooner.

Bordful does not send password reset emails. The "Forgot password?" link on the login page points here. If you lose your password, ask another admin to set a new one in Users, or set it yourself from a clone of your repo. Use the deployed revision, set `DATABASE_URL` to the intended database from a trusted machine with database access, then run the following commands.

```bash
bun install --frozen-lockfile
BORDFUL_SEED_SAMPLES=false PAYLOAD_SECRET=$(openssl rand -hex 32) bun run bordful reset-password --email owner@example.com
```

The first run does not reset a password. It prints the database it would change as `host:port/database`. Confirm the host, port and database name, then repeat the command with `--database-host` and the exact printed target.

The check matters because the command boots your app, which can seed whatever `DATABASE_URL` points at, and migrates it when `NODE_ENV` is `production`. If the folder you run it from has no `.env` file, the Payload CLI loads the first one it finds in a parent folder, which can belong to a different project. The check also stops if `DATABASE_URL` connects somewhere other than its URL host, for example through a `host` query parameter or a socket path.

Check out the same commit your site is deployed from before you run the command. Booting with `NODE_ENV=production` applies pending migrations, so a newer checkout could migrate the production database ahead of the live app.

The confirmed command prints a new password once, clears any lockout, and signs that user out everywhere. Sign in, then change the password in Users. If the email does not match a user, the command lists the admin emails.

The `PAYLOAD_SECRET` in the command is a throwaway. A password reset does not need the real value. Do not save it to the project.

Anyone who has `DATABASE_URL` can reset a password this way, so treat it like an admin password.
