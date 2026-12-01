export type RafCallback = (dtMs: number, now: number) => void;

const listeners = new Set<RafCallback>();
let rafId = 0;
let lastTime = 0;

function tick(now: number): void {
  rafId = 0;
  // 切回后台标签页时夹断 dt，防止物理积分或插值一步跳穿
  const dt = lastTime === 0 ? 16.67 : Math.min(64, Math.max(0, now - lastTime));
  lastTime = now;

  for (const fn of Array.from(listeners)) {
    fn(dt, now);
  }

  if (listeners.size > 0) {
    rafId = requestAnimationFrame(tick);
  } else {
    lastTime = 0;
  }
}

/** 全局共享单 rAF 调度：有订阅才跑，空队列自动停 */
export function subscribeRaf(cb: RafCallback): () => void {
  listeners.add(cb);
  if (rafId === 0 && typeof requestAnimationFrame !== 'undefined') {
    lastTime = 0;
    rafId = requestAnimationFrame(tick);
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && rafId !== 0) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      lastTime = 0;
    }
  };
}
