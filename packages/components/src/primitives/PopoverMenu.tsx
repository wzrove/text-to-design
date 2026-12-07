import type { JSX } from '@solidjs/web';
import { createSignal } from 'solid-js';
import { Presence } from '../motion/MotionPresence';
import Button from './Button';

export interface PopoverMenuProps {
  triggerIcon: JSX.Element;
  triggerLabel: string;
  triggerTip?: string;
  tooltipVariant?: 'daisy' | 'popover';
  triggerClass?: string;
  panelClass?: string;
  panelTour?: string;
  ref?: (el: HTMLButtonElement) => void;
  children: (close: () => void) => JSX.Element;
}

/** 轻量下拉浮层菜单：fixed 零占位遮罩 + Escape 焦点归还 + WAAPI 显隐（dec 0014） */
export default function PopoverMenu(props: PopoverMenuProps) {
  const [open, setOpen] = createSignal(false);
  let triggerEl: HTMLButtonElement | undefined;

  const close = (): void => {
    if (!open()) return;
    setOpen(false);
    triggerEl?.focus();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') close();
  };

  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div class="relative shrink-0" onKeyDown={onKeyDown}>
      <Button
        ref={(el) => {
          triggerEl = el;
          props.ref?.(el);
        }}
        variant={props.triggerClass ? 'plain' : 'ghost'}
        size={props.triggerClass ? undefined : 'xs'}
        class={
          props.triggerClass ??
          'shrink-0 px-1 text-base-content/60 hover:text-base-content'
        }
        aria-label={props.triggerLabel}
        aria-haspopup="menu"
        aria-expanded={open() ? 'true' : 'false'}
        tip={props.triggerTip}
        tooltipVariant={props.tooltipVariant ?? 'daisy'}
        onClick={() => setOpen((v) => !v)}
      >
        {props.triggerIcon}
      </Button>

      <Presence when={open()} preset="popover">
        {(panelRef) => (
          <>
            <button
              type="button"
              tabindex={-1}
              aria-hidden="true"
              class="fixed inset-0 z-40 cursor-default"
              onClick={close}
            />
            <div
              ref={panelRef}
              role="menu"
              data-tour={props.panelTour}
              aria-label={props.triggerLabel}
              class={
                props.panelClass ??
                'absolute top-full right-0 z-50 mt-1 w-48 rounded-box border border-base-300 bg-base-100 p-1.5 text-xs shadow-lg'
              }
            >
              {props.children(close)}
            </div>
          </>
        )}
      </Presence>
    </div>
  );
}
