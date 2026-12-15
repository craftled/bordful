import {
  type MigrateDownArgs,
  type MigrateUpArgs,
  sql,
} from "@payloadcms/db-postgres";

// PostgreSQL regexes have no Unicode property escapes. Build the character
// class once, at migration time, including combining marks and non-BMP letters.
function wordRanges() {
  let ranges = "";
  let start = -1;
  for (let i = 0; i <= 0x10ffff; i++) {
    if (/[\p{L}\p{M}\p{N}]/u.test(String.fromCodePoint(i))) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      ranges += String.fromCodePoint(start);
      if (i - 1 > start) ranges += "-" + String.fromCodePoint(i - 1);
      start = -1;
    }
  }
  return ranges;
}

export async function up({ db }: MigrateUpArgs) {
  const separators = sql.raw(`'[^${wordRanges()}]+'`);
  await db.execute(sql`
    LOCK TABLE jobs, jobs_skills, jobs_categories IN SHARE ROW EXCLUSIVE MODE;
    -- Match discoverySlug, independent of the database's default locale.
    CREATE FUNCTION browse_slug(v text) RETURNS text LANGUAGE sql
    IMMUTABLE STRICT PARALLEL SAFE AS $$
      SELECT trim(both '-' from regexp_replace(
        lower(normalize(regexp_replace(replace(replace(
          btrim(v, U&'\\0009\\000A\\000B\\000C\\000D\\0020\\00A0\\1680\\2000\\2001\\2002\\2003\\2004\\2005\\2006\\2007\\2008\\2009\\200A\\2028\\2029\\202F\\205F\\3000\\FEFF'),
          '+',' plus '),'#',' sharp '),'^[.]','dot '), NFC) COLLATE "unicode")
        COLLATE "C", ${separators}, '-', 'g'))
    $$;

    CREATE INDEX browse_counts_slug ON browse_counts(kind,md5(browse_slug(label)),expires);

    -- Raw labels still drive display and substring search. Store just the
    -- excess votes: k distinct spellings on one job contribute k-1 here.
    CREATE TABLE browse_overlap (
      kind text NOT NULL, slug text NOT NULL, expires timestamptz NOT NULL,
      amount bigint NOT NULL
    );
    CREATE UNIQUE INDEX browse_overlap_key ON browse_overlap(kind,md5(slug),expires);

    CREATE FUNCTION browse_overlap_adjust(k text,s text,expiry timestamptz,delta integer)
    RETURNS void LANGUAGE plpgsql AS $$
    BEGIN
      INSERT INTO browse_overlap AS b VALUES(k,s,coalesce(expiry,'infinity'),delta)
      ON CONFLICT(kind,md5(slug),expires) DO UPDATE SET amount=b.amount+excluded.amount;
      IF delta<0 THEN
        DELETE FROM browse_overlap WHERE kind=k AND md5(slug)=md5(s)
          AND expires=coalesce(expiry,'infinity') AND amount=0;
      END IF;
    END $$;
  `);
  for (const [table, kind] of [
    ["jobs_skills", "skill"],
    ["jobs_categories", "hiring"],
  ] as const) {
    const child = sql.raw(table),
      key = sql.raw(`'${kind}'`),
      fn = sql.raw(`browse_overlap_${kind}`);
    const eligible = sql.raw(
      `j._status='published' AND j.origin<>'bordfeed_sample'${kind === "hiring" ? " AND coalesce(j.company_slug,'')<>''" : ""}`
    );
    await db.execute(sql`
      -- Only backfill labels that share a slug. Most boards have few.
      WITH labels AS MATERIALIZED (
        SELECT label,browse_slug(label) slug FROM
          (SELECT DISTINCT label FROM browse_counts WHERE kind=${key}) l
      ), aliases AS (
        SELECT * FROM labels WHERE slug IN (SELECT slug FROM labels GROUP BY slug HAVING count(*)>1)
      ), excess AS (
        SELECT c._parent_id,a.slug,count(distinct c.value)-1 AS n
        FROM aliases a JOIN ${child} c ON c.value=a.label
        GROUP BY c._parent_id,a.slug HAVING count(distinct c.value)>1
      )
      INSERT INTO browse_overlap
      SELECT ${key},e.slug,coalesce(j.valid_through,'infinity'),sum(e.n)
      FROM excess e JOIN jobs j ON j.id=e._parent_id WHERE ${eligible} GROUP BY 2,3;

      CREATE FUNCTION ${fn}() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE s text;
      BEGIN
        IF TG_OP='TRUNCATE' THEN DELETE FROM browse_overlap WHERE kind=${key}; RETURN NULL; END IF;
        IF TG_OP<>'INSERT' AND OLD.value IS NOT NULL THEN
          s:=browse_slug(OLD.value);
          IF NOT EXISTS(SELECT FROM ${child} WHERE _parent_id=OLD._parent_id AND value=OLD.value AND id<>OLD.id)
            AND EXISTS(SELECT FROM ${child} WHERE _parent_id=OLD._parent_id AND id<>OLD.id AND browse_slug(value)=s) THEN
            PERFORM browse_overlap_adjust(${key},s,j.valid_through,-1) FROM jobs j WHERE j.id=OLD._parent_id AND ${eligible};
          END IF;
        END IF;
        IF TG_OP='DELETE' THEN RETURN OLD; END IF;
        IF NEW.value IS NOT NULL THEN
          s:=browse_slug(NEW.value);
          IF NOT EXISTS(SELECT FROM ${child} WHERE _parent_id=NEW._parent_id AND value=NEW.value AND id<>NEW.id)
            AND EXISTS(SELECT FROM ${child} WHERE _parent_id=NEW._parent_id AND id<>NEW.id AND browse_slug(value)=s) THEN
            PERFORM browse_overlap_adjust(${key},s,j.valid_through,1) FROM jobs j WHERE j.id=NEW._parent_id AND ${eligible};
          END IF;
        END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER browse_overlap_change BEFORE INSERT OR DELETE OR UPDATE ON ${child}
        FOR EACH ROW EXECUTE FUNCTION ${fn}();
      CREATE TRIGGER browse_overlap_reset AFTER TRUNCATE ON ${child}
        FOR EACH STATEMENT EXECUTE FUNCTION ${fn}();
    `);
  }
  await db.execute(sql`
    CREATE FUNCTION browse_overlap_job(j jobs,delta integer) RETURNS void LANGUAGE plpgsql AS $$
    BEGIN
      IF j._status IS DISTINCT FROM 'published' OR j.origin='bordfeed_sample' THEN RETURN; END IF;
      PERFORM browse_overlap_adjust(kind,s,j.valid_through,(count(distinct v)::int-1)*delta)
      FROM (
        SELECT 'skill' kind,browse_slug(value) s,value v FROM jobs_skills WHERE _parent_id=j.id
        UNION ALL
        SELECT 'hiring',browse_slug(value),value FROM jobs_categories
          WHERE _parent_id=j.id AND coalesce(j.company_slug,'')<>''
      ) labels GROUP BY kind,s HAVING count(distinct v)>1 ORDER BY kind,s;
    END $$;
    CREATE FUNCTION browse_overlap_parent() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF TG_OP<>'INSERT' THEN PERFORM browse_overlap_job(OLD,-1); END IF;
      IF TG_OP='DELETE' THEN RETURN OLD; END IF;
      PERFORM browse_overlap_job(NEW,1);
      RETURN NEW;
    END $$;
    CREATE TRIGGER browse_overlap_change BEFORE INSERT OR DELETE OR UPDATE OF _status,origin,company_slug,valid_through
      ON jobs FOR EACH ROW EXECUTE FUNCTION browse_overlap_parent();
  `);
}
export async function down({ db }: MigrateDownArgs) {
  await db.execute(sql`
    DROP FUNCTION browse_overlap_parent(),browse_overlap_skill(),browse_overlap_hiring() CASCADE;
    DROP FUNCTION browse_overlap_job(jobs,integer),browse_overlap_adjust(text,text,timestamptz,integer);
    DROP TABLE browse_overlap;
    DROP INDEX browse_counts_slug;
    DROP FUNCTION browse_slug(text);
  `);
}
