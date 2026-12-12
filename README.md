# Bordful

[Bordful](https://bordful.com/about) is Craftled’s free, MIT-licensed job board software built with Next.js, Payload CMS and PostgreSQL. [Self-host it with Docker](deploy/selfhost/README.md) or try the [live board](https://bordful.com/jobs).

[Bordfeed](https://bordfeed.com/?ref=bordful&utm_source=bordful&utm_medium=readme) is Craftled's job data service: structured jobs from company hiring pages, kept current. A new board shows sample jobs from it with no account. Connect your own Bordfeed feed to fill the board with the roles you choose. See [Bordfeed](docs/bordfeed.md).

Bordful 1.0 is a rebuild on Payload 4. The Airtable edition (0.x, latest 0.2.0) lives on the [airtable branch](https://github.com/craftled/bordful/tree/airtable).

[![Deploy with Vercel](https://vercel.com/button)](<https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fcraftled%2Fbordful%2Ftree%2Fmain&project-name=bordful&repository-name=bordful&env=PAYLOAD_SECRET%2CCRON_SECRET&envDescription=PAYLOAD_SECRET%20signs%20admin%20sessions%20(32%2B%20random%20characters).%20CRON_SECRET%20guards%20the%20cron%20routes.&envLink=https%3A%2F%2Fgithub.com%2Fcraftled%2Fbordful%2Fblob%2Fmain%2Fdocs%2Fdeploy.md&stores=%5B%7B%22type%22%3A%22integration%22%2C%22protocol%22%3A%22storage%22%2C%22integrationSlug%22%3A%22neon%22%2C%22productSlug%22%3A%22neon%22%7D%2C%7B%22type%22%3A%22blob%22%2C%22access%22%3A%22public%22%7D%5D>)

The button provisions Neon Postgres and Vercel Blob. It then asks for two values:

- `PAYLOAD_SECRET`: 32+ random characters
- `CRON_SECRET`

Details are in [Deploy](docs/deploy.md).

## Features

Bordful 1.0 includes:

- A board with search, filters, and taxonomy archives. Visit `/browse` for skills, USD salary bands and companies hiring by category
- Job and company pages with JobPosting JSON-LD
- Saved and applied jobs, kept in the visitor's browser (`/saved`, not indexed)
- RSS 2.0, Atom 1.0 and JSON Feed
- Sitemap and robots. A taxonomy archive with fewer than 3 real jobs (sample jobs do not count) is `noindex` and left out of the sitemap, but still opens for visitors
- Sample jobs from a Bordfeed template on first deploy
- Connect Bordfeed in the admin, or with `bun run bordful connect`
- Post a Job through a Stripe payment link, with admin publish and automatic expiry
- Email job alerts via Resend with double opt-in (weekly default, daily option)
- Import blocklist for Bordfeed jobs
- Light and dark themes, with a header toggle
- Theme colors, fonts, radius, and logo in admin settings
- An update notice in the admin, and `bun run bordful:upgrade` to merge upstream changes
- Company logos from Logo.dev for companies with no uploaded logo
- `bun run bordful reset-password` for a lost admin password
- Nonce-based CSP and security headers
- Optional Sentry error monitoring

## Quick start

Prerequisites: Bun 1.4.5, Node.js 26.13.1 or later in the 26 line (see .nvmrc), and Postgres 17.

```bash
bun install
cp .env.example .env
```

Fill `DATABASE_URL`, `PAYLOAD_SECRET`, and `CRON_SECRET` in `.env`.

```bash
bun run payload migrate
bun run dev
```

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
- Migrations run on first database connect in production, which can happen during the build. Keep your own migrations backward compatible. See [Deploy](docs/deploy.md).
- The admin update notice follows GitHub releases, so it stays quiet about fixes merged after the v1.0.0 tag. Run `bun run bordful:upgrade` to get them. See [Upgrading](UPGRADING.md#upgrade-command).
- A new board's first sync can bring jobs from the last hour with only the employer name, because Bordfeed links companies after a job arrives. The sync joins a later job from the same employer to that company, but it does not fetch a job that is already on the board again, so a name-only company keeps its bare record until Bordfeed sends one of that employer's jobs again.
- A third-party script needs `next/script`: current browsers ignore `csp.extraScriptOrigins` because of `'strict-dynamic'`. There is no option to allow images or iframes from other hosts. See [Configuration](docs/configuration.md#bordfulconfigts).
- Disconnecting Bordfeed deletes imported jobs one at a time. It is tested with 63 jobs, not with thousands.

## Customizing without merge conflicts

Keep your changes in admin settings, `bordful.config.ts`, and `src/custom/**`. See [Customization](docs/customization.md).

## Upgrading

Run `bun run bordful:upgrade`. It merges the latest `main` from craftled/bordful into your board, including the one-time base step a Deploy button project needs. A board created before this command existed runs the upstream copy once. See [Upgrading](UPGRADING.md). The admin update notice links to Upgrading. Breaking notes are in [Changelog](CHANGELOG.md).

## Security

See [Security](SECURITY.md).

## Code of Conduct

See [Code of Conduct](CODE_OF_CONDUCT.md).

## License (MIT)

Bordful is [MIT licensed](LICENSE).

## Sponsors

Bordful is supported by these open source programs.

<p>
  <a href="https://neon.com"
    ><img src=".github/assets/neon.svg" alt="Neon" height="40"></a
  >
  &nbsp;&nbsp;&nbsp;&nbsp;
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
