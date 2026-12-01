import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';
import { useCopyFeedback } from '../hooks/copyFeedback';
import Button from './Button';

export interface CopyButtonProps {
  text: string;
  label: string;
  copiedLabel: string;
  ariaLabel?: string;
  copyIcon?: JSX.Element;
  copiedIcon?: JSX.Element;
  resetMs?: number;
  onResult?: (ok: boolean) => void;
  class?: string;
}

export default function CopyButton(props: CopyButtonProps) {
  const { copied, copy } = useCopyFeedback({
    resetMs: props.resetMs,
    onResult: (ok) => props.onResult?.(ok),
  });

  return (
    <Button
      variant="outline"
      size="xs"
      onClick={() => void copy(props.text)}
      aria-label={props.ariaLabel ?? props.label}
      leadingIcon={
        <Show when={copied()} fallback={props.copyIcon}>
          {props.copiedIcon ?? props.copyIcon}
        </Show>
      }
      class={
        'h-7 gap-1.5 rounded-lg border-base-300 bg-base-100 px-2.5 font-mono text-xs font-medium text-base-content/70 hover:border-base-content/30 hover:bg-base-200 hover:text-base-content ' +
        (props.class ?? '')
      }
    >
      <span aria-live="polite">
        {copied() ? props.copiedLabel : props.label}
      </span>
    </Button>
  );
}
