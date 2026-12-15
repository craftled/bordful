-- Only run from the benchmark launcher against a new, disposable cluster.
\set ON_ERROR_STOP on
select current_database() = 'bordful_bench' and not exists(select from jobs) as empty_benchmark \gset
\if :empty_benchmark
\else
  \echo Refusing to seed a nonempty or non-benchmark database.
  \quit
\endif
set session_replication_role=replica;
-- Build secondary indexes in bulk and keep them identical to production.
create temporary table ddl as
select indexname,indexdef from pg_indexes where tablename in ('jobs','jobs_skills')
and indexname not like '%pkey';
select 'drop index '||quote_ident(indexname) from ddl \gexec
begin;
truncate jobs cascade;
insert into jobs (title,slug,company_name,company_slug,origin,_status,published_at,
 workplace_type,location_display,salary_min,salary_max,salary_min_usd,salary_max_usd,salary_currency,summary)
select (array['Platform Engineer','Product Designer','Sales Lead','Data Engineer'])[1+i%4]||' '||i,
 'job-'||i,'Team '||i%20000,'team-'||i%20000,'manual','published',
 now()-(:n-i)*interval '1 second',
 (case when i%5<2 then 'remote' else 'onsite' end)::enum_jobs_workplace_type,
 (array['New York','London','Berlin'])[1+i%3],
 75000+i%45000,145000+i%45000,75000+i%45000,145000+i%45000,'USD','Build software'
from generate_series(1,:n) i;
commit;
begin;
truncate jobs_skills;
insert into jobs_skills (_order,_parent_id,value)
select n,i,case n when 1 then (array['Python','Figma','Salesforce','Python'])[1+i%4]
when 2 then (array['TypeScript','Sketch','CRM','PostgreSQL'])[1+i%4]
when 3 then (array['JavaScript','Canva','Marketing','SQL'])[1+i%4]
when 4 then (array['React','Design','Lead Generation','Spark'])[1+i%4]
when 5 then (array['AWS','UI','Excel','Pandas'])[1+i%4]
else case when i=1 then 'ZirconSkill' when i%101=0 then 'Elixir' else 'Specialty'||(i%5000) end end
from generate_series(1,:n) i cross join lateral generate_series(1,6+(i%1)) n;
commit;
select indexdef from ddl order by indexname \gexec
-- All board_key inputs repeat every 45,000 rows (salary and workplace).
-- Weight one complete period, including the final partial repetition.
insert into board_counts
select board_key(j),'infinity',sum(1+(:n-id)/45000)
from jobs j where id<=45000 group by 1;
insert into browse_counts
select 'salary',browse_band(salary_min_usd,salary_max_usd,salary_min,salary_max,salary_currency),
 'infinity',sum(1+(:n-id)/45000) from jobs where id<=45000 group by 2;
insert into browse_counts select 'skill',value,'infinity',count(*) from jobs_skills group by value;
reset session_replication_role;
vacuum analyze jobs;
vacuum analyze jobs_skills;
analyze board_counts;
analyze browse_counts;
