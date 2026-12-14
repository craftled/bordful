import {type MigrateDownArgs,type MigrateUpArgs,sql} from "@payloadcms/db-postgres";

export async function up({db}:MigrateUpArgs){
 // Values are unbounded text. Keep oversized labels out of the btree
 // and make the fallback check cheap even on a large board.
 await db.execute(sql`CREATE INDEX board_skill_values_idx ON jobs_skills (value COLLATE "C",_parent_id) WHERE octet_length(value)<=1024`);
 await db.execute(sql`CREATE INDEX board_skill_overflow_idx ON jobs_skills (_parent_id) WHERE octet_length(value)>1024`);
 await db.execute(sql`CREATE INDEX board_hit_idx ON jobs (id) INCLUDE(published_at,slug,valid_through,salary_min_usd,salary_max_usd) WHERE _status='published'`);
 await db.execute(sql`CREATE INDEX companies_sync_name_idx ON companies (lower(trim(name))) WHERE origin IN ('bordfeed','bordfeed_sample')`);
}
export async function down({db}:MigrateDownArgs){
 await db.execute(sql`DROP INDEX board_skill_values_idx,board_skill_overflow_idx,board_hit_idx,companies_sync_name_idx`);
}
