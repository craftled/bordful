# Host setup

Start with the [Compose guide](../../docs/deploy.md). The instructions below also work with a standalone Docker container on a Linux server, including Dokploy.

For a separate image build, pass `NEXT_PUBLIC_SERVER_URL` as a build argument and runtime variable. Supply `DATABASE_URL`, `PAYLOAD_SECRET` and `CRON_SECRET` at runtime. Mount persistent storage at `/app/media` writable by the image's `app` user. The Dockerfile lists optional public build settings. To display docs dates, pass `BORDFUL_DOCS_REF` and, on a fork, `BORDFUL_REPO`.

## Scheduled jobs

Run these commands as root from this directory on a systemd host with Docker. The helper uses the default Compose container prefix `bordful-web`. For another project name, set `Environment=BORDFUL_CONTAINER=yourproject-web` in a systemd service override for each timer's service.

```sh
install -m 0755 bordful-cron.sh /usr/local/bin/bordful-cron.sh
install -m 0644 bordful-cron-*.service bordful-cron-*.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now bordful-cron-expire.timer
```

Enable `bordful-cron-alerts.timer` for email digests and `bordful-cron-bordfeed.timer` for feed or sample imports. Each timer specifies its UTC schedule. Disable any other scheduler for that route before enabling a timer. The helper reads `CRON_SECRET` inside the running container. It refuses to choose between multiple matching containers during a rollout.
