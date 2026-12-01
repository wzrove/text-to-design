import {
  createToastStore,
  type ToastItem,
  type ToastLevel,
} from 'text-to-design-components';

export type { ToastItem, ToastLevel };

const store = createToastStore();

export const toasts = store.toasts;
export const showToast = store.show;
export const dismissToast = store.dismiss;
