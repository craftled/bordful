import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "alert_subscribers" ADD COLUMN "consent_source" varchar;
  ALTER TABLE "alert_subscribers" ADD COLUMN "consent_text" varchar;
  ALTER TABLE "alert_subscribers" ADD COLUMN "first_confirmed_at" timestamp(3) with time zone;
  ALTER TABLE "alert_subscribers" ADD COLUMN "subscribed_at" timestamp(3) with time zone;
  ALTER TABLE "alert_subscribers" ADD COLUMN "unsubscribed_at" timestamp(3) with time zone;
  ALTER TABLE "site_settings" ADD COLUMN "post_job_free_listing_url" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "alerts_mailing_address" varchar DEFAULT '';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_post_job_free_listing_url" varchar;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_alerts_mailing_address" varchar DEFAULT '';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "alert_subscribers" DROP COLUMN "consent_source";
  ALTER TABLE "alert_subscribers" DROP COLUMN "consent_text";
  ALTER TABLE "alert_subscribers" DROP COLUMN "first_confirmed_at";
  ALTER TABLE "alert_subscribers" DROP COLUMN "subscribed_at";
  ALTER TABLE "alert_subscribers" DROP COLUMN "unsubscribed_at";
  ALTER TABLE "site_settings" DROP COLUMN "post_job_free_listing_url";
  ALTER TABLE "site_settings" DROP COLUMN "alerts_mailing_address";
  ALTER TABLE "_site_settings_v" DROP COLUMN "version_post_job_free_listing_url";
  ALTER TABLE "_site_settings_v" DROP COLUMN "version_alerts_mailing_address";`)
}
