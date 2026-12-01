import { type Accessor, createEffect, onSettled } from 'solid-js';
import { MOTION_DURATION, MOTION_EASE, runWaapi } from './presence';
import { prefersReducedMotion } from './reducedMotion';

export interface FlipOptions {
  /** 指定要追踪的子元素选择器，默认直接子元素 */
  selector?: string;
  duration?: number;
  easing?: string;
}

function getItems(container: Element, selector?: string): HTMLElement[] {
  const list = selector
    ? container.querySelectorAll<HTMLElement>(selector)
    : container.children;
  return Array.from(list).filter(
    (el): el is HTMLElement => el instanceof HTMLElement,
  );
}

export function captureRects(
  container: Element,
  selector?: string,
): Map<HTMLElement, DOMRect> {
  const map = new Map<HTMLElement, DOMRect>();
  for (const el of getItems(container, selector)) {
    map.set(el, el.getBoundingClientRect());
  }
  return map;
}

export function playFlip(
  prev: Map<HTMLElement, DOMRect>,
  container: Element,
  options: FlipOptions = {},
): Map<HTMLElement, DOMRect> {
  const next = captureRects(container, options.selector);
  if (prefersReducedMotion()) return next;

  const duration = options.duration ?? MOTION_DURATION.normal;
  const easing = options.easing ?? MOTION_EASE.out;

  for (const [el, rect] of next) {
    const old = prev.get(el);
    if (!old) continue;
    const dx = old.left - rect.left;
    const dy = old.top - rect.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    runWaapi(
      el,
      [
        { transform: `translate3d(${dx}px, ${dy}px, 0)` },
        { transform: 'translate3d(0, 0, 0)' },
      ],
      { duration, easing },
    );
  }
  return next;
}

/**
 * Solid 2.0 FLIP 指令工厂：挂在列表/网格容器的 `ref` 上。
 * 每次依赖变化后的 apply 阶段与上次快照比对，触发平滑位移动画。
 */
export function flipGroup(
  track: Accessor<unknown>,
  options: FlipOptions = {},
): (el: HTMLElement) => void {
  let container: HTMLElement | undefined;
  let snapshot = new Map<HTMLElement, DOMRect>();

  onSettled(() => {
    if (container) {
      snapshot = captureRects(container, options.selector);
    }
  });

  createEffect(
    () => track(),
    () => {
      if (!container) return;
      snapshot = playFlip(snapshot, container, options);
    },
    { defer: true },
  );

  return (el: HTMLElement) => {
    container = el;
  };
}
