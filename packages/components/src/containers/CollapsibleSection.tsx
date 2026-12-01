import type { JSX } from '@solidjs/web';
import { createEffect, onSettled, Show } from 'solid-js';
import { CHEVRON_PATH, CHEVRON_VIEW_BOX } from '../icons';
import { Presence } from '../motion/MotionPresence';
import {
  MOTION_DURATION,
  MOTION_EASE,
  PRESETS,
  runWaapi,
} from '../motion/presence';
import Button from '../primitives/Button';

export interface CollapsibleSectionProps {
  open: boolean;
  openChange: (open: boolean) => void;
  variant?: 'card' | 'plain' | 'sheet';
  class?: string;
  bodyClass?: string;
  bodyId?: string;
  header: JSX.Element;
  label?: string;
  closeLabel?: string;
  onExitComplete?: () => void;
  children: JSX.Element;
}

function CardCollapsible(props: CollapsibleSectionProps) {
  let bodyEl: HTMLDivElement | undefined;
  let activeAnim: Animation | null = null;

  onSettled(() => {
    if (bodyEl) bodyEl.hidden = !props.open;
    return () => {
      activeAnim?.cancel();
      activeAnim = null;
    };
  });

  createEffect(
    () => props.open,
    (open) => {
      const el = bodyEl;
      if (!el) return;
      activeAnim?.cancel();
      activeAnim = null;
      el.style.overflow = '';

      if (open) {
        el.hidden = false;
        const cs = getComputedStyle(el);
        const endH = el.getBoundingClientRect().height || el.scrollHeight;
        if (endH <= 0) return;

        el.style.overflow = 'hidden';
        const anim = runWaapi(
          el,
          [
            {
              height: '0px',
              paddingTop: '0px',
              paddingBottom: '0px',
              opacity: 0,
            },
            {
              height: `${endH}px`,
              paddingTop: cs.paddingTop,
              paddingBottom: cs.paddingBottom,
              opacity: 1,
            },
          ],
          { duration: MOTION_DURATION.normal, easing: MOTION_EASE.out },
        );
        if (!anim) {
          el.style.overflow = '';
          return;
        }
        activeAnim = anim;
        void anim.finished
          .then(() => {
            if (activeAnim === anim) {
              activeAnim = null;
              el.style.overflow = '';
            }
          })
          .catch(() => {});
        return;
      }

      const cs = getComputedStyle(el);
      const startH = el.getBoundingClientRect().height;
      if (startH <= 0) {
        el.hidden = true;
        return;
      }

      el.style.overflow = 'hidden';
      const anim = runWaapi(
        el,
        [
          {
            height: `${startH}px`,
            paddingTop: cs.paddingTop,
            paddingBottom: cs.paddingBottom,
            opacity: 1,
          },
          {
            height: '0px',
            paddingTop: '0px',
            paddingBottom: '0px',
            opacity: 0,
          },
        ],
        { duration: MOTION_DURATION.fast, easing: MOTION_EASE.out },
      );
      if (!anim) {
        el.style.overflow = '';
        el.hidden = true;
        return;
      }
      activeAnim = anim;
      void anim.finished
        .then(() => {
          if (activeAnim === anim) {
            activeAnim = null;
            el.style.overflow = '';
            if (!props.open) el.hidden = true;
          }
        })
        .catch(() => {});
    },
    { defer: true },
  );

  return (
    <section
      class={
        props.variant === 'plain'
          ? `flex flex-col overflow-hidden ${props.class ?? ''}`
          : `flex flex-col overflow-hidden rounded-lg border border-base-300 bg-base-100 shadow-sm ${
              props.class ?? ''
            }`
      }
    >
      <div class="shrink-0">{props.header}</div>
      <div
        ref={(el) => {
          bodyEl = el;
        }}
        id={props.bodyId}
        class={props.bodyClass ?? ''}
      >
        {props.children}
      </div>
    </section>
  );
}

function SheetCollapsible(props: CollapsibleSectionProps) {
  let backdropEl: HTMLButtonElement | undefined;
  let backdropAnim: Animation | null = null;

  onSettled(() => () => {
    backdropAnim?.cancel();
    backdropAnim = null;
  });

  createEffect(
    () => props.open,
    (open) => {
      backdropAnim?.cancel();
      backdropAnim = null;
      if (open) {
        queueMicrotask(() => {
          if (!props.open || !backdropEl || !backdropEl.isConnected) return;
          backdropAnim = runWaapi(backdropEl, PRESETS.fade.enter, {
            duration: MOTION_DURATION.normal,
            easing: MOTION_EASE.out,
          });
        });
        return;
      }
      if (!backdropEl || !backdropEl.isConnected) return;
      backdropAnim = runWaapi(backdropEl, PRESETS.fade.exit, {
        duration: MOTION_DURATION.normal,
        easing: MOTION_EASE.out,
        fill: 'forwards',
      });
    },
  );

  return (
    <Presence
      when={props.open}
      preset="slideUp"
      onExitComplete={props.onExitComplete}
    >
      {(sheetRef) => (
        <div
          class={['fixed inset-0 z-30', { 'pointer-events-none': !props.open }]}
        >
          <button
            ref={(el) => {
              backdropEl = el;
            }}
            type="button"
            aria-label={props.closeLabel ?? 'Close'}
            class="absolute inset-0 h-full w-full cursor-default bg-black/35"
            onClick={() => props.openChange(false)}
          />
          <section
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label={props.label}
            class="absolute inset-x-0 bottom-0 flex h-[85%] flex-col rounded-t-xl border-base-300 border-t bg-base-100 shadow-lg"
          >
            <div class="shrink-0">{props.header}</div>
            <div
              class={`relative flex min-h-0 flex-1 flex-col ${
                props.bodyClass ?? ''
              }`}
            >
              {props.children}
            </div>
          </section>
        </div>
      )}
    </Presence>
  );
}

/** 统一折叠面板（card 内联卡片 WAAPI 展开收起 / sheet 底部浮层 WAAPI 位移） */
export default function CollapsibleSection(props: CollapsibleSectionProps) {
  const isSheet = (): boolean => props.variant === 'sheet';

  return (
    <Show when={isSheet()} fallback={<CardCollapsible {...props} />}>
      <SheetCollapsible {...props} />
    </Show>
  );
}

export interface CollapsibleTriggerProps {
  open: boolean;
  onClick: () => void;
  controls?: string;
  label?: string;
  expandLabel?: string;
  collapseLabel?: string;
  class?: string;
}

export function CollapsibleTrigger(props: CollapsibleTriggerProps) {
  const label = (): string =>
    props.label ??
    (props.open
      ? (props.collapseLabel ?? 'Collapse')
      : (props.expandLabel ?? 'Expand'));

  return (
    <Button
      variant="ghost"
      size="xs"
      square
      class={`shrink-0 text-base-content/60 hover:text-base-content ${
        props.class ?? ''
      }`}
      aria-label={label()}
      aria-expanded={props.open ? 'true' : 'false'}
      aria-controls={props.controls}
      title={label()}
      onClick={() => props.onClick()}
    >
      <svg
        class={`size-3.5 shrink-0 transition-transform duration-200 ${
          props.open ? 'rotate-180' : ''
        }`}
        viewBox={CHEVRON_VIEW_BOX}
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d={CHEVRON_PATH} />
      </svg>
    </Button>
  );
}
