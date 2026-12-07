import { createEffect, createStore, onSettled } from 'solid-js';
import { prefersReducedMotion } from 'text-to-design-components';
import {
  PANEL_MINIMIZED_SIZE,
  PANEL_RESIZE_STEP,
  type UiMinimizeMessage,
} from 'text-to-design-shared';
import { postToCode } from '../bridge/codeChannel';
import { useBridge } from '../bridge/useBridge';

export type PanelPhase = 'idle' | 'fading' | 'resizing';

/** 面板最小化/恢复状态机：协调淡出过渡与宿主窗口尺寸切换 */
export function usePanelMinimize() {
  const { canResize, chromeHeight, envMinimized, envTransitioning } =
    useBridge();
  const [state, setState] = createStore<{
    minimized: boolean;
    panelPhase: PanelPhase;
  }>({
    minimized:
      document.documentElement.dataset.panelMinimized !== undefined
        ? document.documentElement.dataset.panelMinimized === 'true'
        : window.innerWidth <= PANEL_MINIMIZED_SIZE + PANEL_RESIZE_STEP,
    panelPhase: 'idle',
  });
  const minimized = () => state.minimized;
  const panelPhase = () => state.panelPhase;
  const setMinimized = (value: boolean): void =>
    setState((draft) => {
      draft.minimized = value;
    });
  const setPanelPhase = (value: PanelPhase): void =>
    setState((draft) => {
      draft.panelPhase = value;
    });

  let pendingMode: boolean | undefined;
  let sawHostTransition = false;
  let panelTimer: number | undefined;

  const clearPanelTimer = (): void => {
    if (panelTimer !== undefined) window.clearTimeout(panelTimer);
    panelTimer = undefined;
  };
  onSettled(() => clearPanelTimer);

  createEffect(
    () => ({
      fromHost: envMinimized(),
      resizing: envTransitioning(),
      phase: panelPhase(),
      canResize: canResize(),
    }),
    (v) => {
      if (v.resizing) {
        sawHostTransition = true;
        return;
      }
      if (v.fromHost === undefined || v.phase === 'fading') return;
      if (
        pendingMode !== undefined &&
        v.fromHost !== pendingMode &&
        !sawHostTransition &&
        v.canResize
      ) {
        return;
      }
      clearPanelTimer();
      pendingMode = undefined;
      setMinimized(v.fromHost);
      setPanelPhase('idle');
    },
  );

  const setMinimize = (next: boolean): void => {
    if (panelPhase() !== 'idle' || minimized() === next) return;
    const reduced = prefersReducedMotion();
    pendingMode = next;
    sawHostTransition = false;
    setPanelPhase('fading');
    const send = (): void => {
      setPanelPhase('resizing');
      panelTimer = window.setTimeout(() => {
        pendingMode = undefined;
        setMinimized(next);
        setPanelPhase('idle');
      }, 1000);
      const message: UiMinimizeMessage = {
        type: 'ui_minimize',
        minimized: next,
        animate: !reduced,
        width: window.innerWidth,
        height: window.innerHeight + chromeHeight(),
      };
      postToCode(message);
    };
    if (reduced) send();
    else panelTimer = window.setTimeout(send, 60);
  };

  return {
    minimized,
    panelPhase,
    minimize: () => setMinimize(true),
    restore: () => setMinimize(false),
  };
}
