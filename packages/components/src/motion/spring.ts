import { type Accessor, createEffect, createSignal, onSettled } from 'solid-js';
import { subscribeRaf } from './rafLoop';
import { prefersReducedMotion } from './reducedMotion';

export interface SpringOptions {
  stiffness?: number;
  damping?: number;
  mass?: number;
  precision?: number;
}

export interface SpringState {
  value: number;
  velocity: number;
}

/** 单帧物理弹簧积分步进（纯函数，便于单测与复用） */
export function stepSpring(
  state: SpringState,
  goal: number,
  dtMs: number,
  options: SpringOptions = {},
): { value: number; velocity: number; done: boolean } {
  const stiffness = options.stiffness ?? 260;
  const damping = options.damping ?? 26;
  const mass = options.mass ?? 1;
  const precision = options.precision ?? 0.01;
  const dt = dtMs / 1000;
  const force = -stiffness * (state.value - goal) - damping * state.velocity;
  const velocity = state.velocity + (force / mass) * dt;
  const value = state.value + velocity * dt;

  if (Math.abs(velocity) < precision && Math.abs(goal - value) < precision) {
    return { value: goal, velocity: 0, done: true };
  }
  return { value, velocity, done: false };
}

/** 单帧帧率无关阻尼插值步进（纯函数） */
export function stepDamped(
  current: number,
  goal: number,
  dtMs: number,
  options: DampedOptions = {},
): { value: number; done: boolean } {
  const factor = options.factor ?? 12;
  const precision = options.precision ?? 0.01;
  const alpha = 1 - Math.exp((-factor * dtMs) / 1000);
  const value = current + (goal - current) * alpha;
  if (Math.abs(goal - value) < precision) {
    return { value: goal, done: true };
  }
  return { value, done: false };
}

/** 物理弹簧原语：基于共享单 rAF，目标随时变更时保留当前速度无缝打断重算 */
export function createSpring(
  target: Accessor<number>,
  options: SpringOptions = {},
): Accessor<number> {
  const [value, setValue] = createSignal(0);
  let current = 0;
  let velocity = 0;
  let goal = 0;
  let initialized = false;
  let unsub: (() => void) | undefined;

  const stop = (): void => {
    unsub?.();
    unsub = undefined;
  };

  onSettled(() => stop);

  createEffect(
    () => target(),
    (nextGoal) => {
      goal = nextGoal;
      if (!initialized || prefersReducedMotion()) {
        initialized = true;
        current = nextGoal;
        velocity = 0;
        setValue(nextGoal);
        stop();
        return;
      }

      if (unsub) return;
      unsub = subscribeRaf((dtMs) => {
        const next = stepSpring(
          { value: current, velocity },
          goal,
          dtMs,
          options,
        );
        current = next.value;
        velocity = next.velocity;
        setValue(current);
        if (next.done) stop();
      });
    },
  );

  return value;
}

export interface DampedOptions {
  /** 阻尼系数（越大收敛越快，默认 12） */
  factor?: number;
  precision?: number;
}

/** 帧率无关阻尼插值原语（共享 rAF） */
export function createDamped(
  target: Accessor<number>,
  options: DampedOptions = {},
): Accessor<number> {
  const [value, setValue] = createSignal(0);
  let current = 0;
  let goal = 0;
  let initialized = false;
  let unsub: (() => void) | undefined;

  const stop = (): void => {
    unsub?.();
    unsub = undefined;
  };

  onSettled(() => stop);

  createEffect(
    () => target(),
    (nextGoal) => {
      goal = nextGoal;
      if (!initialized || prefersReducedMotion()) {
        initialized = true;
        current = nextGoal;
        setValue(nextGoal);
        stop();
        return;
      }

      if (unsub) return;
      unsub = subscribeRaf((dtMs) => {
        const next = stepDamped(current, goal, dtMs, options);
        current = next.value;
        setValue(current);
        if (next.done) stop();
      });
    },
  );

  return value;
}

/** 卡片鼠标跟随高光坐标，直接写入 --mx / --my 供径向渐变读取 */
export function trackSpotlight(
  e: PointerEvent & { currentTarget: HTMLElement },
): void {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
}

export interface PointerSpotlightOptions {
  damped?: boolean;
  factor?: number;
}

/** Solid 2.0 指针跟随指令工厂（ref={pointerSpotlight()}），可选共享 rAF 阻尼跟随 */
export function pointerSpotlight(
  options: PointerSpotlightOptions = {},
): (el: HTMLElement) => void {
  let node: HTMLElement | undefined;

  onSettled(() => {
    const el = node;
    if (!el) return;

    const factor = options.factor ?? 14;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let initialized = false;
    let unsub: (() => void) | undefined;

    const stop = (): void => {
      unsub?.();
      unsub = undefined;
    };

    const write = (x: number, y: number): void => {
      el.style.setProperty('--mx', `${x.toFixed(1)}px`);
      el.style.setProperty('--my', `${y.toFixed(1)}px`);
    };

    const onMove = (e: PointerEvent): void => {
      const rect = el.getBoundingClientRect();
      tx = e.clientX - rect.left;
      ty = e.clientY - rect.top;

      if (!options.damped || prefersReducedMotion() || !initialized) {
        initialized = true;
        cx = tx;
        cy = ty;
        write(cx, cy);
        return;
      }

      if (unsub) return;
      unsub = subscribeRaf((dtMs) => {
        const alpha = 1 - Math.exp((-factor * dtMs) / 1000);
        cx += (tx - cx) * alpha;
        cy += (ty - cy) * alpha;
        write(cx, cy);
        if (Math.abs(tx - cx) < 0.2 && Math.abs(ty - cy) < 0.2) {
          cx = tx;
          cy = ty;
          write(cx, cy);
          stop();
        }
      });
    };

    el.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      el.removeEventListener('pointermove', onMove);
      stop();
    };
  });

  return (el: HTMLElement) => {
    node = el;
  };
}
