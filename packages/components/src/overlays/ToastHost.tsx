import { For } from 'solid-js';
import type { ToastItem, ToastLevel } from '../hooks/toastStore';
import { flipGroup } from '../motion/flip';
import Button from '../primitives/Button';

const DEFAULT_TONE: Record<ToastLevel, string> = {
  success:
    'border-success/35 bg-[color-mix(in_srgb,var(--color-success)_12%,color-mix(in_srgb,var(--color-base-100)_78%,transparent))] text-success',
  error:
    'border-error/35 bg-[color-mix(in_srgb,var(--color-error)_12%,color-mix(in_srgb,var(--color-base-100)_78%,transparent))] text-error',
  info: 'border-info/35 bg-[color-mix(in_srgb,var(--color-info)_12%,color-mix(in_srgb,var(--color-base-100)_78%,transparent))] text-info',
};

export interface ToastHostProps {
  items: readonly ToastItem[];
  onDismiss: (id: number) => void;
  class?: string;
  toneClasses?: Partial<Record<ToastLevel, string>>;
}

/** 轻提示挂载点：fixed 不进流（dec 0014），常驻 live region + FLIP 堆叠位移（dec 0037） */
export default function ToastHost(props: ToastHostProps) {
  const tone = (level: ToastLevel): string =>
    props.toneClasses?.[level] ?? DEFAULT_TONE[level];

  return (
    <div
      ref={flipGroup(() => props.items.map((item) => item.id))}
      role="status"
      aria-live="polite"
      class={`toast toast-end toast-bottom z-50 ${props.class ?? ''}`}
    >
      <For each={props.items}>
        {(item) => (
          <Button
            class={`flex items-center rounded-lg border px-2.5 py-1.5 text-xs shadow-md backdrop-blur-md ${tone(item.level)}`}
            onClick={() => props.onDismiss(item.id)}
          >
            {item.message}
          </Button>
        )}
      </For>
    </div>
  );
}
