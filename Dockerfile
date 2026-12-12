# syntax=docker/dockerfile:1
# Self-hosted image (Dokploy on a VPS). Vercel does not use this file.
FROM oven/bun:1.4.5 AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM oven/bun:1.4.5 AS builder
WORKDIR /app
# Inlined into the browser bundle, so they are build args.
ARG NEXT_PUBLIC_SERVER_URL
ARG NEXT_PUBLIC_LOGO_DEV_TOKEN
ARG NEXT_PUBLIC_SENTRY_DSN
ARG NEXT_PUBLIC_SENTRY_REPLAY
ARG NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE
# Docs dates are read from the GitHub API at this repo and ref. With no ref
# the docs pages show no date, so an old tag never shows newer dates.
ARG BORDFUL_REPO=craftled/bordful
ARG BORDFUL_DOCS_REF
ARG BORDFUL_MARKETING
ENV NEXT_PUBLIC_SERVER_URL=$NEXT_PUBLIC_SERVER_URL \
    NEXT_PUBLIC_LOGO_DEV_TOKEN=$NEXT_PUBLIC_LOGO_DEV_TOKEN \
    NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN \
    NEXT_PUBLIC_SENTRY_REPLAY=$NEXT_PUBLIC_SENTRY_REPLAY \
    NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE=$NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE \
    BORDFUL_REPO=$BORDFUL_REPO \
    BORDFUL_DOCS_REF=$BORDFUL_DOCS_REF \
    BORDFUL_MARKETING=$BORDFUL_MARKETING \
    BORDFUL_STANDALONE=1 \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# next build boots Payload, which needs a secret but never touches the database.
RUN BORDFUL_DOCS_UPDATED="$(bun scripts/docs-updated.mjs)" \
    PAYLOAD_SECRET=build-time-only-not-used-at-runtime-0123456789 \
    bun run build

FROM node:26-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
RUN groupadd -r app && useradd -r -g app app \
    && mkdir -p /app/media && chown app:app /app/media
COPY --from=builder --chown=app:app /app/.next/standalone ./
COPY --from=builder --chown=app:app /app/.next/static ./.next/static
COPY --from=builder --chown=app:app /app/public ./public
# Read from the working directory at request time.
COPY --from=builder --chown=app:app /app/docs ./docs
USER app
EXPOSE 3000
VOLUME ["/app/media"]
CMD ["node", "server.js"]
