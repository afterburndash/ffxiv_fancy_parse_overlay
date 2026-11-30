import { version } from '../../package.json';

/** Single source for the displayed version: package.json. */
export const APP_VERSION = version;

/** App-wide memory and persistence limits. */
export const LOG_BUFFER_LIMIT = 300;
export const WARNING_LIMIT = 50;
// One point per second; covers a 25-minute pull so long fights are not truncated.
export const DPS_HISTORY_LIMIT = 1_500;
export const PULL_HISTORY_LIMIT = 40;
export const COMPARISON_PULL_LIMIT = 10;
export const SIMULATION_AUTO_RESTART_MS = 6_000;
export const SETTINGS_STORAGE_KEY = 'ffxiv-combat-companion:settings';
