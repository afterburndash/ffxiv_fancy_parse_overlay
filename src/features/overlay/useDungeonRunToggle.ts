import { Crosshair, Sigma } from 'lucide-react';
import { useCombatStore } from '@/store/combatStore';
import { useSettingsStore } from '@/store/settingsStore';

/**
 * Header switch between the combined dungeon run and the single latest pull.
 * `available` is false outside dungeons or before the first completed pull.
 */
export function useDungeonRunToggle() {
  const available = useCombatStore(
    (state) => (state.dungeonRun?.pulls.length ?? 0) > 0,
  );
  const showingRun = useSettingsStore((state) => state.dungeonRunTotals);
  const toggleSetting = useSettingsStore((state) => state.toggleSetting);

  return {
    available,
    showingRun,
    label: showingRun ? 'Show latest pull only' : 'Show dungeon run total',
    Icon: showingRun ? Crosshair : Sigma,
    toggle: () => toggleSetting('dungeonRunTotals'),
  };
}
