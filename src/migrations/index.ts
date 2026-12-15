import * as aliases from "./20261215_093400_browse_aliases";
import * as browse from "./20261214_203000_browse";
import * as migration_20261023_084704_initial from './20261023_084704_initial';
import * as migration_20261103_014022_sync_budget from './20261103_014022_sync_budget';
import * as migration_20261103_172311_settings_paper_defaults from './20261103_172311_settings_paper_defaults';
import * as migration_20261104_091214_job_search_fields from './20261104_091214_job_search_fields';
import * as migration_20261104_170559_import_blocklist from './20261104_170559_import_blocklist';
import * as migration_20261106_090008_remove_bounced_status from './20261106_090008_remove_bounced_status';
import * as migration_20261114_202224_payload_beta_9 from './20261114_202224_payload_beta_9';
import * as migration_20261211_162640_payload_beta_14_row_ids from './20261211_162640_payload_beta_14_row_ids';
import * as migration_20261211_162642_payload_beta_14 from './20261211_162642_payload_beta_14';
import * as migration_20261212_171719_alerts_and_free_listings from './20261212_171719_alerts_and_free_listings';
import * as migration_20261212_174417_pending_consent from './20261212_174417_pending_consent';
import * as migration_20261212_183700_remove_last_sent_at from './20261212_183700_remove_last_sent_at';

import * as migration_20261214_190000_board_discovery from './20261214_190000_board_discovery';

import * as syncCompanies from './20261214_200000_sync_companies';

export const migrations = [
  {
    up: migration_20261023_084704_initial.up,
    down: migration_20261023_084704_initial.down,
    name: '20261023_084704_initial',
  },
  {
    up: migration_20261103_014022_sync_budget.up,
    down: migration_20261103_014022_sync_budget.down,
    name: '20261103_014022_sync_budget',
  },
  {
    up: migration_20261103_172311_settings_paper_defaults.up,
    down: migration_20261103_172311_settings_paper_defaults.down,
    name: '20261103_172311_settings_paper_defaults',
  },
  {
    up: migration_20261104_091214_job_search_fields.up,
    down: migration_20261104_091214_job_search_fields.down,
    name: '20261104_091214_job_search_fields',
  },
  {
    up: migration_20261104_170559_import_blocklist.up,
    down: migration_20261104_170559_import_blocklist.down,
    name: '20261104_170559_import_blocklist',
  },
  {
    up: migration_20261106_090008_remove_bounced_status.up,
    down: migration_20261106_090008_remove_bounced_status.down,
    name: '20261106_090008_remove_bounced_status',
  },
  {
    up: migration_20261114_202224_payload_beta_9.up,
    down: migration_20261114_202224_payload_beta_9.down,
    name: '20261114_202224_payload_beta_9',
  },
  {
    up: migration_20261211_162640_payload_beta_14_row_ids.up,
    down: migration_20261211_162640_payload_beta_14_row_ids.down,
    name: '20261211_162640_payload_beta_14_row_ids',
  },
  {
    up: migration_20261211_162642_payload_beta_14.up,
    down: migration_20261211_162642_payload_beta_14.down,
    name: '20261211_162642_payload_beta_14',
  },
  {
    up: migration_20261212_171719_alerts_and_free_listings.up,
    down: migration_20261212_171719_alerts_and_free_listings.down,
    name: '20261212_171719_alerts_and_free_listings',
  },
  {
    up: migration_20261212_174417_pending_consent.up,
    down: migration_20261212_174417_pending_consent.down,
    name: '20261212_174417_pending_consent',
  },
  {
    up: migration_20261212_183700_remove_last_sent_at.up,
    down: migration_20261212_183700_remove_last_sent_at.down,
    name: '20261212_183700_remove_last_sent_at'
  },
  {up: migration_20261214_190000_board_discovery.up, down: migration_20261214_190000_board_discovery.down, name: '20261214_190000_board_discovery'},
  {up: syncCompanies.up, down: syncCompanies.down, name: '20261214_200000_sync_companies'},
  {up:browse.up,down:browse.down,name:"20261214_203000_browse"},
  {up:aliases.up,down:aliases.down,name:"20261215_093400_browse_aliases"},
];
