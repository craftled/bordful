import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'
import { migrateSQLRowIDs } from '@payloadcms/db-postgres/migration-utils'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await migrateSQLRowIDs({ db, plan: {
    "createStatements": [
      "CREATE TABLE \"__payload_rows_1\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"created_at\" timestamp(3) with time zone,\n\t\"expires_at\" timestamp(3) with time zone NOT NULL,\n\t\"refresh_count\" numeric,\n\t\"refreshed_at\" timestamp(3) with time zone,\n\t\"label\" varchar,\n\t\"type\" varchar,\n\t\"metadata\" jsonb,\n\t\"_uuid\" varchar NOT NULL\n);\n",
      "CREATE TABLE \"__payload_rows_3\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"value\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"__payload_rows_5\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"value\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"__payload_rows_7\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"value\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"__payload_rows_9\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"executed_at\" timestamp(3) with time zone NOT NULL,\n\t\"completed_at\" timestamp(3) with time zone NOT NULL,\n\t\"task_slug\" \"enum_payload_jobs_log_task_slug\" NOT NULL,\n\t\"task_i_d\" varchar NOT NULL,\n\t\"input\" jsonb NOT NULL,\n\t\"output\" jsonb,\n\t\"state\" \"enum_payload_jobs_log_state\" NOT NULL,\n\t\"error\" jsonb,\n\t\"parent_task_slug\" \"enum_payload_jobs_log_parent_task_slug\",\n\t\"parent_task_i_d\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "ALTER TABLE \"__payload_rows_1\" ADD CONSTRAINT \"users_sessions_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"public\".\"users\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"__payload_rows_3\" ADD CONSTRAINT \"jobs_languages_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"public\".\"jobs\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"__payload_rows_5\" ADD CONSTRAINT \"jobs_categories_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"public\".\"jobs\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"__payload_rows_7\" ADD CONSTRAINT \"jobs_skills_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"public\".\"jobs\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"__payload_rows_9\" ADD CONSTRAINT \"payload_jobs_log_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"public\".\"payload_jobs\"(\"id\") ON DELETE cascade ON UPDATE no action;"
    ],
    "dialect": "postgresql",
    "idType": "number",
    "indexStatements": [
      "CREATE INDEX \"users_sessions_order_idx\" ON \"users_sessions\" USING btree (\"_order\");",
      "CREATE INDEX \"users_sessions_parent_id_idx\" ON \"users_sessions\" USING btree (\"_parent_id\");",
      "CREATE UNIQUE INDEX \"users_sessions_parent_uuid_idx\" ON \"users_sessions\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"jobs_languages_order_idx\" ON \"jobs_languages\" USING btree (\"_order\");",
      "CREATE INDEX \"jobs_languages_parent_id_idx\" ON \"jobs_languages\" USING btree (\"_parent_id\");",
      "CREATE UNIQUE INDEX \"jobs_languages_parent_uuid_idx\" ON \"jobs_languages\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"jobs_categories_order_idx\" ON \"jobs_categories\" USING btree (\"_order\");",
      "CREATE INDEX \"jobs_categories_parent_id_idx\" ON \"jobs_categories\" USING btree (\"_parent_id\");",
      "CREATE UNIQUE INDEX \"jobs_categories_parent_uuid_idx\" ON \"jobs_categories\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"jobs_skills_order_idx\" ON \"jobs_skills\" USING btree (\"_order\");",
      "CREATE INDEX \"jobs_skills_parent_id_idx\" ON \"jobs_skills\" USING btree (\"_parent_id\");",
      "CREATE UNIQUE INDEX \"jobs_skills_parent_uuid_idx\" ON \"jobs_skills\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"payload_jobs_log_order_idx\" ON \"payload_jobs_log\" USING btree (\"_order\");",
      "CREATE INDEX \"payload_jobs_log_parent_id_idx\" ON \"payload_jobs_log\" USING btree (\"_parent_id\");",
      "CREATE UNIQUE INDEX \"payload_jobs_log_parent_uuid_idx\" ON \"payload_jobs_log\" USING btree (\"_parent_id\",\"_uuid\");"
    ],
    "tables": [
      {
        "name": "users_sessions",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "created_at",
          "expires_at",
          "refresh_count",
          "refreshed_at",
          "label",
          "type",
          "metadata",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "public.users_sessions",
        "knownIndexes": [
          "users_sessions_order_idx",
          "users_sessions_parent_id_idx"
        ],
        "mapping": "__payload_row_map_0",
        "schema": "",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_1"
      },
      {
        "name": "jobs_languages",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "value",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "public.jobs_languages",
        "knownIndexes": [
          "jobs_languages_order_idx",
          "jobs_languages_parent_id_idx"
        ],
        "mapping": "__payload_row_map_2",
        "schema": "",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_3"
      },
      {
        "name": "jobs_categories",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "value",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "public.jobs_categories",
        "knownIndexes": [
          "jobs_categories_order_idx",
          "jobs_categories_parent_id_idx"
        ],
        "mapping": "__payload_row_map_4",
        "schema": "",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_5"
      },
      {
        "name": "jobs_skills",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "value",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "public.jobs_skills",
        "knownIndexes": [
          "jobs_skills_order_idx",
          "jobs_skills_parent_id_idx"
        ],
        "mapping": "__payload_row_map_6",
        "schema": "",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_7"
      },
      {
        "name": "payload_jobs_log",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "executed_at",
          "completed_at",
          "task_slug",
          "task_i_d",
          "input",
          "output",
          "state",
          "error",
          "parent_task_slug",
          "parent_task_i_d",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "public.payload_jobs_log",
        "knownIndexes": [
          "payload_jobs_log_order_idx",
          "payload_jobs_log_parent_id_idx"
        ],
        "mapping": "__payload_row_map_8",
        "schema": "",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_9"
      }
    ]
  } })
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
    // Migration code
}
