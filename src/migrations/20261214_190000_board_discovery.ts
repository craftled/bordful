import {type MigrateDownArgs,type MigrateUpArgs,sql} from "@payloadcms/db-postgres";

// The same expressions are used by the search planner and the indexes. Keep
// extension ownership with the database (it can be shared by other schemas).
export async function up({db}:MigrateUpArgs){
 await db.execute(sql`
 CREATE EXTENSION IF NOT EXISTS pg_trgm;
 CREATE FUNCTION board_text(title text, company text, location text, region text, summary text)
 RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
 SELECT lower(coalesce(title,'') || chr(1) || coalesce(company,'') || chr(1) ||
   coalesce(location,'') || chr(1) || coalesce(region,'') || chr(1) || coalesce(summary,''))
 $$;
 CREATE INDEX board_text_idx ON jobs USING gin(board_text(title,company_name,location_display,remote_region,summary) gin_trgm_ops) WHERE _status='published';
 CREATE INDEX board_skill_idx ON jobs_skills USING gin(lower(value) gin_trgm_ops);
 CREATE INDEX board_language_idx ON jobs_languages(lower(trim(value)), _parent_id);
 CREATE INDEX board_category_idx ON jobs_categories(lower(trim(value)), _parent_id);
 CREATE INDEX board_level_idx ON jobs_career_level(value, parent_id);
 CREATE INDEX board_order_idx ON jobs (published_at DESC,slug ASC,id) WHERE _status='published';
 CREATE INDEX board_oldest_idx ON jobs (published_at,slug,id) WHERE _status='published';
 CREATE INDEX board_salary_idx ON jobs (greatest(salary_max_usd,salary_min_usd) DESC NULLS LAST,published_at DESC,slug,id) WHERE _status='published';

 -- Keep counts by combinations of low-cardinality attributes. Expiring jobs
 -- stop contributing at read time, even if the expiration cron is offline.
 CREATE TABLE board_counts (
   facets jsonb NOT NULL,
   expires timestamptz NOT NULL,
   amount bigint NOT NULL,
   PRIMARY KEY(facets,expires)
 );
 CREATE FUNCTION board_key(j jobs) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_build_array(j.employment_type,j.seniority,j.workplace_type,lower(trim(j.country_code)),j.featured,
   lower(trim(coalesce(j.visa_sponsorship,''))) NOT IN ('','no','false','none'),
   greatest(j.salary_min_usd,j.salary_max_usd)>=0 AND least(j.salary_min_usd,j.salary_max_usd)<50000,
   greatest(j.salary_min_usd,j.salary_max_usd)>=50000 AND least(j.salary_min_usd,j.salary_max_usd)<=100000,
   greatest(j.salary_min_usd,j.salary_max_usd)>100000 AND least(j.salary_min_usd,j.salary_max_usd)<=200000,
   greatest(j.salary_min_usd,j.salary_max_usd)>200000,
   j.origin='bordfeed_sample',j.company_slug is not null)
 $$;
 INSERT INTO board_counts SELECT board_key(j),coalesce(valid_through,'infinity'),count(*)
 FROM jobs j WHERE _status='published' GROUP BY 1,2;
 CREATE FUNCTION adjust_board_counts() RETURNS trigger LANGUAGE plpgsql AS $$
 BEGIN
  IF TG_OP='TRUNCATE' THEN DELETE FROM board_counts; RETURN NULL; END IF;
  INSERT INTO board_counts AS b
   SELECT board_key(j::jobs),coalesce(valid_through,'infinity'),count(*) * TG_ARGV[0]::int
   FROM changed j WHERE _status='published' GROUP BY 1,2 ORDER BY 1,2
   ON CONFLICT(facets,expires) DO UPDATE SET amount=b.amount+excluded.amount;
  IF TG_ARGV[0]='-1' THEN
   DELETE FROM board_counts b USING changed j WHERE b.amount=0 AND
    b.facets=board_key(j::jobs) AND b.expires=coalesce(j.valid_through,'infinity');
  END IF;
  RETURN NULL;
 END $$;
 CREATE TRIGGER board_add AFTER INSERT ON jobs REFERENCING NEW TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION adjust_board_counts('1');
 CREATE TRIGGER board_remove AFTER DELETE ON jobs REFERENCING OLD TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION adjust_board_counts('-1');
 CREATE TRIGGER board_update_old AFTER UPDATE ON jobs REFERENCING OLD TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION adjust_board_counts('-1');
 CREATE TRIGGER board_update_new AFTER UPDATE ON jobs REFERENCING NEW TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION adjust_board_counts('1');
 CREATE TRIGGER board_reset AFTER TRUNCATE ON jobs FOR EACH STATEMENT EXECUTE FUNCTION adjust_board_counts();
 `);
}
export async function down({db}:MigrateDownArgs){
 await db.execute(sql`
 DROP TRIGGER board_reset ON jobs;
 DROP TRIGGER board_update_new ON jobs;
 DROP TRIGGER board_update_old ON jobs;
 DROP TRIGGER board_remove ON jobs;
 DROP TRIGGER board_add ON jobs;
 DROP FUNCTION adjust_board_counts();
 DROP FUNCTION board_key(jobs);
 DROP TABLE board_counts;
 DROP INDEX board_order_idx,board_oldest_idx,board_salary_idx,board_text_idx,board_skill_idx,board_language_idx,board_category_idx,board_level_idx;
 DROP FUNCTION board_text(text,text,text,text,text);
 `);
}
