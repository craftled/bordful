import {type MigrateDownArgs,type MigrateUpArgs,sql} from "@payloadcms/db-postgres";


export async function up({db}:MigrateUpArgs){
 await db.execute(sql`
 LOCK TABLE jobs,jobs_skills,jobs_categories IN SHARE ROW EXCLUSIVE MODE;
 CREATE FUNCTION browse_band(lo numeric,hi numeric,raw_lo numeric,raw_hi numeric,currency text)
 RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
 WITH price AS (SELECT CASE WHEN lo IS NOT NULL OR hi IS NOT NULL
 THEN (coalesce(lo,hi)+coalesce(hi,lo))/2
 ELSE (public.board_usd(coalesce(raw_lo,raw_hi),currency)+public.board_usd(coalesce(raw_hi,raw_lo),currency))/2 END AS amount)
 SELECT CASE WHEN amount>0 THEN CASE WHEN amount<50000 THEN 'Under $50k'
 WHEN amount<100000 THEN '$50k to under $100k' WHEN amount<150000 THEN '$100k to under $150k'
 WHEN amount<200000 THEN '$150k to under $200k' ELSE '$200k and up' END END FROM price
 $$;
 CREATE INDEX browse_salary_idx ON jobs
 (browse_band(salary_min_usd,salary_max_usd,salary_min,salary_max,salary_currency),published_at DESC,id DESC)
 WHERE _status='published' AND origin<>'bordfeed_sample';
 CREATE INDEX browse_recent_idx ON jobs(published_at DESC,id DESC)
 WHERE _status='published' AND origin<>'bordfeed_sample';
 CREATE TABLE browse_counts (
 kind text NOT NULL,label text NOT NULL,expires timestamptz NOT NULL,amount bigint NOT NULL
 );
 CREATE UNIQUE INDEX browse_counts_key ON browse_counts(kind,md5(label),expires);
 -- The two child tables can repeat the same value within one job.
 INSERT INTO browse_counts
 SELECT 'skill',s.value,coalesce(j.valid_through,'infinity'),count(*)
 FROM (select distinct value collate "C" as value,_parent_id from jobs_skills where octet_length(value)<=1024
 union all select distinct value collate "C",_parent_id from jobs_skills where octet_length(value)>1024) s
 JOIN jobs j ON j.id=s._parent_id WHERE j._status='published' AND j.origin<>'bordfeed_sample' GROUP BY 2,3;
 INSERT INTO browse_counts
 SELECT 'hiring',s.value,coalesce(j.valid_through,'infinity'),count(*)
 FROM (select distinct value,_parent_id from jobs_categories where value is not null) s
 JOIN jobs j ON j.id=s._parent_id WHERE j._status='published' AND j.origin<>'bordfeed_sample' AND coalesce(j.company_slug,'')<>'' GROUP BY 2,3;
 INSERT INTO browse_counts
 SELECT 'salary',band,coalesce(valid_through,'infinity'),count(*) FROM (
 SELECT browse_band(salary_min_usd,salary_max_usd,salary_min,salary_max,salary_currency) band,valid_through FROM jobs
 WHERE _status='published' AND origin<>'bordfeed_sample') s WHERE band is not null GROUP BY 2,3;

 CREATE FUNCTION browse_adjust(k text,v text,expiry timestamptz,delta integer) RETURNS void LANGUAGE plpgsql AS $$
 BEGIN
 IF v IS NULL THEN RETURN; END IF;
 INSERT INTO browse_counts AS b VALUES(k,v,coalesce(expiry,'infinity'),delta)
 ON CONFLICT(kind,md5(label),expires) DO UPDATE SET amount=b.amount+excluded.amount;
 IF delta<0 THEN DELETE FROM browse_counts WHERE kind=k AND md5(label)=md5(v)
 AND expires=coalesce(expiry,'infinity') AND amount=0; END IF;
 END $$;
 CREATE FUNCTION browse_job(j jobs,delta integer) RETURNS void LANGUAGE plpgsql AS $$
 BEGIN
 IF j._status IS DISTINCT FROM 'published' OR j.origin='bordfeed_sample' THEN RETURN; END IF;
 PERFORM browse_adjust('salary',browse_band(j.salary_min_usd,j.salary_max_usd,j.salary_min,j.salary_max,j.salary_currency),j.valid_through,delta);
 PERFORM browse_adjust('skill',v,j.valid_through,delta) FROM
 (select distinct value v from jobs_skills where _parent_id=j.id order by 1) s;
 IF coalesce(j.company_slug,'')<>'' THEN
 PERFORM browse_adjust('hiring',v,j.valid_through,delta) FROM
 (select distinct value v from jobs_categories where _parent_id=j.id order by 1) c;
 END IF;
 END $$;
 CREATE FUNCTION browse_job_change() RETURNS trigger LANGUAGE plpgsql AS $$
 BEGIN
 IF TG_OP='TRUNCATE' THEN DELETE FROM browse_counts; RETURN NULL; END IF;
 IF TG_OP<>'INSERT' THEN PERFORM browse_job(OLD,-1); END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 PERFORM browse_job(NEW,1); RETURN NEW;
 END $$;
 CREATE TRIGGER browse_job_change BEFORE INSERT OR DELETE OR UPDATE OF _status,origin,company_slug,valid_through,salary_min_usd,salary_max_usd,salary_min,salary_max,salary_currency
 ON jobs FOR EACH ROW EXECUTE FUNCTION browse_job_change();
 CREATE TRIGGER browse_reset AFTER TRUNCATE ON jobs FOR EACH STATEMENT EXECUTE FUNCTION browse_job_change();
 `);
 for(const [table,kind] of [["jobs_skills","skill"],["jobs_categories","hiring"]] as const){
 const child=sql.raw(table),key=sql.raw(`'${kind}'`),fn=sql.raw(`browse_${kind}_change`);
 await db.execute(sql`
 CREATE FUNCTION ${fn}() RETURNS trigger LANGUAGE plpgsql AS $$
 BEGIN
 IF TG_OP='TRUNCATE' THEN DELETE FROM browse_counts WHERE kind=${key}; RETURN NULL; END IF;
 IF TG_OP<>'INSERT' AND NOT EXISTS(SELECT 1 FROM ${child} WHERE _parent_id=OLD._parent_id AND value=OLD.value AND id<>OLD.id) THEN
 PERFORM browse_adjust(${key},OLD.value,j.valid_through,-1) FROM jobs j WHERE j.id=OLD._parent_id AND j._status='published'
 AND j.origin<>'bordfeed_sample' AND (${key}='skill' OR coalesce(j.company_slug,'')<>'');
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 IF NOT EXISTS(SELECT 1 FROM ${child} WHERE _parent_id=NEW._parent_id AND value=NEW.value AND id<>NEW.id) THEN
 PERFORM browse_adjust(${key},NEW.value,j.valid_through,1) FROM jobs j WHERE j.id=NEW._parent_id AND j._status='published'
 AND j.origin<>'bordfeed_sample' AND (${key}='skill' OR coalesce(j.company_slug,'')<>'');
 END IF;
 RETURN NEW;
 END $$;
 CREATE TRIGGER browse_change BEFORE INSERT OR DELETE OR UPDATE ON ${child} FOR EACH ROW EXECUTE FUNCTION ${fn}();
 CREATE TRIGGER browse_reset AFTER TRUNCATE ON ${child} FOR EACH STATEMENT EXECUTE FUNCTION ${fn}();
 `);
 }
}
export async function down({db}:MigrateDownArgs){
 await db.execute(sql`
 DROP FUNCTION browse_skill_change(),browse_hiring_change(),browse_job_change() CASCADE;
 DROP FUNCTION browse_job(jobs,integer),browse_adjust(text,text,timestamptz,integer);
 DROP TABLE browse_counts;
 DROP INDEX browse_salary_idx,browse_recent_idx;
 DROP FUNCTION browse_band(numeric,numeric,numeric,numeric,text);
 `);
}
