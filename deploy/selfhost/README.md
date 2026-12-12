# Self-hosted deploy (Dokploy on a VPS)

Bordful also runs from the `Dockerfile` at the repo root. Vercel does not use it.

- Build args: `NEXT_PUBLIC_SERVER_URL`, `NEXT_PUBLIC_LOGO_DEV_TOKEN`, `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_REPLAY`, `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE`, `BORDFUL_MARKETING`. Set `BORDFUL_DOCS_REF` (the branch, tag or commit being built, for example `main`) to show docs dates; forks also set `BORDFUL_REPO`. Without a ref the docs pages show no date.
- Runtime env: `DATABASE_URL`, `PAYLOAD_SECRET`, `CRON_SECRET`, `NEXT_PUBLIC_SERVER_URL`, `BORDFUL_MARKETING`, Sentry and Resend keys as needed.
- Mount a volume at `/app/media`. With no Vercel Blob variables, uploads are stored there.
- Behind Cloudflare, with the origin open only to Cloudflare, set `TRUST_CLOUDFLARE_IP=1` so the alerts rate limit reads `cf-connecting-ip`.
- Vercel Cron does not run here. Install the units in this folder on the host:

```sh
install -m 0755 bordful-cron.sh /usr/local/bin/bordful-cron.sh
install -m 0644 bordful-cron-*.service bordful-cron-*.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now bordful-cron-expire.timer bordful-cron-bordfeed.timer bordful-cron-alerts.timer
```

The script reads `CRON_SECRET` from the running container, so no secret is written to disk. It looks for a container whose name starts with `bordful-web`; set `BORDFUL_CONTAINER` in a systemd drop-in for another name.
Run each cron in one place only: turn off the Vercel crons before enabling these timers.
