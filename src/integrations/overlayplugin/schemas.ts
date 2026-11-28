import { z } from 'zod';

/**
 * Zod schemas validate only the outer shape we rely on. ACT export variables
 * vary between versions, so the `Encounter` and `Combatant` records stay
 * open-ended. The original payload is retained for diagnostics.
 */

export const combatDataSchema = z.object({
  type: z.literal('CombatData'),
  Encounter: z.record(z.string(), z.unknown()),
  Combatant: z.record(z.string(), z.record(z.string(), z.unknown())),
  // The current OverlayPlugin source sends "true"/"false"; accept booleans for
  // compatibility with other producers and future versions.
  isActive: z.union([z.boolean(), z.string()]).optional(),
});

export const logLineSchema = z.object({
  type: z.literal('LogLine'),
  line: z.array(z.string()).optional(),
  rawLine: z.string().optional(),
  // Some event sources emit an echo-specific `detail` payload. We do not parse
  // it yet, but accepting it prevents a valid LogLine from being dropped.
  detail: z.unknown().optional(),
});

export const changeZoneSchema = z.object({
  type: z.literal('ChangeZone'),
  zoneID: z.union([z.number(), z.string()]).optional(),
  zoneName: z.string().optional(),
});

export const changePrimaryPlayerSchema = z.object({
  type: z.literal('ChangePrimaryPlayer'),
  // OverlayPlugin's C# source sends a number; cactbot's public types describe
  // it as a string. Accept both rather than guessing.
  charID: z.union([z.number(), z.string()]).optional(),
  charName: z.string().min(1),
});

export const partyMemberSchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  name: z.string().min(1),
  worldId: z.number().optional(),
  job: z.union([z.number(), z.string()]).nullable().optional(),
  level: z.number().optional(),
  inParty: z.boolean().optional(),
  partyType: z.string().optional(),
  contentId: z.union([z.number(), z.string()]).optional(),
  flags: z.number().optional(),
  objectId: z.number().optional(),
  territoryType: z.number().optional(),
});

export const partyChangedSchema = z.object({
  type: z.literal('PartyChanged'),
  party: z.array(partyMemberSchema),
  partyInfo: z.unknown().optional(),
});
