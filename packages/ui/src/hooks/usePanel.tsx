import { type ParentProps, createContext, useContext } from 'solid-js';
import { usePanelMinimize } from './usePanelMinimize';
import { usePanelOverlays } from './usePanelOverlays';
import { usePanelPrefs } from './usePanelPrefs';

interface PanelStore {
  prefs: ReturnType<typeof usePanelPrefs>;
  min: ReturnType<typeof usePanelMinimize>;
  overlays: ReturnType<typeof usePanelOverlays>;
}

const PanelContext = createContext<PanelStore>();

export function PanelProvider(props: ParentProps) {
  const prefs = usePanelPrefs();
  const min = usePanelMinimize();
  const overlays = usePanelOverlays({
    minimized: min.minimized,
    copyMode: prefs.copyMode,
    setCopyMode: prefs.setCopyMode,
    codeRoles: prefs.codeRoles,
    setCodeRoles: prefs.setCodeRoles,
  });
  const value: PanelStore = { prefs, min, overlays };

  return <PanelContext value={value}>{props.children}</PanelContext>;
}

export function usePanel(): PanelStore {
  const ctx = useContext(PanelContext);
  if (!ctx) throw new Error('usePanel must be used inside <PanelProvider>');
  return ctx;
}
