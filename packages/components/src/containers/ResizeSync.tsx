import { createEffect } from 'solid-js';

export interface ResizeSyncProps {
  active: boolean;
  target: () => HTMLElement | undefined;
  floor?: () => number;
  chromeHeight?: () => number;
  step?: number;
  slack?: number;
  clamp?: (height: number) => number;
  onResize: (height: number) => void;
}

/**
 * 自适应内容高度观测器（dec 0014 / dec 0015）：
 * 仅做 ResizeObserver 测量与步长吸附，经 onResize 通知宿主，不依赖通信协议。
 */
export default function ResizeSync(props: ResizeSyncProps) {
  createEffect(
    () => ({
      active: props.active,
      el: props.target(),
      floor: props.floor?.() ?? 0,
      chrome: props.chromeHeight?.() ?? 0,
      step: props.step ?? 8,
      slack: props.slack ?? 8,
    }),
    (v) => {
      const { el, floor, chrome, step, slack } = v;
      if (!v.active || !el || typeof ResizeObserver === 'undefined') return;

      const measure = (): { height: number; constrained: boolean } => {
        const rect = el.getBoundingClientRect().height;
        const scroll = el.scrollHeight;
        return scroll > rect
          ? { height: scroll, constrained: true }
          : { height: rect, constrained: false };
      };

      let sent = -1;
      const push = (): void => {
        const { height: measured, constrained } = measure();
        const raw = Math.ceil(measured) + (constrained ? slack : 0) + chrome;
        const snapped = Math.ceil(raw / step) * step;
        const minHeight = Math.ceil(Math.max(floor, 0) / step) * step;
        const combined =
          Math.max(snapped, minHeight) + (minHeight > 0 ? chrome : 0);
        const height = props.clamp ? props.clamp(combined) : combined;
        if (Math.abs(height - sent) < step) return;
        sent = height;
        props.onResize(height);
      };

      const observer = new ResizeObserver(push);
      observer.observe(el);
      push();
      return () => observer.disconnect();
    },
  );

  return null;
}
