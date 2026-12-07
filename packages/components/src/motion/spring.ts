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

export interface Tilt3dOptions {
  /** 最大倾斜角度（度，默认 10） */
  maxDeg?: number;
  /** 悬停缩放倍率（默认 1.03） */
  scale?: number;
  /** 透视景深 px（默认 420） */
  perspective?: number;
  /** 阻尼收敛速度（默认 16） */
  factor?: number;
}

/** Solid 2.0 3D 卡片倾斜 + 跟随高光指令（ref={tilt3d()}），基于共享单 rAF 阻尼插值 */
export function tilt3d(
  options: Tilt3dOptions = {},
): (el: HTMLElement) => void {
  let node: HTMLElement | undefined;

  onSettled(() => {
    const el = node;
    if (!el) return;

    const maxDeg = options.maxDeg ?? 10;
    const hoverScale = options.scale ?? 1.03;
    const perspective = options.perspective ?? 420;
    const factor = options.factor ?? 16;

    let trx = 0;
    let try_ = 0;
    let ts = 1;
    let tg = 0;
    let crx = 0;
    let cry = 0;
    let cs = 1;
    let cg = 0;
    let unsub: (() => void) | undefined;

    const stop = (): void => {
      unsub?.();
      unsub = undefined;
    };

    const apply = (): void => {
      const settled =
        Math.abs(crx) < 0.02 &&
        Math.abs(cry) < 0.02 &&
        Math.abs(cs - 1) < 0.001 &&
        cg < 0.01;
      el.style.transform = settled
        ? ''
        : `perspective(${perspective}px) rotateX(${crx.toFixed(2)}deg) rotateY(${cry.toFixed(2)}deg) scale(${cs.toFixed(4)})`;
      el.style.setProperty('--glare', cg.toFixed(3));
    };

    const startLoop = (): void => {
      if (unsub) return;
      unsub = subscribeRaf((dtMs) => {
        const a = 1 - Math.exp((-factor * dtMs) / 1000);
        crx += (trx - crx) * a;
        cry += (try_ - cry) * a;
        cs += (ts - cs) * a;
        cg += (tg - cg) * a;

        const done =
          Math.abs(trx - crx) < 0.04 &&
          Math.abs(try_ - cry) < 0.04 &&
          Math.abs(ts - cs) < 0.001 &&
          Math.abs(tg - cg) < 0.01;
        if (done) {
          crx = trx;
          cry = try_;
          cs = ts;
          cg = tg;
          apply();
          stop();
          return;
        }
        apply();
      });
    };

    const onMove = (e: PointerEvent): void => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);

      if (prefersReducedMotion()) {
        el.style.setProperty('--glare', '1');
        return;
      }
      trx = (0.5 - py) * 2 * maxDeg;
      try_ = (px - 0.5) * 2 * maxDeg;
      ts = hoverScale;
      tg = 1;
      startLoop();
    };

    const onLeave = (): void => {
      if (prefersReducedMotion()) {
        el.style.setProperty('--glare', '0');
        return;
      }
      trx = 0;
      try_ = 0;
      ts = 1;
      tg = 0;
      startLoop();
    };

    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave, { passive: true });
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      stop();
      el.style.transform = '';
      el.style.removeProperty('--glare');
    };
  });

  return (el: HTMLElement) => {
    node = el;
  };
}
