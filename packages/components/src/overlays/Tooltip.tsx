import type { JSX } from '@solidjs/web';
import { createSignal, Show } from 'solid-js';
import {
  createTooltipAlign,
  type TooltipAlign,
  type TooltipBounds,
  type TooltipPosition,
} from '../hooks/tooltipAlign';

const FALLBACK_WIDTH = 192;
const FALLBACK_HEIGHT = 40;
const GUTTER = 8;

const DAISY_ALIGN: Record<TooltipAlign, string> = {
  center: 'tooltip-center',
  start: 'tooltip-start',
  end: 'tooltip-end',
};

const DAISY_POS: Record<TooltipPosition, string> = {
  bottom: 'tooltip-bottom',
  top: 'tooltip-top',
};

const POPOVER_ALIGN: Record<TooltipAlign, string> = {
  center: 'left-1/2 -translate-x-1/2',
  start: 'left-0',
  end: 'right-0',
};

const POPOVER_POS: Record<TooltipPosition, string> = {
  bottom: 'top-full mt-2',
  top: 'bottom-full mb-2',
};

function clipEl(el: Element): Element | null {
  for (let n = el.parentElement; n; n = n.parentElement) {
    if (getComputedStyle(n).overflowX !== 'visible') return n;
  }
  return null;
}

function clipBox(el: Element): TooltipBounds {
  const box = clipEl(el)?.getBoundingClientRect();
  return box
    ? { left: box.left, right: box.right, top: box.top, bottom: box.bottom }
    : {
        left: 0,
        right: document.documentElement.clientWidth,
        top: 0,
        bottom: document.documentElement.clientHeight,
      };
}

function daisyBubbleWidth(el: Element): number {
  const style = getComputedStyle(el, '::before');
  const used = Number.parseFloat(style.width);
  if (Number.isFinite(used) && used > 0) return used;
  const max = Number.parseFloat(style.maxWidth);
  return Number.isFinite(max) && max > 0 ? max : FALLBACK_WIDTH;
}

function daisyBubbleHeight(el: Element): number {
  const style = getComputedStyle(el, '::before');
  const used = Number.parseFloat(style.height);
  return Number.isFinite(used) && used > 0 ? used : FALLBACK_HEIGHT;
}

export interface TooltipProps {
  tip: string;
  position?: TooltipPosition;
  /** daisy: daisyUI `data-tip` 伪元素气泡；popover: 独立 DOM 气泡（默认） */
  variant?: 'daisy' | 'popover';
  class?: string;
  bubbleClass?: string;
  children: JSX.Element;
}

function DaisyTooltip(props: TooltipProps) {
  let host: HTMLSpanElement | undefined;

  const { align, position, measure } = createTooltipAlign(() => host, {
    tip: () => props.tip,
    position: () => props.position ?? 'bottom',
    width: daisyBubbleWidth,
    height: daisyBubbleHeight,
    bounds: clipBox,
    observe: (el) => [clipEl(el)],
  });

  return (
    <span
      ref={(el) => {
        host = el;
      }}
      class={`tooltip ${DAISY_POS[position()]} ${DAISY_ALIGN[align()]} ${props.class ?? ''}`}
      data-tip={props.tip}
      onMouseEnter={measure}
      onFocusIn={measure}
    >
      {props.children}
    </span>
  );
}

function PopoverTooltip(props: TooltipProps) {
  let host: HTMLSpanElement | undefined;
  let bubble: HTMLSpanElement | undefined;
  const [dismissed, setDismissed] = createSignal(false);

  const { align, position, measure } = createTooltipAlign(() => host, {
    tip: () => props.tip,
    position: () => props.position ?? 'bottom',
    width: () => bubble?.offsetWidth || 160,
    height: () => bubble?.offsetHeight || FALLBACK_HEIGHT,
    observe: () => [bubble ?? null],
    gutter: GUTTER,
  });

  const reveal = (): void => {
    setDismissed(false);
    measure();
  };

  return (
    <span
      ref={(el) => {
        host = el;
      }}
      role="presentation"
      class={`group/tt relative inline-flex shrink-0 ${props.class ?? ''}`}
      onMouseEnter={reveal}
      onFocusIn={reveal}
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
          props.bubbleClass ??
            'pointer-events-none absolute z-50 w-max max-w-[220px] rounded-lg border border-line bg-panel/95 px-2.5 py-1.5 text-center text-[11px] leading-snug text-txt shadow-[var(--shadow-card)] backdrop-blur-md transition duration-150',
          POPOVER_POS[position()],
          POPOVER_ALIGN[align()],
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

export default function Tooltip(props: TooltipProps) {
  return (
    <Show
      when={props.variant === 'daisy'}
      fallback={<PopoverTooltip {...props} />}
    >
      <DaisyTooltip {...props} />
    </Show>
  );
}
