import type { JSX } from '@solidjs/web';
import { createEffect, createSignal, onSettled } from 'solid-js';

type Align = 'center' | 'start' | 'end';

const GUTTER = 8;

const POS_CLASS = {
  bottom: 'top-full mt-2',
  top: 'bottom-full mb-2',
} as const;

const ALIGN_CLASS: Record<Align, string> = {
  center: 'left-1/2 -translate-x-1/2',
  start: 'left-0',
  end: 'right-0',
};

/**
 * 悬浮提示（承自 packages/ui/Tooltip）：默认居中对齐，靠近视口边缘时自动向内贴齐，
 * 悬停与键盘焦点均可触发，替代原生 title 避免双气泡冲突。
 */
export default function Tooltip(props: {
  tip: string;
  position?: 'bottom' | 'top';
  class?: string;
  children: JSX.Element;
}) {
  let host!: HTMLSpanElement;
  let bubble!: HTMLSpanElement;
  const [align, setAlign] = createSignal<Align>('center');
  const [dismissed, setDismissed] = createSignal(false);

  const measure = (): void => {
    setDismissed(false);
    if (!host || !bubble) return;
    const rect = host.getBoundingClientRect();
    const width = bubble.offsetWidth || 160;
    const half = width / 2 + GUTTER;
    const center = rect.left + rect.width / 2;
    const viewW = document.documentElement.clientWidth;
    if (center - half >= GUTTER && center + half <= viewW - GUTTER) {
      setAlign('center');
    } else {
      setAlign(center + half > viewW - GUTTER ? 'end' : 'start');
    }
  };

  onSettled(() => {
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    return () => ro.disconnect();
  });

  createEffect(
    () => props.tip,
    () => measure(),
  );

  return (
    <span
      ref={(el) => {
        host = el;
      }}
      role="presentation"
      class={`group/tt relative inline-flex shrink-0 ${props.class ?? ''}`}
      onMouseEnter={measure}
      onFocusIn={measure}
      onMouseLeave={() => setDismissed(false)}
      onFocusOut={() => setDismissed(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setDismissed(true);
      }}
    >
      {props.children}
      <span
        ref={(el) => {
          bubble = el;
        }}
        role="tooltip"
        class={[
          'pointer-events-none absolute z-50 w-max max-w-[220px] rounded-lg border border-line bg-panel/95 px-2.5 py-1.5 text-center text-[11px] leading-snug text-txt shadow-[var(--shadow-card)] backdrop-blur-md transition duration-150',
          POS_CLASS[props.position ?? 'bottom'],
          ALIGN_CLASS[align()],
          dismissed()
            ? 'opacity-0'
            : 'opacity-0 group-hover/tt:opacity-100 group-focus-within/tt:opacity-100',
        ]}
      >
        {props.tip}
      </span>
    </span>
  );
}
