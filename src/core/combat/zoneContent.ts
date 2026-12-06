import zoneContentKinds from '../data/zoneContentKinds.json';

/** Duty category of a zone, from game data (TerritoryType → ContentType). */
export type ZoneContentKind =
  | 'dungeon'
  | 'trial'
  | 'raid'
  | 'ultimate'
  | 'deep-dungeon';

const KINDS = zoneContentKinds as Record<string, ZoneContentKind | undefined>;

// shortcut: table is generated per patch by scripts/generate-zone-content.mjs; new zones read as undefined until regenerated.
export function lookupZoneContentKind(
  zoneId: number | undefined,
): ZoneContentKind | undefined {
  return zoneId === undefined ? undefined : KINDS[zoneId];
}

export const ZONE_CONTENT_LABELS: Record<ZoneContentKind, string> = {
  dungeon: 'Dungeon',
  trial: 'Trial',
  raid: 'Raid',
  ultimate: 'Ultimate',
  'deep-dungeon': 'Deep dungeon',
};
