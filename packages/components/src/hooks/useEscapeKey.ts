import { type Accessor, createEffect } from 'solid-js';

/**
 * 浮层打开时把 Escape 收口到一个回调。
 *
 * 判据用 open() 而非 props.open:调用方传 accessor,关掉时 effect 重新跑即自动注销。
 */
export function useEscapeKey(
  open: Accessor<boolean>,
  onEscape: () => void,
): void {
  createEffect(
    () => open(),
    (isOpen) => {
      if (!isOpen) return;
      const onKey = (e: KeyboardEvent): void => {
        if (e.key === 'Escape') onEscape();
      };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    },
  );
}
