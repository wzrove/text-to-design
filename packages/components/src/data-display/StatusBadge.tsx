import { Show } from 'solid-js';
import Tooltip from '../overlays/Tooltip';

export type StatusTone = 'neutral' | 'info' | 'warning' | 'success' | 'error';

const TONE_CLASS: Record<StatusTone, string> = {
  neutral: 'text-base-content/65',
  info: 'text-info',
  warning: 'text-warning',
  success: 'text-success',
  error: 'text-error',
};

export interface StatusBadgeProps {
  label: string;
  tip?: string;
  tone?: StatusTone;
  dotClass?: string;
  spinning?: boolean;
  tooltipVariant?: 'daisy' | 'popover';
  class?: string;
}

export default function StatusBadge(props: StatusBadgeProps) {
  const badge = (
    <span
      role="status"
      aria-atomic="true"
      class={`inline-flex items-center gap-1 text-[11px] ${TONE_CLASS[props.tone ?? 'neutral']} ${props.class ?? ''}`}
    >
      <Show
        when={props.spinning}
        fallback={
          <span
            class={`text-[0.5rem] leading-none ${props.dotClass ?? ''}`}
            aria-hidden="true"
          >
            ●
          </span>
        }
      >
        <svg
          class="badge-spin size-2.5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="9"
            stroke="currentColor"
            stroke-width="4"
            opacity="0.25"
          />
          <path
            d="M21 12a9 9 0 0 0-9-9"
            stroke="currentColor"
            stroke-width="4"
            stroke-linecap="round"
          />
        </svg>
      </Show>
      {props.label}
    </span>
  );

  return (
    <Show when={props.tip} fallback={badge}>
      {(tip) => (
        <Tooltip
          tip={tip()}
          variant={props.tooltipVariant ?? 'daisy'}
          class="shrink-0"
        >
          {badge}
        </Tooltip>
      )}
    </Show>
  );
}
