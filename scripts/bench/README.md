# Discovery benchmark

From the repository root, run `bun run bench` with the project's Node and Bun versions, Bash, OpenSSL and PostgreSQL 17 tools on PATH. Use a regular user that can run `initdb`. On Homebrew you can prepend `$(brew --prefix postgresql@17)/bin` to PATH.

The default smoke test uses 10,000 jobs, eight readers and ten seconds per phase. To run the scale test, allow at least 30 GiB of free temporary storage and time for bulk loading and index creation.

```sh
BENCH_JOBS=10000000 BENCH_READERS=8 BENCH_SECONDS=60 bun run bench
```

The launcher copies source files without the checkout's environment files, installs frozen dependencies, builds for production, creates a disposable local cluster and starts one server on loopback. It never uses the board's configured database. The fixture loader bypasses triggers during bulk loading and rebuilds the counters and indexes before testing. Run it only through the launcher. Shutdown removes the temporary files. The cluster trades durability for loading speed, so these write times do not predict production commit latency.

Each synthetic job has six skill assignments. The fixture includes a rare marker on the oldest job, Elixir, and 5,000 numbered specialties. A local Bordfeed fixture then publishes 50 jobs through the sync code, including different spellings on the same job. A repeat sync verifies that a single batch checks all 50 UUIDs without individual lookups or duplicate jobs. Both syncs use an injected fetch implementation and no credits. The benchmark does not include full version histories, external network requests to the feed, or browser rendering.

The four closed-loop HTTP phases cover popular board routes, rotating specialty searches, browse pages, then a mix of board and browse traffic. The benchmark checks result IDs and page sizes, including the last ten results for Customer Service. It prints JSON lines for warm-up requests, import time and per-phase results. Timed samples include reading the full response. Latency percentiles are milliseconds for successful requests. The command exits unsuccessfully on timeouts, failed checks or import errors. Compare the same settings across commits on an otherwise idle host. A warm-up or a migration is outside the timed read phases.
