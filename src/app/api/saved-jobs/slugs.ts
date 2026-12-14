export const MAX_SAVED_JOB_SLUGS = 100;

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-_]*$/iu;

/** Deduped, validated slugs from a `?slugs=a,b` value. Null when oversized. */
export function parseSavedJobSlugs(raw: string | null): string[] | null {
  if (!raw) {
    return [];
  }
  const slugs: string[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(",")) {
    const slug = part.trim();
    if (!slug || seen.has(slug) || !SLUG_PATTERN.test(slug)) {
      continue;
    }
    seen.add(slug);
    slugs.push(slug);
  }
  return slugs.length > MAX_SAVED_JOB_SLUGS ? null : slugs;
}
