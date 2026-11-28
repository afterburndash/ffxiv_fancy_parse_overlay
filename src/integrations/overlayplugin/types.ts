import type { z } from 'zod';
import type {
  changePrimaryPlayerSchema,
  changeZoneSchema,
  combatDataSchema,
  logLineSchema,
  partyChangedSchema,
} from './schemas';

export type RawCombatData = z.infer<typeof combatDataSchema>;
export type RawLogLine = z.infer<typeof logLineSchema>;
export type RawChangeZone = z.infer<typeof changeZoneSchema>;
export type RawChangePrimaryPlayer = z.infer<typeof changePrimaryPlayerSchema>;
export type RawPartyChanged = z.infer<typeof partyChangedSchema>;
export type RawPartyMember = RawPartyChanged['party'][number];

export interface OverlayPluginRawEventMap {
  CombatData: RawCombatData;
  LogLine: RawLogLine;
  ChangeZone: RawChangeZone;
  ChangePrimaryPlayer: RawChangePrimaryPlayer;
  PartyChanged: RawPartyChanged;
}
