import {type MigrateDownArgs,type MigrateUpArgs,sql} from "@payloadcms/db-postgres";

// The same expressions are used by the search planner and the indexes. Keep
// extension ownership with the database (it can be shared by other schemas).
export async function up({db}:MigrateUpArgs){
 // Freeze the comparison rates into this function so the indexed expression
 // and the counts always use the same conversion. Rebuild both on rate changes.
 const rates=sql.raw(`'{"ADA":0.73,"ARS":0.0011,"AUD":0.69,"AVAX":19.22,"BCH":336,"BDT":0.0091,"BGN":0.56,"BHD":2.65,"BNB":604,"BRL":0.18,"BTC":83000,"CAD":0.75,"CHF":1.09,"CLP":0.0011,"CNY":0.14,"COP":0.00025,"CZK":0.044,"DKK":0.148,"DOGE":0.17,"DOT":4.29,"EGP":0.021,"ETH":1900,"EUR":1.1,"GBP":1.28,"HKD":0.13,"HUF":0.0029,"IDR":0.000067,"ILS":0.287,"INR":0.012,"ISK":0.0072,"JOD":1.41,"JPY":0.007,"KRW":0.00075,"KWD":3.26,"LTC":91.88,"MXN":0.051,"MYR":0.22,"NGN":0.00068,"NOK":0.102,"NZD":0.63,"OMR":2.6,"PEN":0.27,"PHP":0.018,"PKR":0.0036,"PLN":0.2459,"PYUSD":1,"QAR":0.27,"RON":0.22,"RUB":0.011,"SAR":0.27,"SEK":0.1,"SGD":0.738,"SHIB":0.00001301,"SOL":134,"THB":0.029,"TRX":0.21,"TRY":0.07,"TUSD":1,"UAH":0.025,"USD":1,"USDC":1,"USDS":1,"USDT":1,"VND":0.00004,"XLM":0.27,"XMR":213,"XRP":2.36,"ZAR":0.059}'::jsonb`);
 await db.execute(sql`
 CREATE EXTENSION IF NOT EXISTS pg_trgm;
 CREATE FUNCTION board_usd(amount numeric,currency text) RETURNS numeric
 LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
 SELECT round(amount * (${rates}->>upper(trim(currency)))::numeric)
 $$;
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
 CREATE INDEX board_salary_idx ON jobs (coalesce(greatest(salary_max_usd,salary_min_usd),board_usd(greatest(salary_max,salary_min),salary_currency)) DESC NULLS LAST,published_at DESC,slug,id) WHERE _status='published';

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
   hi>=0 AND lo<50000,
   hi>=50000 AND lo<=100000,
   hi>100000 AND lo<=200000,
   hi>200000,
   j.origin='bordfeed_sample',j.company_slug is not null)
 FROM (SELECT coalesce(greatest(j.salary_max_usd,j.salary_min_usd),board_usd(greatest(j.salary_max,j.salary_min),j.salary_currency)) AS hi,
              coalesce(least(j.salary_max_usd,j.salary_min_usd),board_usd(least(j.salary_max,j.salary_min),j.salary_currency)) AS lo) bounds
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
 DROP FUNCTION board_usd(numeric,text);
 DROP FUNCTION board_text(text,text,text,text,text);
 `);
}
