import { useEffect } from 'react';
import { SETTINGS_STORAGE_KEY } from '@/config/app';
import { useSettingsStore } from '@/store/settingsStore';

/**
 * Keep display settings in sync between the dashboard and a compact overlay
 * running in another same-origin browser window. Zustand's persist middleware
 * writes to localStorage, but does not automatically rehydrate on storage
 * events, so this hook closes that gap.
 *
 * OverlayPlugin CEF windows have their own storage origin, so each window also
 * works correctly without this sync.
 */
export function useSettingsSync(): void {
  useEffect(() => {
    const handleStorage = (event: StorageEvent): void => {
      if (event.key !== SETTINGS_STORAGE_KEY) return;
      void useSettingsStore.persist.rehydrate();
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);
}
