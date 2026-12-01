import { type Accessor, createEffect, createSignal, onSettled } from 'solid-js';

export type TooltipAlign = 'center' | 'start' | 'end';
export type TooltipPosition = 'bottom' | 'top';

export interface TooltipBounds {
  left: number;
  right: number;
  top?: number;
  bottom?: number;
}

export interface TooltipAlignOptions {
  /** 气泡宽度；老 webview 量不到 used value 时由调用方返回兜底值 */
  width: (host: HTMLElement) => number;
  /** 气泡高度，用于上下边界自动翻转 */
  height?: (host: HTMLElement) => number;
  /** 期望的垂直方向，默认 bottom；空间不足时自动翻转 */
  position?: Accessor<TooltipPosition>;
  /** 允许气泡占用的范围，默认整个视口 */
  bounds?: (host: HTMLElement) => TooltipBounds;
  /** 布局变化也要重量：面板被 overflow 裁切时，父容器尺寸同样算输入 */
  observe?: (host: HTMLElement) => Array<Element | null>;
  /** 气泡与边界的最小余量 */
  gutter?: number;
  /** 文案变化会改气泡宽度，按钮尺寸却不变，所以要单独跟一下 */
  tip: Accessor<string>;
}

/**
 * 悬浮提示边界自适应：
 * - 横向：量「中心 ± 半气泡宽」，越界则向有余量一侧贴齐（center / start / end）；
 * - 纵向：按期望方向检查空间，不足且反侧空间更足时自动翻转（bottom ↔ top）。
 */
export function createTooltipAlign(
  host: Accessor<HTMLElement | undefined>,
  opts: TooltipAlignOptions,
): {
  align: Accessor<TooltipAlign>;
  position: Accessor<TooltipPosition>;
  measure: () => void;
} {
  const [align, setAlign] = createSignal<TooltipAlign>('center');
  const [position, setPosition] = createSignal<TooltipPosition>('bottom');
  const gutter = opts.gutter ?? 4;

  const measure = (): void => {
    const el = host();
    const preferred = opts.position?.() ?? 'bottom';
    if (el == null) {
      setPosition(preferred);
      return;
    }

    const rect = el.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const raw = opts.bounds?.(el);
    const leftBound = raw ? Math.max(0, raw.left) : 0;
    const rightBound = raw ? Math.min(vw, raw.right) : vw;
    const topBound = raw?.top != null ? Math.max(0, raw.top) : 0;
    const bottomBound = raw?.bottom != null ? Math.min(vh, raw.bottom) : vh;

    const half = opts.width(el) / 2 + gutter;
    const center = rect.left + rect.width / 2;
    if (center - half >= leftBound && center + half <= rightBound) {
      setAlign('center');
    } else {
      setAlign(center + half > rightBound ? 'end' : 'start');
    }

    const bubbleH = (opts.height?.(el) ?? 40) + gutter + 8;
    const spaceBelow = bottomBound - rect.bottom;
    const spaceAbove = rect.top - topBound;
    if (preferred === 'bottom') {
      setPosition(
        spaceBelow < bubbleH && spaceAbove > spaceBelow ? 'top' : 'bottom',
      );
    } else {
      setPosition(
        spaceAbove < bubbleH && spaceBelow > spaceAbove ? 'bottom' : 'top',
      );
    }
  };

  onSettled(() => {
    const el = host();
    if (el == null) return;
    measure();
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measure)
        : null;
    ro?.observe(el);
    for (const extra of opts.observe?.(el) ?? []) {
      if (extra != null) ro?.observe(extra);
    }
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  });

  createEffect(
    () => ({ tip: opts.tip(), pos: opts.position?.() ?? 'bottom' }),
    () => measure(),
  );

  return { align, position, measure };
}
