import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "alert_subscribers" ADD COLUMN "consent_confirmed_at" timestamp(3) with time zone;
  ALTER TABLE "alert_subscribers" ADD COLUMN "pending_consent_source" varchar;
  ALTER TABLE "alert_subscribers" ADD COLUMN "pending_consent_text" varchar;
  ALTER TABLE "alert_subscribers" ADD COLUMN "pending_subscribed_at" timestamp(3) with time zone;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "alert_subscribers" DROP COLUMN "consent_confirmed_at";
  ALTER TABLE "alert_subscribers" DROP COLUMN "pending_consent_source";
  ALTER TABLE "alert_subscribers" DROP COLUMN "pending_consent_text";
  ALTER TABLE "alert_subscribers" DROP COLUMN "pending_subscribed_at";`)
}
