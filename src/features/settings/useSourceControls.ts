import { useState } from 'react';
import { sessionController } from '@/services';
import {
  useSettingsStore,
  VISUAL_MODES,
  type SourcePreference,
  type VisualMode,
} from '@/store/settingsStore';

/** Options shared by the dashboard and overlay settings sheets. */
export const SOURCE_OPTIONS: readonly {
  value: SourcePreference;
  label: string;
  ariaLabel: string;
}[] = [
  { value: 'auto', label: 'Auto', ariaLabel: 'Detect the data source automatically' },
  { value: 'live', label: 'Live', ariaLabel: 'Always use ACT and OverlayPlugin' },
  {
    value: 'simulation',
    label: 'Simulation',
    ariaLabel: 'Always use the synthetic encounter',
  },
];

export const VISUAL_MODE_OPTIONS: readonly {
  value: VisualMode;
  label: string;
  ariaLabel: string;
}[] = VISUAL_MODES.map((mode) => ({
  value: mode.id,
  label: mode.name,
  ariaLabel: `${mode.name} visual presentation`,
}));

/** Source, scenario, and reconnect actions shared by both settings sheets. */
export function useSourceControls() {
  const setSourcePreference = useSettingsStore(
    (state) => state.setSourcePreference,
  );
  const [reconnecting, setReconnecting] = useState(false);

  const handleReconnect = async () => {
    setReconnecting(true);
    try {
      await sessionController.reconnect();
    } finally {
      setReconnecting(false);
    }
  };

  const handleSourceChange = (preference: SourcePreference) => {
    setSourcePreference(preference);
    void sessionController.applySourcePreference();
  };

  const handleScenarioChange = (scenarioId: string) => {
    void sessionController.selectSimulationScenario(scenarioId);
  };

  return {
    reconnecting,
    handleReconnect,
    handleSourceChange,
    handleScenarioChange,
  };
}
