# Raid buff status icons

The PNGs in this directory are the in-game status icons (48x64, `_hr1`) for the
two-minute raid buffs in `core/combat/timelineMarkers.ts` (Ley Lines: status
737), exported on 2026-12-05 from the XIVAPI v2 asset endpoint
(`https://v2.xivapi.com/api/asset?path=<icon path>&format=png`). Icon paths
come from the `Status` sheet, for example Battle Litany is status 786, icon
`ui/icon/212000/212578_hr1.tex`.

The artwork is Final Fantasy XIV game data owned by Square Enix; it is not
covered by any open-source license. Use of these assets is a licensing
judgment call, as with `../job-icons`. If you need a distribution with no
game art, delete these files: the buff lanes then show a two-letter
abbreviation instead.

Filenames are the kebab-case English status name (for example
`battle-litany.png`).
