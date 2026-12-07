import { describe, expect, it, vi } from 'vitest';
import { createInstances } from '../core/component';
import type { DesignHost } from '../core/host';
import { NO_CAPABILITIES } from '../core/runtime';
import { FONT_LOAD_TIMEOUT_MS, loadFont } from '../core/utils';
import { makeFrame, makeHost } from './fixtures';

describe('error_reports 2026-12-07 回归', () => {
  it('字体加载永不返回时,5 秒后按 timeout 回收', async () => {
    vi.useFakeTimers();
    try {
      const host = {
        loadFontAsync: () => new Promise<void>(() => {}),
      } as unknown as DesignHost;
      const pending = loadFont(host, 'Missing', 'Regular');
      await vi.advanceTimersByTimeAsync(FONT_LOAD_TIMEOUT_MS);
      await expect(pending).resolves.toBe('timeout');
    } finally {
      vi.useRealTimers();
    }
  });

  it('createInstance 返回 null 时逐条回收,不把它交给 appendChild', async () => {
    const component = makeFrame('1:1', '组件');
    Object.assign(component as unknown as Record<string, unknown>, {
      type: 'COMPONENT',
      createInstance: () => null,
    });
    const host = makeHost([component]);

    await expect(
      createInstances(host, NO_CAPABILITIES, [component.id]),
    ).rejects.toThrow('createInstance() 返回了 null / undefined');
  });
});
