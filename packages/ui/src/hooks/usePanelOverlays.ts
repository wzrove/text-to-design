import { type Accessor, createEffect, createMemo, createStore } from 'solid-js';
import { useEscapeKey } from 'text-to-design-components';
import type { CodeRole, CopyRequest } from 'text-to-design-shared';
import { useBridge } from '../bridge/useBridge';
import { APP_VERSION, isOutdated } from '../utils/version';
import { readStored, writeStored } from './usePanelPrefs';

const TOUR_DONE_KEY = 'ttd.tour-done';

export interface PanelOverlaysOptions {
  minimized: Accessor<boolean>;
  copyMode: Accessor<CopyRequest['mode']>;
  setCopyMode: (mode: CopyRequest['mode']) => void;
  codeRoles: Accessor<CodeRole[]>;
  setCodeRoles: (roles: CodeRole[]) => void;
}

/** 面板浮层状态机：日志抽屉/升级弹窗/隐私同意/首次引导的开关、Esc 收口与焦点归还 */
export function usePanelOverlays(opts: PanelOverlaysOptions) {
  const {
    log,
    latest,
    daemonVersion,
    consentGranted,
    consentAsked,
    setConsent,
  } = useBridge();
  const [state, setState] = createStore({
    logOpen: false,
    upgradeOpen: false,
    consentOpen: false,
    tourOpen: false,
    seenErrors: 0,
    logFloorHeld: false,
  });
  const logOpen = () => state.logOpen;
  const upgradeOpen = () => state.upgradeOpen;
  const consentOpen = () => state.consentOpen;
  const tourOpen = () => state.tourOpen;
  const seenErrors = () => state.seenErrors;
  const logFloorHeld = () => state.logFloorHeld;

  const setLogOpen = (open: boolean): void =>
    setState((draft) => {
      draft.logOpen = open;
    });
  const setUpgradeOpen = (open: boolean): void =>
    setState((draft) => {
      draft.upgradeOpen = open;
    });
  const setConsentOpen = (open: boolean): void =>
    setState((draft) => {
      draft.consentOpen = open;
    });
  const setTourOpen = (open: boolean): void =>
    setState((draft) => {
      draft.tourOpen = open;
    });
  const setSeenErrors = (count: number): void =>
    setState((draft) => {
      draft.seenErrors = count;
    });
  const holdLogFloor = (): void =>
    setState((draft) => {
      draft.logFloorHeld = true;
    });
  const releaseLogFloor = (): void =>
    setState((draft) => {
      draft.logFloorHeld = false;
    });

  let upgradeEl: HTMLButtonElement | undefined;
  let overflowEl: HTMLButtonElement | undefined;
  let triggerEl: HTMLButtonElement | undefined;

  const hasUpgrade = (): boolean =>
    isOutdated(APP_VERSION, latest().ui) ||
    isOutdated(daemonVersion(), latest().mcp);

  const closeUpgrade = (): void => {
    setUpgradeOpen(false);
    upgradeEl?.focus();
  };

  const versionsAligned = (): boolean =>
    latest().ui != null &&
    latest().mcp != null &&
    daemonVersion() !== '' &&
    !hasUpgrade();
  createEffect(
    () => ({ open: upgradeOpen(), aligned: versionsAligned() }),
    (v) => {
      if (v.open && v.aligned) setUpgradeOpen(false);
    },
  );

  const closeConsent = (): void => {
    setConsent(consentGranted());
    setConsentOpen(false);
    overflowEl?.focus();
  };

  let consentPrompted = false;
  createEffect(
    () => ({
      asked: consentAsked(),
      minimized: opts.minimized(),
      consentOpen: consentOpen(),
      logOpen: logOpen(),
      upgradeOpen: upgradeOpen(),
      tourOpen: tourOpen(),
    }),
    (v) => {
      if (consentPrompted) return;
      if (
        v.asked === false &&
        !v.minimized &&
        !v.consentOpen &&
        !v.logOpen &&
        !v.upgradeOpen &&
        !v.tourOpen
      ) {
        consentPrompted = true;
        setConsentOpen(true);
      }
    },
  );

  let tourAutoTriggered = readStored<boolean>(TOUR_DONE_KEY, false);
  let modeBeforeTour: CopyRequest['mode'] | null = null;
  const previewTourMode = (mode: CopyRequest['mode']): void => {
    if (modeBeforeTour == null) modeBeforeTour = opts.copyMode();
    if (opts.copyMode() === mode) return;
    opts.setCopyMode(mode);
    if (mode === 'code' && opts.codeRoles().length === 0) {
      opts.setCodeRoles(['frontend']);
    }
  };
  const finishTour = (): void => {
    tourAutoTriggered = true;
    writeStored(TOUR_DONE_KEY, true);
    setTourOpen(false);
    if (modeBeforeTour != null) {
      opts.setCopyMode(modeBeforeTour);
      modeBeforeTour = null;
    }
    overflowEl?.focus();
  };
  createEffect(
    () => ({
      minimized: opts.minimized(),
      consentAsked: consentAsked(),
      consentOpen: consentOpen(),
      logOpen: logOpen(),
      upgradeOpen: upgradeOpen(),
      tourOpen: tourOpen(),
    }),
    (v) => {
      if (tourAutoTriggered) return;
      if (
        v.consentAsked !== false &&
        !v.minimized &&
        !v.consentOpen &&
        !v.logOpen &&
        !v.upgradeOpen &&
        !v.tourOpen
      ) {
        tourAutoTriggered = true;
        setTourOpen(true);
      }
    },
  );

  const errorTotal = createMemo(() =>
    log().reduce((n, e) => (e.level === 'error' ? n + (e.count ?? 1) : n), 0),
  );
  createEffect(
    () => log().length,
    (len) => {
      if (len === 0) setSeenErrors(0);
    },
  );
  const unread = createMemo(() => Math.max(0, errorTotal() - seenErrors()));

  const openLog = (): void => {
    setSeenErrors(errorTotal());
    setLogOpen(true);
  };
  const closeLog = (): void => {
    setSeenErrors(errorTotal());
    setLogOpen(false);
    triggerEl?.focus();
  };

  useEscapeKey(consentOpen, closeConsent);
  useEscapeKey(tourOpen, finishTour);
  useEscapeKey(logOpen, closeLog);
  useEscapeKey(upgradeOpen, closeUpgrade);

  return {
    logOpen,
    logFloorHeld,
    holdLogFloor,
    releaseLogFloor,
    openLog,
    closeLog,
    unread,
    upgradeOpen,
    setUpgradeOpen,
    closeUpgrade,
    hasUpgrade,
    consentOpen,
    setConsentOpen,
    closeConsent,
    tourOpen,
    setTourOpen,
    previewTourMode,
    finishTour,
    setUpgradeEl: (el: HTMLButtonElement) => {
      upgradeEl = el;
    },
    setOverflowEl: (el: HTMLButtonElement) => {
      overflowEl = el;
    },
    setLogTriggerEl: (el: HTMLButtonElement) => {
      triggerEl = el;
    },
  };
}
