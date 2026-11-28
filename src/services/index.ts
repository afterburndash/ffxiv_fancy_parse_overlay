import { CombatSessionController } from './CombatSessionController';

/**
 * One session controller for the app shell.
 *
 * A module singleton keeps the lifecycle independent of React StrictMode's
 * development remounts. The shell starts it once and stops it on unmount.
 */
export const sessionController = new CombatSessionController();

export { CombatSessionController } from './CombatSessionController';
export type { CombatSessionControllerOptions } from './CombatSessionController';
export { resolveSourceMode } from './sourceResolution';
export type {
  SourceResolution,
  SourceResolutionInput,
} from './sourceResolution';
