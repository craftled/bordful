import { createHmac } from "node:crypto";
import { sql } from "@payloadcms/db-postgres";
import type { TaxonomyKind } from "@/lib/board/paths";
import { slugifyTaxonomyValue } from "@/lib/board/paths";
import type { BoardQuery } from "@/lib/board/query";
import { boardQueryHasFilters } from "@/lib/board/query";
import { SENIORITY_LEVEL } from "@/lib/board/taxonomy";
import type { BoardView } from "@/lib/board/view";
import type { Statement } from "./board-db";
import { hydrate, rows, visible } from "./board-db";
import { boardSummary } from "./board-summary";
import { cachedRead } from "./cache";
import { READ_TAGS } from "./tags";

export interface Archive {
  kind: TaxonomyKind;
  value: string;
}
const choices = (values: string[]) =>
  sql.join(
    values.map((v) => sql`${v}`),
    sql`,`
  );
const hi = sql`coalesce(greatest(j.salary_max_usd,j.salary_min_usd),board_usd(greatest(j.salary_max,j.salary_min),j.salary_currency))`;
const lo = sql`coalesce(least(j.salary_max_usd,j.salary_min_usd),board_usd(least(j.salary_max,j.salary_min),j.salary_currency))`;
const salaryConditions = {
  "< $50K": sql`${hi}>=0 and ${lo}<50000`,
  "$50K - $100K": sql`${hi}>=50000 and ${lo}<=100000`,
  "$100K - $200K": sql`${hi}>100000 and ${lo}<=200000`,
  "> $200K": sql`${hi}>200000`,
};
function archiveWhere({ kind, value }: Archive) {
  const slug = slugifyTaxonomyValue(value);
  if (kind === "type") {
    return sql`j.employment_type::text=${slug}`;
  }
  if (kind === "location") {
    return slug === "remote"
      ? sql`j.workplace_type='remote'`
      : sql`lower(trim(j.country_code))=${slug}`;
  }
  if (kind === "language") {
    return sql`j.id in (select _parent_id from jobs_languages where trim(both '-' from regexp_replace(lower(value),'[^a-z0-9]+','-','g'))=${slug})`;
  }
  const role = Object.entries(SENIORITY_LEVEL).find(
    ([, label]) => slugifyTaxonomyValue(label) === slug
  )?.[0];
  return sql`(j.seniority::text=${role ?? ""} or j.id in (select parent_id from jobs_career_level where lower(value::text)=${slug}))`;
}

export function hasIndexableArchive(archive: Archive, minimum: number) {
  return cachedRead(
    async () => {
      const items = await rows<{ id: number }>(
        sql`select j.id from jobs j where ${visible} and j.origin<>'bordfeed_sample' and ${archiveWhere(archive)} limit ${minimum}`
      );
      return items.length === minimum;
    },
    ["indexable-archive", archive.kind, archive.value, String(minimum)],
    [READ_TAGS.jobs]
  );
}
function predicates(q: BoardQuery, archive?: Archive) {
  const terms = [visible];
  if (archive) {
    terms.push(archiveWhere(archive));
  }
  if (q.featured) {
    terms.push(sql`j.featured`);
  }
  if (q.remote) {
    terms.push(sql`j.workplace_type='remote'`);
  }
  if (q.visa) {
    terms.push(
      sql`lower(trim(j.visa_sponsorship)) not in ('','no','false','none')`
    );
  }
  if (q.types.length) {
    terms.push(sql`j.employment_type in (${choices(q.types)})`);
  }
  if (q.seniority.length) {
    terms.push(sql`j.seniority in (${choices(q.seniority)})`);
  }
  if (q.categories.length) {
    terms.push(
      sql`j.id in (select _parent_id from jobs_categories where lower(trim(value)) in (${choices(q.categories)}))`
    );
  }
  if (q.languages.length) {
    terms.push(
      sql`j.id in (select _parent_id from jobs_languages where lower(trim(value)) in (${choices(q.languages)}))`
    );
  }
  if (q.salary.length) {
    terms.push(
      sql`(${sql.join(
        q.salary.map((b) => salaryConditions[b]),
        sql` or `
      )})`
    );
  }
  return sql.join(terms, sql` and `);
}

interface Hit {
  id: number;
  published: string | null;
  salary: string | null;
  slug: string | null;
}
function signature(q: BoardQuery, archive: Archive | undefined, id: number) {
  return createHmac("sha256", process.env.PAYLOAD_SECRET ?? "")
    .update(JSON.stringify([q, archive, id]))
    .digest("base64url")
    .slice(0, 22);
}
// Keep chronological lookups covered by board_hit_idx. Computing the currency
// fallback here would fetch the full job row for every skill candidate.
function columns(q: BoardQuery) {
  return sql`j.id,j.published_at as published,j.slug,${q.sort === "salary" ? hi : sql`null::numeric`} as salary`;
}
async function pivot(q: BoardQuery, archive?: Archive, after?: string) {
  if (typeof after !== "string" || q.page < 2) {
    return;
  }
  const id = Number(after.split(".")[0]);
  if (
    !Number.isSafeInteger(id) ||
    after !== `${id}.${signature(q, archive, id)}`
  ) {
    return;
  }
  const [hit] = await rows<Hit>(
    sql`select ${columns(q)} from jobs j where j.id=${id} and ${visible}`
  );
  return hit;
}
function seek(q: BoardQuery, hit: Hit) {
  const date = hit.published;
  // slug ASC sorts NULLs last, so a NULL-slug row follows any non-NULL
  // anchor with the same published_at; a row comparison against NULL
  // would silently drop it.
  const tie = sql`(j.slug is null or (j.slug,j.id)>(${hit.slug},${hit.id}))`;
  const dateOrder =
    q.sort === "oldest"
      ? // published_at ASC sorts NULLs last: they follow every dated row.
        sql`(j.published_at>${date} or j.published_at is null)`
      : sql`j.published_at<${date}`;
  const newer = sql`(${dateOrder} or (j.published_at=${date} and ${tie}))`;
  if (q.sort === "salary") {
    if (hit.salary === null) {
      return sql`${hi} is null and ${newer}`;
    }
    return sql`(${hi}<${hit.salary} or ${hi} is null or (${hi}=${hit.salary} and ${newer}))`;
  }
  // A separate range constraint lets PostgreSQL seek directly to the date.
  const range =
    q.sort === "oldest"
      ? sql`(j.published_at>=${date} or j.published_at is null)`
      : sql`j.published_at<=${date}`;
  return sql`${range} and ${newer}`;
}
function order(q: BoardQuery, outer = false) {
  if (outer) {
    if (q.sort === "salary") {
      return sql`salary desc nulls last,published desc,slug,id`;
    }
    return q.sort === "oldest"
      ? sql`published,slug,id`
      : sql`published desc,slug,id`;
  }
  if (q.sort === "salary") {
    return sql`${hi} desc nulls last,j.published_at desc,j.slug,j.id`;
  }
  return q.sort === "oldest"
    ? sql`j.published_at,j.slug,j.id`
    : sql`j.published_at desc,j.slug,j.id`;
}
function patternFor(q: BoardQuery) {
  return `%${q.q.toLowerCase().replaceAll(/[\\%_]/gu, "\\$&")}%`;
}
// Trigrams can yield millions of candidates for a common word. Try an
// ordered prefix first. Only use it when it proves the whole requested
// page including lookahead, otherwise search the full index.
async function textHits(
  q: BoardQuery,
  where: Statement,
  prefix: Statement,
  offset: number,
  limit: number
) {
  if (offset + limit <= 256) {
    const pattern = patternFor(q);
    const recent =
      await rows<Hit>(sql`select ${columns(q)} from (select * from jobs j where ${prefix} order by ${order(q)} limit 512) j
 where ${where} and (board_text(j.title,j.company_name,j.location_display,j.remote_region,j.summary) like ${pattern}
 or exists(select 1 from jobs_skills s where s._parent_id=j.id and lower(s.value) like ${pattern}))
 order by ${order(q)} limit ${limit} offset ${offset}`);
    if (recent.length === limit) {
      return recent;
    }
  }
  return rows<Hit>(searchPage(q, where, offset, limit, await skillClause(q)));
}
// The public browse counts double as the skill vocabulary. A sample board
// also searches demo listings, which are intentionally absent from browse.
async function skillClause(q: BoardQuery) {
  const pattern = patternFor(q);
  const fallback = sql`j.id in (select _parent_id from jobs_skills where lower(value) like ${pattern})`;
  const matches = await rows<{ label: string | null; n: string }>(sql`
  select null::text as label,0 as n where exists(select 1 from jobs j where j.origin='bordfeed_sample' and ${visible})
  union all (select label,sum(amount) from browse_counts where kind='skill' and expires>now() and lower(label) like ${pattern} group by label limit 65)`);
  if (
    matches.length > 64 ||
    matches.some(({ label }) => !label || Buffer.byteLength(label) > 1024)
  ) {
    return { term: fallback, sparse: false };
  }
  const labels = matches.flatMap(({ label }) => label ?? []);
  const term = labels.length
    ? sql`j.id in (select _parent_id from jobs_skills where octet_length(value)<=1024 and value collate "C" in (${choices(labels)}))`
    : sql`false`;
  // A bound on live candidates, not a result cap. Avoid scanning the date
  // index looking for a full page of a rare (or heavily filtered) skill.
  return {
    term,
    sparse: matches.reduce((n, m) => n + Number(m.n), 0) <= 10_000,
  };
}
function searchPage(
  q: BoardQuery,
  where: Statement,
  offset: number,
  limit: number,
  skills: { term: Statement; sparse: boolean }
) {
  const pattern = patternFor(q);
  // Separate branches let a rare term use both trigram indexes and a common
  // one stop after a page in chronological order. UNION removes duplicates.
  const branch = (
    term: Statement
  ) => sql`(select ${columns(q)} from jobs j where ${where} and ${term}
   order by ${order(q)} limit ${limit + offset})`;
  const text = sql`board_text(j.title,j.company_name,j.location_display,j.remote_region,j.summary) like ${pattern}`;

  // Once the ordered probe fails, PostgreSQL can still choose a date scan
  // for a skill whose text branch has no matches. OFFSET 0 isolates that
  // branch from the outer LIMIT so it can use the trigram index. Keep the
  // ordered plan available for deep pages and short terms.
  const byMatches = (condition: Statement) =>
    sql`(select * from (select ${columns(q)} from jobs j where ${where} and ${condition} offset 0) hits
        order by ${order(q, true)} limit ${limit + offset})`;
  const textPage =
    offset + limit <= 256 && q.q.length >= 3 ? byMatches(text) : branch(text);
  const skillPage = skills.sparse
    ? byMatches(skills.term)
    : branch(skills.term);
  return sql`select * from (${textPage} union ${skillPage}) hits order by ${order(q, true)} limit ${limit} offset ${offset}`;
}
// A direct link near the end should read from the nearer end of the
// ordered index. Reverse every tie breaker, then restore display order.
// Only the unfiltered board has an exact, constant-cost row count.
function reverseOrder(q: BoardQuery) {
  if (q.sort === "salary") {
    return sql`${hi} asc nulls first,j.published_at asc,j.slug desc,j.id desc`;
  }
  return q.sort === "oldest"
    ? sql`j.published_at desc,j.slug desc,j.id desc`
    : sql`j.published_at asc,j.slug desc,j.id desc`;
}
async function orderedPage(
  q: BoardQuery,
  where: Statement,
  offset: number,
  limit: number,
  total?: number
) {
  if (total !== undefined && offset > total / 2) {
    const take = Math.min(limit, total - offset);
    const skip = total - offset - take;
    const results = await rows<Hit>(
      sql`select ${columns(q)} from jobs j where ${where} order by ${reverseOrder(q)} limit ${take} offset ${skip}`
    );
    return results.reverse();
  }
  return rows<Hit>(
    sql`select ${columns(q)} from jobs j where ${where} order by ${order(q)} limit ${limit} offset ${offset}`
  );
}
type Summary = Awaited<ReturnType<typeof boardSummary>>;
function exactCount(
  { total, taxonomy }: Summary,
  hasFilters: boolean,
  archive?: Archive
) {
  if (hasFilters) {
    return;
  }
  const groups = {
    type: taxonomy.types,
    language: taxonomy.languages,
    level: taxonomy.levels,
    location: taxonomy.locations,
  };
  return archive
    ? groups[archive.kind].find(
        (f) => f.slug === slugifyTaxonomyValue(archive.value)
      )?.count
    : total;
}
async function page(
  summary: Summary,
  q: BoardQuery,
  archive?: Archive,
  after?: string
): Promise<BoardView> {
  const { facets, total } = summary;
  const start = (q.page - 1) * q.perPage;
  const hasFilters = boardQueryHasFilters(q);
  const blank = {
    docs: [],
    facets,
    hasFilters,
    matchCount: 0,
    outOfRange: true,
    page: q.page,
    total: 0,
    totalPages: 1,
  };
  if (!Number.isSafeInteger(start) || (start >= total && q.page > 1)) {
    return blank;
  }
  const pos = await pivot(q, archive, after);
  const anchor = pos?.published && pos.slug ? pos : null;
  const offset = anchor ? 0 : start;
  const where = predicates(q, archive);
  const scoped = anchor ? sql`${where} and ${seek(q, anchor)}` : where;
  const limit = q.perPage + 1;
  const hits = q.q
    ? await textHits(
        q,
        scoped,
        anchor ? sql`${visible} and ${seek(q, anchor)}` : visible,
        offset,
        limit
      )
    : await orderedPage(
        q,
        scoped,
        offset,
        limit,
        hasFilters || archive ? undefined : total
      );
  if (!hits.length && q.page > 1) {
    return blank;
  }
  const more = hits.length > q.perPage;
  const batch = hits.slice(0, q.perPage);
  const last = batch.at(-1);
  const exact = exactCount(summary, hasFilters, archive);
  const count = exact ?? start + hits.length;
  return {
    docs: await hydrate(batch.map((h) => h.id)),
    facets,
    hasFilters,
    matchCount: count,
    page: q.page,
    total: count,
    outOfRange: false,
    lowerBound: more && exact === undefined,
    nextCursor:
      more && last
        ? `${last.id}.${signature({ ...q, page: q.page + 1 }, archive, last.id)}`
        : undefined,
    totalPages: Math.max(1, Math.ceil(count / q.perPage)),
  };
}
export async function searchBoard(
  q: BoardQuery,
  archive?: Archive,
  after?: string
) {
  const summary = await boardSummary();
  return cachedRead(
    () => page(summary, q, archive, after),
    ["board-page", JSON.stringify([q, archive, after])],
    [READ_TAGS.jobs, READ_TAGS.companies]
  );
}
