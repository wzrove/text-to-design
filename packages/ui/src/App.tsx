import { createEffect, createSignal, Show } from 'solid-js';
import {
  MOTION_EASE,
  ResizeSync,
  runWaapi,
  ToastHost,
} from 'text-to-design-components';
import {
  clampPanelHeight,
  PANEL_HEIGHT_OVERLAY,
  PANEL_HEIGHT_SLACK,
  PANEL_RESIZE_STEP,
  type UiResizeMessage,
} from 'text-to-design-shared';
import { postToCode } from './bridge/codeChannel';
import { BridgeProvider, useBridge } from './bridge/useBridge';
import CapabilityCard from './components/CapabilityCard';
import ConnectionHint from './components/ConnectionHint';
import ConsentDialog from './components/ConsentDialog';
import ContactFooter from './components/ContactFooter';
import LogDrawer from './components/LogDrawer';
import MinimizedPet from './components/MinimizedPet';
import OnboardingTour from './components/OnboardingTour';
import PanelHeader from './components/PanelHeader';
import SelectionCard from './components/SelectionCard';
import UpgradeModal from './components/UpgradeModal';
import { usePanelMinimize } from './hooks/usePanelMinimize';
import { usePanelOverlays } from './hooks/usePanelOverlays';
import { usePanelPrefs } from './hooks/usePanelPrefs';
import { locale, t } from './i18n/useLocale';
import { dismissToast, showToast, toasts } from './utils/toast';

function Shell() {
  const { status, canResize, chromeHeight, envTransitioning } = useBridge();
  const prefs = usePanelPrefs();
  const min = usePanelMinimize();
  const overlays = usePanelOverlays({
    minimized: min.minimized,
    copyMode: prefs.copyMode,
    setCopyMode: prefs.setCopyMode,
    codeRoles: prefs.codeRoles,
    setCodeRoles: prefs.setCodeRoles,
  });

  const [logFloorHeld, setLogFloorHeld] = createSignal(false);
  createEffect(
    () => overlays.logOpen(),
    (open) => {
      if (open) setLogFloorHeld(true);
    },
  );

  let greeted = false;
  createEffect(
    () => status(),
    (next) => {
      if (next !== 'connected') {
        greeted = false;
        return;
      }
      if (greeted) return;
      greeted = true;
      showToast(t('toast.connected'), 'info');
    },
  );

  createEffect(
    () => locale(),
    (lang) => {
      document.documentElement.lang = lang;
    },
  );

  let rootEl: HTMLDivElement | undefined;
  let viewEl: HTMLDivElement | undefined;

  createEffect(
    () => min.panelPhase(),
    (phase, prev) => {
      if (!viewEl || prev === undefined) return;
      runWaapi(
        viewEl,
        phase === 'idle'
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [{ opacity: 1 }, { opacity: 0 }],
        { duration: 60, easing: MOTION_EASE.out, fill: 'forwards' },
      );
    },
    { defer: true },
  );

  return (
    <div
      ref={(el) => {
        viewEl = el;
      }}
      inert={min.panelPhase() !== 'idle'}
    >
      <Show
        when={!min.minimized()}
        fallback={
          <MinimizedPet
            mode={prefs.copyMode()}
            roles={prefs.codeRoles()}
            onRestore={min.restore}
          />
        }
      >
        <div
          ref={(el) => {
            rootEl = el;
          }}
          class={`flex flex-col gap-3 overflow-x-hidden overflow-y-auto bg-base-200 p-2 ${
            canResize() ? '' : 'h-screen'
          }`}
        >
          <PanelHeader
            copyMode={prefs.copyMode()}
            hasUpgrade={overlays.hasUpgrade()}
            unread={overlays.unread()}
            logOpen={overlays.logOpen()}
            cameraLocked={prefs.cameraLocked()}
            onModeChange={prefs.changeCopyMode}
            onOpenUpgrade={() => overlays.setUpgradeOpen(true)}
            onOpenLog={overlays.openLog}
            onOpenConsent={() => overlays.setConsentOpen(true)}
            onStartTour={() => overlays.setTourOpen(true)}
            onToggleCameraLock={prefs.toggleCameraLock}
            onMinimize={min.minimize}
            upgradeRef={overlays.setUpgradeEl}
            logTriggerRef={overlays.setLogTriggerEl}
            overflowRef={overlays.setOverflowEl}
          />

          <ConnectionHint />

          <div
            data-tour="selection"
            class={canResize() ? '' : 'flex min-h-0 flex-1 flex-col'}
          >
            <SelectionCard
              mode={prefs.copyMode()}
              roles={prefs.codeRoles()}
              onToggleRole={prefs.toggleCodeRole}
            />
          </div>

          <CapabilityCard />
          <ContactFooter />

          <LogDrawer
            open={overlays.logOpen()}
            onClose={overlays.closeLog}
            onClosed={() => setLogFloorHeld(false)}
          />
          <ToastHost items={toasts()} onDismiss={dismissToast} />
          <UpgradeModal
            open={overlays.upgradeOpen()}
            onClose={overlays.closeUpgrade}
          />
          <ConsentDialog
            open={overlays.consentOpen()}
            onClose={overlays.closeConsent}
            onDecided={() => overlays.setConsentOpen(false)}
          />
          <OnboardingTour
            open={overlays.tourOpen()}
            onPreviewMode={overlays.previewTourMode}
            onFinish={overlays.finishTour}
          />

          <ResizeSync
            active={
              canResize() && min.panelPhase() === 'idle' && !envTransitioning()
            }
            target={() => rootEl}
            floor={() => (logFloorHeld() ? PANEL_HEIGHT_OVERLAY : 0)}
            chromeHeight={chromeHeight}
            step={PANEL_RESIZE_STEP}
            slack={PANEL_HEIGHT_SLACK}
            clamp={clampPanelHeight}
            onResize={(height) => {
              const msg: UiResizeMessage = { type: 'ui_resize', height };
              postToCode(msg);
            }}
          />
        </div>
      </Show>
    </div>
  );
}

export default function App() {
  return (
    <BridgeProvider>
      <Shell />
    </BridgeProvider>
  );
}
