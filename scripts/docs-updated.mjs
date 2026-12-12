// Prints the last-commit date of each docs/*.md file as JSON, for the Docker
// build (BORDFUL_DOCS_UPDATED). The build context has no git history, so it
// asks the GitHub API for the public repo. Any failure prints {} and the docs
// pages simply show no date, the same as a shallow clone. Set BORDFUL_DOCS_REF
// to the branch, tag or commit the image is built from.
import { readdirSync } from "node:fs";

const REPO = process.env.BORDFUL_REPO ?? "craftled/bordful";
// No ref, no dates: only a ref that matches the files in the image is trusted.
const REF = process.env.BORDFUL_DOCS_REF ?? "";
const ISO_DATE = /^\d{4}-\d{2}-\d{2}/u;

async function lastCommitDate(file) {
  const query = new URLSearchParams({
    path: `docs/${file}`,
    per_page: "1",
    sha: REF,
  });
  const url = `https://api.github.com/repos/${REPO}/commits?${query}`;
  const response = await fetch(url, {
    headers: {
      accept: "application/vnd.github+json",
      "user-agent": "bordful-build",
    },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    return null;
  }
  const body = await response.json();
  const date = body?.[0]?.commit?.committer?.date;
  return typeof date === "string" && ISO_DATE.test(date)
    ? date.slice(0, 10)
    : null;
}

const dates = {};
try {
  if (!REF) {
    throw new Error("BORDFUL_DOCS_REF is not set");
  }
  const files = readdirSync("docs").filter((file) => file.endsWith(".md"));
  const found = await Promise.all(files.map((file) => lastCommitDate(file)));
  for (const [index, file] of files.entries()) {
    if (found[index]) {
      dates[file.slice(0, -3)] = found[index];
    }
  }
} catch {
  // Offline or rate limited: print whatever was gathered.
}
process.stdout.write(JSON.stringify(dates));
