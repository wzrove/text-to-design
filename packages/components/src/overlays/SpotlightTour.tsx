import { createEffect, createMemo, createSignal, Show } from 'solid-js';
import { createSpring } from '../motion/spring';
import Button from '../primitives/Button';

export interface SpotlightStep {
  readonly selector: string;
  readonly title: string;
  readonly body: string;
  readonly onEnter?: () => void;
}

export interface SpotlightTourLabels {
  dialog: string;
  skip: string;
  prev: string;
  next: string;
  done: string;
}

export interface SpotlightTourProps {
  open: boolean;
  steps: readonly SpotlightStep[];
  labels: SpotlightTourLabels;
  onFinish: () => void;
}

interface SpotRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const SPOT_PAD = 4;
const CARD_GAP = 10;
const VIEW_MARGIN = 8;

function measureSelector(selector: string): SpotRect | null {
  const el = document.querySelector<HTMLElement>(selector);
  if (el == null) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return {
    top: Math.max(2, r.top - SPOT_PAD),
    left: Math.max(2, r.left - SPOT_PAD),
    width: r.width + SPOT_PAD * 2,
    height: r.height + SPOT_PAD * 2,
  };
}

/** 聚光灯步进引导：按 CSS selector 高亮目标，弹簧插值平滑过渡聚光框 */
export default function SpotlightTour(props: SpotlightTourProps) {
  const [stepIndex, setStepIndex] = createSignal(0);
  const [spot, setSpot] = createSignal<SpotRect | null>(null);
  const [cardHeight, setCardHeight] = createSignal(148);
  let cardEl: HTMLDivElement | undefined;
  let primaryBtn: HTMLButtonElement | undefined;

  const step = createMemo(() => props.steps[stepIndex()] ?? props.steps[0]);
  const isFirst = createMemo(() => stepIndex() === 0);
  const isLast = createMemo(() => stepIndex() >= props.steps.length - 1);

  const springTop = createSpring(() => spot()?.top ?? 0, {
    stiffness: 300,
    damping: 30,
  });
  const springLeft = createSpring(() => spot()?.left ?? 0, {
    stiffness: 300,
    damping: 30,
  });
  const springW = createSpring(() => spot()?.width ?? 0, {
    stiffness: 300,
    damping: 30,
  });
  const springH = createSpring(() => spot()?.height ?? 0, {
    stiffness: 300,
    damping: 30,
  });

  const refresh = (): void => {
    const current = step();
    if (!current) return;
    setSpot(measureSelector(current.selector));
    if (cardEl != null) {
      const h = cardEl.getBoundingClientRect().height;
      if (h > 0) setCardHeight(h);
    }
  };

  createEffect(
    () => props.open,
    (isOpen) => {
      if (!isOpen) return;
      setStepIndex(0);
      const raf = window.requestAnimationFrame(() => {
        refresh();
        primaryBtn?.focus();
      });
      return () => window.cancelAnimationFrame(raf);
    },
  );

  createEffect(
    () => (props.open ? step() : undefined),
    (current) => {
      current?.onEnter?.();
    },
  );

  createEffect(
    () => (props.open ? (step()?.selector ?? null) : null),
    (selector) => {
      if (selector == null) {
        setSpot(null);
        return;
      }
      const raf = window.requestAnimationFrame(refresh);
      const onLayout = (): void => refresh();
      window.addEventListener('resize', onLayout);
      window.addEventListener('scroll', onLayout, true);
      const ro =
        typeof ResizeObserver === 'function'
          ? new ResizeObserver(onLayout)
          : null;
      ro?.observe(document.documentElement);
      return () => {
        window.cancelAnimationFrame(raf);
        window.removeEventListener('resize', onLayout);
        window.removeEventListener('scroll', onLayout, true);
        ro?.disconnect();
      };
    },
  );

  const cardStyle = createMemo(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardW = Math.min(280, Math.max(200, vw - VIEW_MARGIN * 2));
    const cardH = cardHeight();
    const r = spot();
    if (r == null) {
      return {
        top: `${Math.max(VIEW_MARGIN, Math.round((vh - cardH) / 2))}px`,
        left: `${Math.max(VIEW_MARGIN, Math.round((vw - cardW) / 2))}px`,
        width: `${cardW}px`,
      };
    }
    const belowTop = r.top + r.height + CARD_GAP;
    const aboveTop = r.top - cardH - CARD_GAP;
    let top: number;
    if (belowTop + cardH <= vh - VIEW_MARGIN) top = belowTop;
    else if (aboveTop >= VIEW_MARGIN) top = aboveTop;
    else top = Math.max(VIEW_MARGIN, vh - cardH - VIEW_MARGIN);

    const idealLeft = r.left + r.width / 2 - cardW / 2;
    const left = Math.min(
      Math.max(VIEW_MARGIN, idealLeft),
      Math.max(VIEW_MARGIN, vw - cardW - VIEW_MARGIN),
    );
    return {
      top: `${Math.round(top)}px`,
      left: `${Math.round(left)}px`,
      width: `${cardW}px`,
    };
  });

  const next = (): void => {
    if (isLast()) props.onFinish();
    else setStepIndex((i) => Math.min(props.steps.length - 1, i + 1));
  };

  const prev = (): void => {
    setStepIndex((i) => Math.max(0, i - 1));
  };

  return (
    <Show when={props.open && props.steps.length > 0}>
      <div class="fixed inset-0 z-50" aria-hidden="true" />
      <Show when={spot() != null}>
        <div
          aria-hidden="true"
          class="pointer-events-none fixed z-50 rounded-lg ring-2 ring-primary/80"
          style={{
            top: `${springTop().toFixed(1)}px`,
            left: `${springLeft().toFixed(1)}px`,
            width: `${springW().toFixed(1)}px`,
            height: `${springH().toFixed(1)}px`,
            'box-shadow': '0 0 0 9999px rgba(0, 0, 0, 0.45)',
          }}
        />
      </Show>
      <Show when={spot() == null}>
        <div
          aria-hidden="true"
          class="pointer-events-none fixed inset-0 z-50 bg-black/45"
        />
      </Show>

      <div
        ref={(el) => {
          cardEl = el;
        }}
        role="dialog"
        aria-modal="true"
        aria-label={props.labels.dialog}
        class="fixed z-60 rounded-box border border-base-300 bg-base-100 p-3 text-base-content shadow-xl transition-all duration-200"
        style={cardStyle()}
      >
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-xs font-semibold">{step()?.title}</h3>
          <span class="text-[11px] text-base-content/50">
            {stepIndex() + 1} / {props.steps.length}
          </span>
        </div>
        <p class="mt-1.5 text-xs leading-relaxed text-base-content/75">
          {step()?.body}
        </p>
        <div class="mt-3 flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="xs"
            class="px-1.5 text-base-content/60 hover:text-base-content"
            onClick={() => props.onFinish()}
          >
            {props.labels.skip}
          </Button>
          <div class="flex items-center gap-1.5">
            <Show when={!isFirst()}>
              <Button variant="ghost" size="xs" onClick={prev}>
                {props.labels.prev}
              </Button>
            </Show>
            <Button
              ref={(el) => {
                primaryBtn = el;
              }}
              variant="primary"
              size="xs"
              onClick={next}
            >
              {isLast() ? props.labels.done : props.labels.next}
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
}
