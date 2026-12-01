import type { JSX } from '@solidjs/web';
import { createEffect, For, onSettled, Show } from 'solid-js';
import { MOTION_DURATION, MOTION_EASE, runWaapi } from '../motion/presence';
import Button from '../primitives/Button';

export type SegmentedOption<T extends string> = {
  value: T;
  label?: string;
  icon?: JSX.Element;
  tip?: string;
  id?: string;
  controls?: string;
  dataTour?: string;
  /** 屏幕上只有缩写或图标时补全名(中 / EN 这类) */
  ariaLabel?: string;
};

interface IndicatorRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * 分段档位控件（支持纯文本档位与图标+Tooltip 档位）。
 * 传入 `indicatorClass` 时启用 FLIP + WAAPI 滑动滑块；未传时对新选中项播轻量 WAAPI 反馈。
 */
export function SegmentedControl<T extends string>(props: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** 整组读给屏读器的名字 */
  label: string;
  /** 默认 group；tablist 模式下自动启用 tab 语义与方向键切换 */
  role?: 'group' | 'tablist';
  /** 整组 class(轨道/内边距) */
  class?: string;
  /** 每项的基础 class */
  itemClass?: string;
  activeItemClass?: string;
  idleItemClass?: string;
  /** 滑动指示器 class（背景/圆角/描边/阴影）；传入后启用 FLIP + WAAPI 滑块 */
  indicatorClass?: string;
  tooltipVariant?: 'daisy' | 'popover';
  tooltipPosition?: 'bottom' | 'top';
  tooltipClass?: string;
}): JSX.Element {
  let groupEl: HTMLDivElement | undefined;
  let indicatorEl: HTMLSpanElement | undefined;
  const buttons = new Map<T, HTMLButtonElement>();
  let prevRect: IndicatorRect | undefined;
  let activeAnim: Animation | null = null;

  const measure = (value: T): IndicatorRect | undefined => {
    const grp = groupEl;
    const btn = buttons.get(value);
    if (!grp || !btn) return undefined;
    const gr = grp.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    if (br.width === 0 && br.height === 0) return undefined;
    return {
      left: br.left - gr.left,
      top: br.top - gr.top,
      width: br.width,
      height: br.height,
    };
  };

  const place = (rect: IndicatorRect): void => {
    const el = indicatorEl;
    if (!el) return;
    el.style.left = `${rect.left}px`;
    el.style.top = `${rect.top}px`;
    el.style.width = `${rect.width}px`;
    el.style.height = `${rect.height}px`;
    el.style.opacity = '1';
  };

  onSettled(() => {
    if (!props.indicatorClass) return;
    const sync = (): void => {
      const r = measure(props.value);
      if (!r) return;
      place(r);
      prevRect = r;
    };
    sync();
    const ro =
      typeof ResizeObserver !== 'undefined' && groupEl
        ? new ResizeObserver(sync)
        : null;
    if (ro && groupEl) ro.observe(groupEl);
    return () => {
      ro?.disconnect();
      activeAnim?.cancel();
      activeAnim = null;
    };
  });

  createEffect(
    () => props.value,
    (nextValue) => {
      activeAnim?.cancel();
      activeAnim = null;

      if (props.indicatorClass && indicatorEl) {
        const next = measure(nextValue);
        if (!next) return;
        const prev = prevRect;
        place(next);
        prevRect = next;
        if (!prev) return;

        const dx = prev.left - next.left;
        const dy = prev.top - next.top;
        const sx = next.width > 0 ? prev.width / next.width : 1;
        const sy = next.height > 0 ? prev.height / next.height : 1;
        if (
          Math.abs(dx) < 0.5 &&
          Math.abs(dy) < 0.5 &&
          Math.abs(sx - 1) < 0.01 &&
          Math.abs(sy - 1) < 0.01
        ) {
          return;
        }
        indicatorEl.style.transformOrigin = 'top left';
        activeAnim = runWaapi(
          indicatorEl,
          [
            {
              transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
            },
            { transform: 'translate3d(0, 0, 0) scale(1, 1)' },
          ],
          { duration: MOTION_DURATION.normal, easing: MOTION_EASE.out },
        );
        return;
      }

      const btn = buttons.get(nextValue);
      if (btn) {
        activeAnim = runWaapi(
          btn,
          [{ transform: 'scale(0.95)' }, { transform: 'scale(1)' }],
          { duration: MOTION_DURATION.fast, easing: MOTION_EASE.out },
        );
      }
    },
    { defer: true },
  );

  const isTablist = (): boolean => props.role === 'tablist';

  const onTabKeyDown = (e: KeyboardEvent, index: number): void => {
    if (!isTablist()) return;
    const len = props.options.length;
    if (len === 0) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (index + 1) % len;
    else if (e.key === 'ArrowLeft') nextIdx = (index - 1 + len) % len;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = len - 1;
    if (nextIdx === -1) return;
    e.preventDefault();
    const target = props.options[nextIdx];
    if (target.value !== props.value) props.onChange(target.value);
    buttons.get(target.value)?.focus();
  };

  return (
    <div
      ref={(el) => {
        groupEl = el;
      }}
      role={props.role ?? 'group'}
      aria-label={props.label}
      class={`relative ${props.class ?? ''}`}
    >
      <Show when={props.indicatorClass}>
        {(cls) => (
          <span
            ref={(el) => {
              indicatorEl = el;
            }}
            aria-hidden="true"
            class={`pointer-events-none absolute top-0 left-0 z-0 opacity-0 ${cls()}`}
          />
        )}
      </Show>
      <For each={props.options}>
        {(item, idx) => (
          <Button
            ref={(el) => {
              buttons.set(item.value, el);
            }}
            id={item.id}
            role={isTablist() ? 'tab' : undefined}
            aria-controls={item.controls}
            aria-selected={
              isTablist()
                ? props.value === item.value
                  ? 'true'
                  : 'false'
                : undefined
            }
            tabindex={
              isTablist() ? (props.value === item.value ? 0 : -1) : undefined
            }
            data-tour={item.dataTour}
            aria-label={item.ariaLabel ?? item.label ?? item.value}
            aria-pressed={
              isTablist()
                ? undefined
                : props.value === item.value
                  ? 'true'
                  : 'false'
            }
            tip={item.tip}
            tooltipVariant={props.tooltipVariant}
            tooltipPosition={props.tooltipPosition}
            tooltipClass={props.tooltipClass}
            class={[
              'relative z-10',
              props.itemClass ?? '',
              props.value === item.value
                ? (props.activeItemClass ?? '')
                : (props.idleItemClass ?? ''),
            ].join(' ')}
            onClick={() => {
              if (props.value !== item.value) props.onChange(item.value);
            }}
            onKeyDown={(e) => onTabKeyDown(e, idx())}
          >
            {item.icon}
            {item.label}
          </Button>
        )}
      </For>
    </div>
  );
}
