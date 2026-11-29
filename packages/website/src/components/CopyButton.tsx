import Check from '@lucide/solid/icons/check';
import Copy from '@lucide/solid/icons/copy';
import { createSignal, onCleanup, Show } from 'solid-js';
import { copyText } from '../clipboard';
import { useLocale } from '../i18n/context';

type Props = {
  text: string;
  label?: string;
  class?: string;
};

export default function CopyButton(props: Props) {
  const { d } = useLocale();
  const [copied, setCopied] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy() {
    const ok = await copyText(props.text);
    setCopied(ok);
    if (ok) {
      clearTimeout(timer);
      timer = setTimeout(() => setCopied(false), 2000);
    }
  }

  onCleanup(() => clearTimeout(timer));

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={props.label ?? d().copy.aria}
      class={
        'btn-secondary px-2.5 py-1 font-mono text-xs text-mute hover:text-txt ' +
        (props.class ?? '')
      }
    >
      <Show when={copied()} fallback={<Copy size={14} aria-hidden="true" />}>
        <Check size={14} class="text-success" aria-hidden="true" />
      </Show>
      <span aria-live="polite">
        {copied() ? d().copy.done : d().copy.button}
      </span>
    </button>
  );
}
