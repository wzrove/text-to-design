import { type Accessor, createSignal } from 'solid-js';

export type ToastLevel = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  message: string;
  level: ToastLevel;
}

export interface ToastStoreOptions {
  durationMs?: number;
  maxVisible?: number;
}

export interface ToastStore {
  toasts: Accessor<ToastItem[]>;
  show: (message: string, level?: ToastLevel) => void;
  dismiss: (id: number) => void;
}

/** 轻提示状态工厂：同文案同级去重并重置计时，避免连点刷屏 */
export function createToastStore(options: ToastStoreOptions = {}): ToastStore {
  const durationMs = options.durationMs ?? 2400;
  const maxVisible = options.maxVisible ?? 3;
  const [toasts, setToasts] = createSignal<ToastItem[]>([]);
  let nextId = 1;

  const dismiss = (id: number): void => {
    setToasts((list) => list.filter((item) => item.id !== id));
  };

  const show = (message: string, level: ToastLevel = 'success'): void => {
    const id = nextId++;
    setToasts((list) => [
      ...list
        .filter((item) => item.message !== message || item.level !== level)
        .slice(1 - maxVisible),
      { id, message, level },
    ]);
    window.setTimeout(() => dismiss(id), durationMs);
  };

  return { toasts, show, dismiss };
}
