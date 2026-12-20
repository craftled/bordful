# Bordful

[Bordful](https://bordful.com/about) is Craftled’s free, MIT-licensed job board software built with Next.js, Payload CMS and PostgreSQL. [Self-host it with Docker](docs/deploy.md) or try the [live board](https://bordful.com/jobs).

**Choose one setup path.** [Docker Compose](#run-with-docker-compose) starts the app and database together. For development with your own PostgreSQL database, use [the interactive installer](#local-development-without-docker). No Bordful or Bordfeed account is required.

## Run with Docker Compose

You need Git, OpenSSL and Docker with the Compose plugin. Check that Docker is running and `docker compose version` works. For a new installation, run this once in a terminal.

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

Open [the admin](http://localhost:3000/admin) **before making the site public**. Create your first user, then choose **Publish your first job**. Enter the title and company name. In **Description & apply**, add a description and either an application URL or email. Publish and select **View board**. The [board](http://localhost:3000/) starts empty. [Bordfeed](https://bordfeed.com/?ref=bordful&utm_source=bordful&utm_medium=readme) is optional. You can [try sample jobs](docs/bordfeed.md#sample-mode) without an account.

Keep `bordful/.env` private. Compose publishes the app at `127.0.0.1:3000` by default. Set `APP_PORT` in `.env` to change the host port. Compose starts the app and database but does not schedule expiry, alerts or Bordfeed sync. Before going public, configure HTTPS and backups and schedule expiry. See [Deploy](docs/deploy.md) for restarts, remote access, proxy requirements, timers and the full environment-variable list.

## Features

- A board with search, filters, and taxonomy archives. Search matches titles, company names, locations, remote regions, summaries and skills. Visit `/browse` for skills, USD salary bands and companies hiring by category. Each group counts a job once across spelling variants
- Job and company pages, with JobPosting JSON-LD on eligible job pages
- Saved and applied jobs, kept in the visitor's browser (`/saved`, not indexed)
- RSS 2.0, Atom 1.0 and JSON Feed
- Sitemap and robots. A taxonomy archive with fewer than 3 real jobs (sample jobs do not count) is `noindex` and left out of the sitemap, but still opens for visitors
- Optional sample jobs from a Bordfeed template
- Connect Bordfeed in the admin, or with `bun run bordful connect`
- [Free submissions, paid listings or optional featured upgrades](docs/post-a-job.md), with manual review and automatic expiry for paid jobs
- [Email job alerts](docs/alerts.md) via Resend with double opt-in, a verified sender and a postal address
- Import blocklist for Bordfeed jobs
- Light and dark themes, with a header toggle
- Theme colors, fonts, radius, and logo in admin settings
- An update notice in the admin, and `bun run bordful:upgrade` to merge upstream changes.
- Company logos from Logo.dev for companies with no uploaded logo
- `bun run bordful reset-password` for a lost admin password
- Nonce-based CSP and security headers
- Optional Sentry error monitoring

## Local development without Docker

Prerequisites: Bun 1.4.5, Node.js 26.13.1 or later in the 26 line (see .nvmrc), and Postgres 17.

```bash
git clone https://github.com/craftled/bordful.git
cd bordful
bun run setup
bun run dev
```

Start PostgreSQL and create an empty database first (for example, `createdb bordful` if your local role can create databases). Paste its URL when prompted, for example `postgres://user:password@localhost:5432/bordful`. Setup installs locked dependencies, checks PostgreSQL, generates private secrets, offers sample jobs and runs migrations after confirmation. It leaves an existing `.env` untouched.

For manual setup, run `bun install --frozen-lockfile`, copy `.env.example` to a new `.env`, set `DATABASE_URL` and generate separate values for `PAYLOAD_SECRET` and `CRON_SECRET` with `openssl rand -hex 32`. Run `bun run payload migrate`, then `bun run dev`.

Open `http://localhost:3000/admin` and create the first admin. That user gets the admin role. On a deployed board, do this right away: until then, anyone who opens `/admin` can create it.

## Documentation

- [Deploy](docs/deploy.md)
- [Configuration](docs/configuration.md)
- [Bordfeed](docs/bordfeed.md)
- [Post a Job](docs/post-a-job.md)
- [Job alerts](docs/alerts.md)
- [Theming](docs/theming.md)
- [Customization](docs/customization.md)

## Known limits

- Payload 4 is still a beta upstream. Bordful pins it and bumps it by hand.
- There are no admin password reset emails. See [Deploy](docs/deploy.md#admin-sign-in).
- Production migrations run on the first database connection. Back up PostgreSQL and uploads before switching versions. Read the [rollback notes](UPGRADING.md#within-1x).
- The admin checks for newer version numbers. Earlier 1.0.0 installations receive no notice for the [December 19 archive](UPGRADING.md#within-1x).
- A new board's first sync can bring jobs from the last hour with only the employer name, because Bordfeed links companies after a job arrives. The sync joins a later job from the same employer to that company, but it does not fetch a job that is already on the board again, so a name-only company keeps its bare record until Bordfeed sends one of that employer's jobs again.
- A third-party script needs `next/script`: current browsers ignore `csp.extraScriptOrigins` because of `'strict-dynamic'`. There is no option to allow images or iframes from other hosts. See [Configuration](docs/configuration.md#bordfulconfigts).
- Disconnect removes imported jobs, including drafts, and keeps companies. [Local benchmarks](docs/bordfeed.md#disconnect-performance) cover 3,000 and 10,000 jobs. Large boards should test their own database and hosting time limits.

## Verification

Run `bun run check` for typechecking, lint, unit tests and the Payload access check. If you have no local `PAYLOAD_SECRET`, use `PAYLOAD_SECRET=$(openssl rand -hex 32) bun run check` for this command only. The database and browser suites run separately. Use disposable databases only. Integration tests reset the schema.

CI runs four integration workers with separate PostgreSQL databases. Local `bun run test:int` uses one database by default. Set `DATABASE_URL_TEST` to a disposable database ending in `_int` or `_test`. The [workflow](.github/workflows/ci.yml) also builds once and runs accessibility tests and the remaining browser flows on separate copies of the migrated board. Run [the discovery benchmark](scripts/bench/README.md) with `bun run bench` to test search, browsing and a simulated feed import in a disposable local database. The large Disconnect benchmark is [opt-in](docs/bordfeed.md#disconnect-performance).

## Customizing your board

Keep your changes in admin settings, `bordful.config.ts`, and `src/custom/**`. See [Customization](docs/customization.md).

## Upgrading

Bordful 1.0 is a rebuild on Payload 4. The [Airtable edition](https://github.com/craftled/bordful/releases/tag/v0.2.0) is unsupported. Moving from 0.x requires a fresh installation.

The [v1.0.0 release](https://github.com/craftled/bordful/releases/tag/v1.0.0) includes Docker Compose. If you installed the [November snapshot](https://github.com/craftled/bordful/tree/c0c306057dffa964c64fcafbd6a0bd2f5c72369f), [move media and scheduling](UPGRADING.md#moving-to-local-storage) before switching.

Run `bun run bordful:upgrade`. It merges the latest `main` from craftled/bordful into your board. A board created before this command existed runs the upstream copy once. See [Upgrading](UPGRADING.md). The admin update notice links to Upgrading. Breaking notes are in [Changelog](CHANGELOG.md).

## Security

See [Security](SECURITY.md).

## Code of Conduct

See [Code of Conduct](CODE_OF_CONDUCT.md).

## License (MIT)

Bordful is [MIT licensed](LICENSE).

## Sponsors

Sentry supports Bordful through its open source program.

<p>
  <a href="https://sentry.io">
    <picture>
      <source
        media="(prefers-color-scheme: dark)"
        srcset=".github/assets/sentry-logo-white.svg"
      >
      <source
        media="(prefers-color-scheme: light)"
        srcset=".github/assets/sentry-logo-black.svg"
      >
      <img src=".github/assets/sentry-logo-black.svg" alt="Sentry" height="40">
    </picture>
  </a>
</p>

## Built by Craftled

Built by [Craftled](https://craftled.com).
