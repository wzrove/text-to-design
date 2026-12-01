import type { JSX } from '@solidjs/web';
import { type Accessor, createSignal, onSettled } from 'solid-js';
import { prefersReducedMotion } from './reducedMotion';

const IN = 'is-in';
const REVEAL = '[data-reveal]';

/** 批量滚动显现：首屏外元素保持透明，进入视口后由 CSS 动画接管一次即停 */
export function initReveal(root: ParentNode = document): (() => void) | void {
  const targets = Array.from(root.querySelectorAll<HTMLElement>(REVEAL));
  if (!targets.length) return;

  const mark = (el: Element) => el.classList.add(IN);

  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    targets.forEach(mark);
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        mark(entry.target);
        io.unobserve(entry.target);
      }
    },
    { threshold: 0.08, rootMargin: '0px 0px -8% 0px' },
  );

  for (const el of targets) io.observe(el);
  return () => io.disconnect();
}

/** 当前处于视口中段的区块 id，供导航高亮 */
export function createSectionSpy(ids: string[]): Accessor<string> {
  const [active, setActive] = createSignal('');

  onSettled(() => {
    if (!('IntersectionObserver' in window)) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      { threshold: 0, rootMargin: '-45% 0px -45% 0px' },
    );

    const observed = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    for (const el of observed) io.observe(el);
    return () => io.disconnect();
  });

  return active;
}

/** 页面滚动进度 0→1，驱动顶部进度条（可选同步写入根 CSS 变量） */
export function createScrollProgress(options?: {
  cssVar?: string;
}): Accessor<number> {
  const [progress, setProgress] = createSignal(0);

  onSettled(() => {
    let frame = 0;

    const measure = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      setProgress(p);
      if (options?.cssVar) {
        document.documentElement.style.setProperty(
          options.cssVar,
          p.toFixed(4),
        );
      }
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  });

  return progress;
}

/** 元素首次进入视口时跑一次，用于启动演示这类只播一次的时序 */
export function onFirstVisible(
  el: Element,
  run: () => void,
  threshold = 0.25,
): (() => void) | void {
  if (!('IntersectionObserver' in window)) {
    run();
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        io.disconnect();
        run();
      }
    },
    { threshold },
  );

  io.observe(el);
  return () => io.disconnect();
}

/** 同组元素错峰：配合 index 让卡片依次入场 */
export function revealDelay(index: number, step = 70): JSX.CSSProperties {
  return { '--reveal-delay': `${index * step}ms` };
}

/** Solid 2.0 进场显现指令（ref={reveal({ delay: 70 })}） */
export function reveal(options?: {
  delay?: number;
  variant?: 'up' | 'fade' | 'left' | 'right' | 'scale';
}): (el: HTMLElement) => void {
  let node: HTMLElement | undefined;

  onSettled(() => {
    const el = node;
    if (!el) return;
    if (options?.variant) el.dataset.reveal = options.variant;
    else if (!el.hasAttribute('data-reveal')) el.dataset.reveal = 'up';
    if (options?.delay != null) {
      el.style.setProperty('--reveal-delay', `${options.delay}ms`);
    }
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      el.classList.add(IN);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          el.classList.add(IN);
          io.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  });

  return (el: HTMLElement) => {
    node = el;
  };
}

/** Solid 2.0 首次可见指令（ref={firstVisible(() => start())}） */
export function firstVisible(
  run: () => void,
  threshold = 0.25,
): (el: HTMLElement) => void {
  let node: HTMLElement | undefined;

  onSettled(() => {
    if (!node) return;
    return onFirstVisible(node, run, threshold);
  });

  return (el: HTMLElement) => {
    node = el;
  };
}

/** Solid 2.0 视差滚动进度指令：仅元素在视口附近时将 0→1 进度写入 CSS 变量 */
export function scrollVar(varName = '--scroll-p'): (el: HTMLElement) => void {
  let node: HTMLElement | undefined;

  onSettled(() => {
    const el = node;
    if (!el) return;
    let visible = true;
    let frame = 0;

    const measure = () => {
      frame = 0;
      if (!visible) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const total = vh + rect.height;
      const p =
        total > 0 ? Math.min(1, Math.max(0, (vh - rect.top) / total)) : 0;
      el.style.setProperty(varName, p.toFixed(4));
    };

    const schedule = () => {
      if (!frame && visible) frame = requestAnimationFrame(measure);
    };

    const io =
      'IntersectionObserver' in window
        ? new IntersectionObserver((entries) => {
            visible = entries.some((e) => e.isIntersecting);
            if (visible) schedule();
          })
        : null;
    io?.observe(el);

    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      io?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  });

  return (el: HTMLElement) => {
    node = el;
  };
}
