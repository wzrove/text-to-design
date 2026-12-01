import { afterEach, describe, expect, it, vi } from 'vitest';
import { playFlip } from './flip';
import { createTimeline } from './presence';
import { subscribeRaf } from './rafLoop';
import { prefersReducedMotion } from './reducedMotion';
import { stepDamped, stepSpring } from './spring';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function stubMatchMedia(reduced: boolean) {
  vi.stubGlobal('window', {
    matchMedia: vi.fn(() => ({
      matches: reduced,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

function stubRaf() {
  let nextId = 1;
  const queue = new Map<number, FrameRequestCallback>();
  const request = vi.fn((cb: FrameRequestCallback) => {
    const id = nextId++;
    queue.set(id, cb);
    return id;
  });
  const cancel = vi.fn((id: number) => {
    queue.delete(id);
  });
  vi.stubGlobal('requestAnimationFrame', request);
  vi.stubGlobal('cancelAnimationFrame', cancel);

  let now = 0;
  const step = (dtMs = 16) => {
    now += dtMs;
    const pending = Array.from(queue.entries());
    queue.clear();
    for (const [, cb] of pending) cb(now);
  };

  return { request, cancel, step, pendingCount: () => queue.size };
}

function mockElement(rect = { left: 0, top: 0, width: 100, height: 40 }) {
  const cancel = vi.fn();
  const animate = vi.fn(() => ({
    cancel,
    finished: Promise.resolve(),
  }));
  const el = {
    style: {} as Record<string, string>,
    animate,
    getBoundingClientRect: () => rect as DOMRect,
  };
  return {
    el: el as unknown as HTMLElement,
    style: el.style,
    animate,
    cancel,
  };
}

describe('prefersReducedMotion', () => {
  it('按 matchMedia 返回布尔值并在无 window 时兜底 false', () => {
    expect(prefersReducedMotion()).toBe(false);
    stubMatchMedia(true);
    expect(prefersReducedMotion()).toBe(true);
    stubMatchMedia(false);
    expect(prefersReducedMotion()).toBe(false);
  });
});

describe('subscribeRaf', () => {
  it('共享单循环：首个订阅启动，全部退订自动停，并夹断 dt<=64ms', () => {
    const raf = stubRaf();
    const dts: number[] = [];
    const unsub1 = subscribeRaf((dt) => dts.push(dt));
    const unsub2 = subscribeRaf(() => {});

    expect(raf.request).toHaveBeenCalledTimes(1);
    raf.step(16);
    raf.step(200);
    expect(dts[1]).toBe(64);

    unsub1();
    expect(raf.cancel).not.toHaveBeenCalled();
    unsub2();
    expect(raf.cancel).toHaveBeenCalledTimes(1);
    expect(raf.pendingCount()).toBe(0);
  });
});

describe('createTimeline', () => {
  it('计算含 stagger 的总时长并按错峰延迟驱动 WAAPI，支持 reset/finish/cancel', () => {
    stubMatchMedia(false);
    const a = mockElement();
    const b = mockElement();
    const c = mockElement();

    const tl = createTimeline()
      .add(a.el, [{ opacity: 0 }, { opacity: 1 }], { at: 0, duration: 0.4 })
      .add([b.el, c.el], [{ opacity: 0 }, { opacity: 1 }], {
        at: 0.3,
        duration: 0.5,
        stagger: 0.1,
      });

    expect(tl.duration()).toBeCloseTo(0.9, 5);

    tl.play();
    expect(a.animate).toHaveBeenCalledTimes(1);
    expect(b.animate).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ delay: 300, duration: 500, fill: 'both' }),
    );
    expect(c.animate).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ delay: 400, duration: 500, fill: 'both' }),
    );

    tl.cancel();
    expect(a.cancel).toHaveBeenCalledTimes(1);
    expect(b.cancel).toHaveBeenCalledTimes(1);

    tl.reset();
    expect(a.style.opacity).toBe('0');
    tl.finish();
    expect(a.style.opacity).toBe('1');
  });

  it('减少动态效果开启时直接收敛到末帧而不调 animate', () => {
    stubMatchMedia(true);
    const a = mockElement();
    const tl = createTimeline().add(a.el, [{ opacity: 0 }, { opacity: 1 }], {
      duration: 0.5,
    });
    tl.play();
    expect(a.animate).not.toHaveBeenCalled();
    expect(a.style.opacity).toBe('1');
  });
});

describe('playFlip', () => {
  it('按前后矩形差值触发逆向 WAAPI 位移并忽略亚像素抖动', () => {
    stubMatchMedia(false);
    class FakeHTMLElement {}
    vi.stubGlobal('HTMLElement', FakeHTMLElement);

    const movedMock = mockElement({ left: 80, top: 20, width: 50, height: 20 });
    const stillMock = mockElement({ left: 10, top: 10, width: 50, height: 20 });
    const moved = Object.assign(new FakeHTMLElement(), movedMock.el);
    const still = Object.assign(new FakeHTMLElement(), stillMock.el);
    const container = { children: [moved, still] } as unknown as Element;

    const prev = new Map<HTMLElement, DOMRect>([
      [
        moved as unknown as HTMLElement,
        { left: 20, top: 20, width: 50, height: 20 } as DOMRect,
      ],
      [
        still as unknown as HTMLElement,
        { left: 10.2, top: 10, width: 50, height: 20 } as DOMRect,
      ],
    ]);

    playFlip(prev, container);

    expect(movedMock.animate).toHaveBeenCalledWith(
      [
        { transform: 'translate3d(-60px, 0px, 0)' },
        { transform: 'translate3d(0, 0, 0)' },
      ],
      expect.any(Object),
    );
    expect(stillMock.animate).not.toHaveBeenCalled();
  });
});

describe('stepSpring / stepDamped', () => {
  it('物理弹簧与阻尼插值在连续步进后收敛至目标并标记 done', () => {
    let s = { value: 0, velocity: 0, done: false };
    for (let i = 0; i < 80 && !s.done; i++) {
      s = stepSpring(s, 100, 16, { stiffness: 300, damping: 28 });
    }
    expect(s.done).toBe(true);
    expect(s.value).toBe(100);

    let d = { value: 0, done: false };
    for (let i = 0; i < 80 && !d.done; i++) {
      d = stepDamped(d.value, 100, 16, { factor: 20 });
    }
    expect(d.done).toBe(true);
    expect(d.value).toBe(100);
  });
});
