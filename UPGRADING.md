# Upgrading

## From 0.x (Airtable)

There is no in-place upgrade. 1.0 is a new app: Payload 4 and Postgres, not Airtable.

The [airtable branch](https://github.com/craftled/bordful/tree/airtable) preserves the unsupported 0.2.0 source. Deploy 1.0 fresh and re-enter jobs. See [Deploy](docs/deploy.md).

## Within 1.x

Back up Postgres before the first production connection. Check the [one-way Payload row-ID migration](#payload-beta14-migration) before planning a rollback.

**Full-board search.** Migration `20261214_190000_board_discovery` needs PostgreSQL's `pg_trgm` extension. If the migration role cannot install extensions, have the database administrator enable it first. Allow space for new indexes and temporary files. Rehearse on a copy of the database to estimate the maintenance window. Index creation blocks writes to the affected tables. Pause imports and writes, run `bun run payload migrate` once with the new code, then start the app replicas. Verify that search finds a known older listing. The previous app can run with these additional indexes and counters in place. The down migration removes the search objects and leaves the shared extension installed.

**Browse aliases.** Migration `20261215_093400_browse_aliases` uses PostgreSQL 17 with UTF-8 and the ICU `unicode` collation. It accounts for multiple spellings of a skill or category that normalize to the same `/browse` URL, including repeated variants on one job and existing rows. It locks the jobs, skills and categories tables against writes during backfill. Use the same write pause as above. Verify a known aliased skill or category on `/browse` after migrating. The previous application ignores the extra counters. Roll back the application before removing them.

**Rollback across the alert timestamp removal.** Back up the database before applying `20261212_183700_remove_last_sent_at`. An older build whose subscriber collection still declares `lastSentAt` can start successfully but fail when it reads subscribers. Prefer a build that omits that field. If you must return to the older mapping, stop writes and reverse the removal migration in isolation first. Its down migration restores a nullable column. Recover any required historical values from the backup. Verify a subscriber list query before resuming alerts.

After upgrading, set **Site settings → Alerts → Mailing Address**. A blank postal address pauses signups and digests. Existing confirmation and unsubscribe links remain available.

Read [Changelog](CHANGELOG.md) before you merge. Breaking notes are listed there.

Use Node.js 26.13.1 or later in the 26.x line. The Docker image includes Node.

### Moving to local storage

Before upgrading, back up PostgreSQL and uploads. If you used object storage, copy original media and generated sizes to the persistent `/app/media` directory with their existing filenames. Verify the app user can write there and check existing logo and image URLs before switching traffic. Keep the old files until you have tested a restore. The app does not download them for you.

Set `NEXT_PUBLIC_SERVER_URL` at build and runtime. Keep the same `PAYLOAD_SECRET` and database for an existing board. Replace any previous scheduler with [host timers](docs/deploy.md#crons), one scheduler per route. If an unconnected board should stay empty, keep `BORDFUL_SEED_SAMPLES=false` and leave the Bordfeed timer off. Remove `bordfeed.syncCron` from custom configurations. It never controlled scheduling and the strict schema now rejects it. Disable old deployment hooks and schedulers only when the replacement is ready.

### Upgrade command

Commit your work, then run:

```bash
bun run bordful:upgrade
```

A board created before this command existed does not have the script yet. Run the upstream copy once. The upgrade then adds it to your board:

```bash
curl -fsSL https://raw.githubusercontent.com/craftled/bordful/main/scripts/upgrade.ts -o "${TMPDIR:-/tmp}/bordful-upgrade.ts" && bun "${TMPDIR:-/tmp}/bordful-upgrade.ts"
```

In PowerShell:

```powershell
irm https://raw.githubusercontent.com/craftled/bordful/main/scripts/upgrade.ts -OutFile "$env:TEMP\bordful-upgrade.ts"; bun "$env:TEMP\bordful-upgrade.ts"
```

The command:

1. Adds the `upstream` remote if it is missing, and fetches `upstream/main`.
2. On the first upgrade of a Deploy button project, records the upstream commit the project was created from. See [below](#first-upgrade-of-a-deploy-button-project).
3. Merges `upstream/main`.
4. Runs `bun install` if dependencies changed.

It stops without changing your files or commits if you have uncommitted changes, a merge, rebase, cherry-pick, or revert in progress, a detached HEAD, or if it cannot find the matching upstream base for a Deploy button project. It does not push or deploy.

Untracked files are left alone; if upstream adds a file at the same path, the merge stops and tells you. On a first Deploy button upgrade it also stops, before merging, if upstream adds a file that exists locally but is ignored by `.gitignore`, and lists those files.

If both sides edited the same lines, it lists the conflicted files and leaves the merge open. Resolve them, then follow [the finishing steps](#finishing-the-merge). `git merge --abort` puts your files back. On a first Deploy button upgrade, the base record commit stays and changes no files.

After a clean run:

```bash
bun run check
```

Push the reviewed merge and redeploy. Check the migration logs and test admin sign-in before reopening traffic.

### Payload beta.14 migration

Payload 4.0.0-beta.14 changes how Postgres stores the rows of array fields, so the update includes a one-way data migration (`payload_beta_14_row_ids`). Before you deploy it:

- Back up your database. Include the media directory in your backup.
- The supplied Docker build has no database credentials. Migration starts on the first production database connection. Stop old writers before starting the new image. A custom build connected to production could migrate earlier. Older code can fail at sign-in after the row-ID conversion. Restore the backup to revert it.
- If you added array or block fields, or your own migrations, generate your own row-ID migration with `bun run payload migrate:create <name> --file @payloadcms/db-postgres/row-ids` before you deploy. The migration stops if the affected tables have custom indexes, triggers, grants or outside foreign keys.

### By hand

The command runs these steps. Add the upstream remote once:

```bash
git remote add upstream https://github.com/craftled/bordful.git
git fetch upstream
```

#### First upgrade of a Deploy button project

The former Deploy button created a new Git repository and pushed the source files into it. That repository has its own initial commit. It does not share history with `craftled/bordful`, so a plain `git merge upstream/main` stops with "refusing to merge unrelated histories".

Do not start with `--allow-unrelated-histories`. That merge has no common ancestor. Only files that are identical on both sides merge cleanly. Every other file, including files you never edited, shows up as a whole-file add/add conflict. Keeping your side drops upstream fixes. Taking the upstream side drops your edits.

Record the upstream commit your root tree came from, then merge normally. These steps expect one root commit (the Deploy button commit) with your later commits on top. The first command only records the shared base. It does not change your files. The second command brings in upstream changes. A file changed on only one side merges cleanly. Git conflicts only where both sides edited the same lines.

```bash
init=$(git rev-list --max-parents=0 HEAD)
base=$(for c in $(git rev-list upstream/main); do [ "$(git rev-parse "$c^{tree}")" = "$(git rev-parse "$init^{tree}")" ] && echo "$c" && break; done)
if [ -n "$base" ]; then
  git merge -s ours --allow-unrelated-histories -m "Record upstream base" "$base"
  git merge upstream/main
else
  echo "No upstream commit matches your initial tree. Every file upstream changed will show as a whole-file conflict."
  git merge upstream/main --allow-unrelated-histories
fi
```

If `base` is empty, resolve the whole-file conflicts by hand. For a file outside your customization points (admin settings, `bordful.config.ts`, `src/custom/**`), take the upstream copy. In this merge, `theirs` is upstream, and the command replaces the whole file:

```bash
git checkout --theirs -- path/to/file
git add path/to/file
```

Use that only for files you did not edit. For a file you did edit, combine the two copies yourself, then `git add` it.

#### Finishing the merge

If Git stops with conflicts, resolve them, run the install and check below, then `git commit`. If the merge already committed, run the same commands and commit again only if they change files:

```bash
bun install
bun run check
```

After this first upgrade the histories are related. Later upgrades are a plain merge:

```bash
git merge upstream/main
bun install
bun run check
```

The upgrade command follows `main`, including unreleased changes. The pre-release 1.0 commits are on `main` too, so the base search above also finds a Deploy button project created before 1.0.0.

If you have not deployed yet and you plan to pull upgrades, fork `craftled/bordful` and deploy that fork. A fork shares history, so the first merge does not need the base step above.

Redeploy with the existing database and media volume.

The admin update notice links here. It appears when GitHub has a newer release than the `version` in this board's `package.json`. Drafts are always skipped. Only boards already running a prerelease see newer prereleases. The notice follows release tags, while `bun run bordful:upgrade` always merges `main`, so the command can bring in changes that no release announces yet.

The December 19, 2026 [v1.0.0 archive](https://github.com/craftled/bordful/releases/tag/v1.0.0) points to `6012409`. The [November 3 source](https://github.com/craftled/bordful/tree/c0c306057dffa964c64fcafbd6a0bd2f5c72369f) (`c0c3060`) and December 14 archive (`c78a347`) have the same version but different checksums. Neither receives an update notice. Compare `git rev-parse --short HEAD` with the release commit. A local tag can still point to an older archive. Follow [Within 1.x](#within-1x) before updating.

## Self-hosting

Keep `PAYLOAD_SECRET` stable across upgrades. It signs admin sessions, and the Bordfeed API key is encrypted with it. A new secret forces you to reconnect Bordfeed. See [Bordfeed](docs/bordfeed.md).

## Maintaining dependency overrides

When upgrading dependencies, test each override removal in a separate lockfile and run `bun audit`. Keep the override only while its original constraint applies.

- `@esbuild-kit/core-utils` pulls in esbuild 0.18 through Drizzle Kit. Remove the scoped pin when the loader resolves a version that passes the audit.
- Monaco in Payload's admin pins an older DOMPurify. Remove the override when Monaco's version passes the audit.
- Payload's image transformer pins a different Sharp patch from Next.js and Bordful. Remove the override when the install resolves one compatible version. Check uploads and generated thumbnails.
