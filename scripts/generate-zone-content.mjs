// Regenerates src/core/data/zoneContentKinds.json from XIVAPI game data:
// TerritoryType (OverlayPlugin's zoneID) -> ContentFinderCondition -> ContentType.
// Run after each game patch: node scripts/generate-zone-content.mjs
import { writeFile } from 'node:fs/promises';

// ContentType row id -> kind the app cares about; anything else is skipped.
const KIND_BY_CONTENT_TYPE = {
  2: 'dungeon',
  30: 'dungeon', // V&C dungeon finder
  4: 'trial',
  5: 'raid',
  37: 'raid', // Chaotic alliance raid
  28: 'ultimate',
  21: 'deep-dungeon',
};

const out = {};
let after = 0;
for (;;) {
  const url = `https://v2.xivapi.com/api/sheet/TerritoryType?fields=ContentFinderCondition.ContentType&limit=500&after=${after}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  const { rows } = await res.json();
  if (rows.length === 0) break;
  for (const row of rows) {
    const contentType = row.fields.ContentFinderCondition?.fields?.ContentType?.value;
    const kind = KIND_BY_CONTENT_TYPE[contentType];
    if (kind) out[row.row_id] = kind;
  }
  after = rows.at(-1).row_id;
}

const target = new URL('../src/core/data/zoneContentKinds.json', import.meta.url);
await writeFile(target, JSON.stringify(out, null, 0) + '\n');
console.log(`wrote ${Object.keys(out).length} zones`);
