import type { JSX } from '@solidjs/web';
import { createEffect, Show } from 'solid-js';
import { PRESETS, runWaapi } from '../motion/presence';
import Button from '../primitives/Button';

export type DialogSize = 'sm' | 'md' | 'lg';

const SIZE_CLASS: Record<DialogSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
};

export interface DialogProps {
  open: boolean;
  title: string;
  closeLabel: string;
  onClose: () => void;
  size?: DialogSize;
  headerExtra?: JSX.Element;
  footer?: JSX.Element;
  footerClass?: string;
  bodyClass?: string;
  class?: string;
  children: JSX.Element;
}

/**
 * 通用弹窗原语：标题行 + 可选头部扩展 + 内容区 + 可选底部操作条 + 遮罩。
 * 不用 showModal()，避免 top-layer 盖住同屏 toast（dec 0037）；Esc 与焦点归还由调用方收口。
 */
export default function Dialog(props: DialogProps) {
  let dialogEl: HTMLDialogElement | undefined;
  let boxEl: HTMLDivElement | undefined;

  createEffect(
    () => props.open,
    (open) => {
      const el = dialogEl;
      if (el == null) return;
      if (open) {
        el.setAttribute('open', '');
        if (boxEl) {
          runWaapi(boxEl, PRESETS.scaleIn.enter, {
            duration: PRESETS.scaleIn.duration,
            easing: PRESETS.scaleIn.easing,
          });
        }
      } else {
        el.removeAttribute('open');
      }
    },
  );

  return (
    <dialog
      ref={(el) => {
        dialogEl = el;
      }}
      class="modal z-40"
      aria-label={props.title}
      onClose={() => props.onClose()}
    >
      <div
        ref={(el) => {
          boxEl = el;
        }}
        class={`modal-box flex flex-col border border-base-300 p-0 shadow-lg ${
          SIZE_CLASS[props.size ?? 'sm']
        } ${props.class ?? ''}`}
      >
        <div class="flex shrink-0 items-center gap-2 border-base-200 border-b px-2.5 py-1.5">
          <h3 class="min-w-0 flex-1 truncate text-xs font-bold text-base-content/70">
            {props.title}
          </h3>
          {props.headerExtra}
          <Button
            variant="ghost"
            size="xs"
            square
            class="text-base-content/60 hover:text-base-content"
            aria-label={props.closeLabel}
            onClick={() => props.onClose()}
          >
            ✕
          </Button>
        </div>

        <div
          class={props.bodyClass ?? 'flex min-h-0 flex-1 flex-col gap-2 p-2.5'}
        >
          {props.children}
          <Show when={props.footer != null}>
            <div
              class={`modal-action mt-0 shrink-0 justify-between ${props.footerClass ?? ''}`}
            >
              {props.footer}
            </div>
          </Show>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop">
        <button type="submit" aria-label={props.closeLabel}>
          {props.closeLabel}
        </button>
      </form>
    </dialog>
  );
}
