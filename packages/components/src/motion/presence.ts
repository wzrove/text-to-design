import { type Accessor, createEffect, createSignal, onSettled } from 'solid-js';
import { prefersReducedMotion } from './reducedMotion';

export const MOTION_EASE = {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  power2Out: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
  power2InOut: 'cubic-bezier(0.455, 0.03, 0.515, 0.955)',
  backOut: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
} as const;

export const MOTION_DURATION = {
  fast: 140,
  normal: 180,
  slow: 280,
} as const;

export type PresencePreset =
  | 'fade'
  | 'scaleIn'
  | 'slideUp'
  | 'slideDown'
  | 'popover'
  | 'sheet';

export interface PresenceSpec {
  enter: Keyframe[];
  exit: Keyframe[];
  duration: number;
  easing: string;
}

export const PRESETS: Record<PresencePreset, PresenceSpec> = {
  fade: {
    enter: [{ opacity: 0 }, { opacity: 1 }],
    exit: [{ opacity: 1 }, { opacity: 0 }],
    duration: MOTION_DURATION.fast,
    easing: MOTION_EASE.out,
  },
  scaleIn: {
    enter: [
      { opacity: 0, transform: 'scale(0.96)' },
      { opacity: 1, transform: 'scale(1)' },
    ],
    exit: [
      { opacity: 1, transform: 'scale(1)' },
      { opacity: 0, transform: 'scale(0.96)' },
    ],
    duration: MOTION_DURATION.normal,
    easing: MOTION_EASE.out,
  },
  slideUp: {
    enter: [
      { opacity: 0, transform: 'translateY(8%)' },
      { opacity: 1, transform: 'translateY(0)' },
    ],
    exit: [
      { opacity: 1, transform: 'translateY(0)' },
      { opacity: 0, transform: 'translateY(8%)' },
    ],
    duration: MOTION_DURATION.normal,
    easing: MOTION_EASE.out,
  },
  slideDown: {
    enter: [
      { opacity: 0, transform: 'translateY(-6px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ],
    exit: [
      { opacity: 1, transform: 'translateY(0)' },
      { opacity: 0, transform: 'translateY(-6px)' },
    ],
    duration: MOTION_DURATION.fast,
    easing: MOTION_EASE.out,
  },
  sheet: {
    enter: [
      { transform: 'translateY(100%)' },
      { transform: 'translateY(0)' },
    ],
    exit: [
      { transform: 'translateY(0)' },
      { transform: 'translateY(100%)' },
    ],
    duration: MOTION_DURATION.slow,
    easing: MOTION_EASE.out,
  },
  popover: {
    enter: [
      { opacity: 0, transform: 'translateY(4px) scale(0.97)' },
      { opacity: 1, transform: 'translateY(0) scale(1)' },
    ],
    exit: [
      { opacity: 1, transform: 'translateY(0) scale(1)' },
      { opacity: 0, transform: 'translateY(4px) scale(0.97)' },
    ],
    duration: MOTION_DURATION.fast,
    easing: MOTION_EASE.out,
  },
};

export function runWaapi(
  el: Element,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): Animation | null {
  if (typeof el.animate !== 'function' || prefersReducedMotion()) return null;
  try {
    return el.animate(keyframes, options);
  } catch {
    return null;
  }
}

export interface PresenceOptions {
  preset?: PresencePreset;
  enter?: Keyframe[];
  exit?: Keyframe[];
  duration?: number;
  easing?: string;
  onExitComplete?: () => void;
}

/** 受控显隐状态机：退场 WAAPI 播完后再卸载 DOM，中途重开可无缝打断 */
export function createPresence(
  when: Accessor<boolean>,
  options: PresenceOptions = {},
): {
  mounted: Accessor<boolean>;
  ref: (el: HTMLElement) => void;
} {
  const [mounted, setMounted] = createSignal(false);
  let node: HTMLElement | undefined;
  let activeAnim: Animation | null = null;

  const spec = (): PresenceSpec => {
    const base = PRESETS[options.preset ?? 'fade'];
    return {
      enter: options.enter ?? base.enter,
      exit: options.exit ?? base.exit,
      duration: options.duration ?? base.duration,
      easing: options.easing ?? base.easing,
    };
  };

  onSettled(() => {
    if (when()) setMounted(true);
    return () => {
      activeAnim?.cancel();
      activeAnim = null;
    };
  });

  createEffect(
    () => when(),
    (open) => {
      activeAnim?.cancel();
      activeAnim = null;

      if (open) {
        setMounted(true);
        queueMicrotask(() => {
          if (!when() || !node || !node.isConnected) return;
          const s = spec();
          activeAnim = runWaapi(node, s.enter, {
            duration: s.duration,
            easing: s.easing,
          });
        });
        return;
      }

      if (!mounted() || !node || !node.isConnected) {
        const wasMounted = mounted();
        node = undefined;
        setMounted(false);
        if (wasMounted) options.onExitComplete?.();
        return;
      }

      const target = node;
      const s = spec();
      const anim = runWaapi(target, s.exit, {
        duration: s.duration,
        easing: s.easing,
        fill: 'forwards',
      });
      if (!anim) {
        node = undefined;
        setMounted(false);
        options.onExitComplete?.();
        return;
      }
      activeAnim = anim;
      void anim.finished
        .then(() => {
          if (activeAnim === anim && !when()) {
            activeAnim = null;
            node = undefined;
            setMounted(false);
            options.onExitComplete?.();
          }
        })
        .catch(() => {
          /* 被打断 cancel 时静默忽略 */
        });
    },
  );

  return {
    mounted,
    ref: (el: HTMLElement) => {
      node = el;
    },
  };
}

export interface TimelineStepOptions {
  /** 相对时间线起点的延迟（秒） */
  at?: number;
  /** 单段时长（秒） */
  duration: number;
  /** 多元素错峰间隔（秒） */
  stagger?: number;
  easing?: string;
  transformOrigin?: string;
}

interface TimelineEntry {
  elements: HTMLElement[];
  keyframes: Keyframe[];
  options: TimelineStepOptions;
}

export interface WaapiTimeline {
  add: (
    target: HTMLElement | readonly HTMLElement[] | null | undefined,
    keyframes: Keyframe[],
    options: TimelineStepOptions,
  ) => WaapiTimeline;
  play: () => void;
  finish: () => void;
  reset: () => void;
  cancel: () => void;
  /** 总时长（秒） */
  duration: () => number;
}

/** 轻量 WAAPI 时间线编排（替代 GSAP timeline，支持 at/stagger/reset/finish/cancel） */
export function createTimeline(): WaapiTimeline {
  const entries: TimelineEntry[] = [];
  let animations: Animation[] = [];

  const cancel = (): void => {
    for (const anim of animations) anim.cancel();
    animations = [];
  };

  const applyFrame = (pick: 'first' | 'last'): void => {
    cancel();
    for (const entry of entries) {
      const frame =
        pick === 'first'
          ? entry.keyframes[0]
          : entry.keyframes[entry.keyframes.length - 1];
      for (const el of entry.elements) {
        if (entry.options.transformOrigin) {
          el.style.transformOrigin = entry.options.transformOrigin;
        }
        if (frame && typeof frame.opacity !== 'undefined') {
          el.style.opacity = String(frame.opacity);
        }
        if (frame && typeof frame.transform === 'string') {
          el.style.transform = frame.transform;
        }
      }
    }
  };

  const reset = (): void => applyFrame('first');
  const finish = (): void => applyFrame('last');

  const duration = (): number => {
    let maxEnd = 0;
    for (const entry of entries) {
      const at = entry.options.at ?? 0;
      const stagger = entry.options.stagger ?? 0;
      const span = Math.max(0, entry.elements.length - 1) * stagger;
      const end = at + span + entry.options.duration;
      if (end > maxEnd) maxEnd = end;
    }
    return maxEnd;
  };

  const play = (): void => {
    cancel();
    const reduced = prefersReducedMotion();
    if (reduced) {
      finish();
      return;
    }
    for (const entry of entries) {
      const baseAt = (entry.options.at ?? 0) * 1000;
      const stagger = (entry.options.stagger ?? 0) * 1000;
      const stepDuration = entry.options.duration * 1000;
      const easing = entry.options.easing ?? MOTION_EASE.out;

      entry.elements.forEach((el, idx) => {
        if (entry.options.transformOrigin) {
          el.style.transformOrigin = entry.options.transformOrigin;
        }
        el.style.opacity = '';
        el.style.transform = '';
        if (typeof el.animate !== 'function') {
          const last = entry.keyframes[entry.keyframes.length - 1];
          if (last && typeof last.opacity !== 'undefined') {
            el.style.opacity = String(last.opacity);
          }
          if (last && typeof last.transform === 'string') {
            el.style.transform = last.transform;
          }
          return;
        }
        const anim = el.animate(entry.keyframes, {
          delay: baseAt + idx * stagger,
          duration: stepDuration,
          easing,
          fill: 'both',
        });
        animations.push(anim);
      });
    }
  };

  const api: WaapiTimeline = {
    add(target, keyframes, options) {
      if (!target) return api;
      const elements = Array.isArray(target) ? [...target] : [target];
      if (elements.length > 0) {
        entries.push({ elements, keyframes, options });
      }
      return api;
    },
    play,
    finish,
    reset,
    cancel,
    duration,
  };

  return api;
}
