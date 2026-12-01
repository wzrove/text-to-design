import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';
import { createPresence, type PresencePreset } from './presence';

export function Presence(props: {
  when: boolean;
  preset?: PresencePreset;
  enter?: Keyframe[];
  exit?: Keyframe[];
  duration?: number;
  easing?: string;
  onExitComplete?: () => void;
  children: (ref: (el: HTMLElement) => void) => JSX.Element;
}): JSX.Element {
  const { mounted, ref } = createPresence(() => props.when, {
    get preset() {
      return props.preset;
    },
    get enter() {
      return props.enter;
    },
    get exit() {
      return props.exit;
    },
    get duration() {
      return props.duration;
    },
    get easing() {
      return props.easing;
    },
    onExitComplete: () => props.onExitComplete?.(),
  });

  return <Show when={mounted()}>{props.children(ref)}</Show>;
}
