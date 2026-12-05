const iconModules = import.meta.glob('../../assets/status-icons/*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

/** Bundled in-game status icon for a raid buff's English name, if there is one. */
export function raidBuffIconSrc(status: string): string | undefined {
  const slug = status.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return iconModules[`../../assets/status-icons/${slug}.png`];
}

/** Two-letter fallback when the icon is missing ("Battle Litany" → "BL"). */
export function raidBuffAbbreviation(status: string): string {
  const words = status.split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words.map((word) => word[0]).join('') : status.slice(0, 2)).slice(0, 2).toUpperCase();
}
