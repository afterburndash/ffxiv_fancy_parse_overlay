import { version } from '../../package.json';

/** Single source for the displayed version: package.json. */
export const APP_VERSION = version;

/** App-wide memory and persistence limits. */
export const LOG_BUFFER_LIMIT = 300;
export const WARNING_LIMIT = 50;
// Player-involved diagnostic events per pull (~200 B each, ~4 MB worst case).
// Only the current and previous pull are kept, in memory.
export const PULL_EVENT_LIMIT = 20_000;
// One point per second; covers a 25-minute pull so long fights are not truncated.
export const DPS_HISTORY_LIMIT = 1_500;
export const PULL_HISTORY_LIMIT = 40;
export const COMPARISON_PULL_LIMIT = 10;
// The comparison chart shows at most 10 prior pulls plus the latest; saving
// more would only spend localStorage quota (about 5 MB per origin).
export const PERSISTED_PULL_LIMIT = COMPARISON_PULL_LIMIT + 1;
export const PULL_HISTORY_STORAGE_KEY = 'ffxiv-combat-companion:pull-history';
export const SIMULATION_AUTO_RESTART_MS = 6_000;
export const SETTINGS_STORAGE_KEY = 'ffxiv-combat-companion:settings';
