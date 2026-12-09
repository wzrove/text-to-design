import { describe, expect, it, vi } from 'vitest';
import { createInstances } from '../core/component';
import type { DesignHost } from '../core/host';
import { removeNodes, repairNodes, reparentNodes } from '../core/nodes';
import { NO_CAPABILITIES } from '../core/runtime';
import { trySerialize } from '../core/serialize';
import {
  ensureLayoutMode,
  FONT_LOAD_TIMEOUT_MS,
  loadFont,
} from '../core/utils';
import { attach, makeFrame, makeHost, makeRect } from './fixtures';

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

  it('同一字体的重复加载复用缓存,不再逐 TEXT 等满 5 秒', async () => {
    const load = vi.fn(async () => {});
    const host = { loadFontAsync: load } as unknown as DesignHost;
    await loadFont(host, 'Missing', 'Regular');
    await loadFont(host, 'Missing', 'Regular');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('reparent 拒绝移入自身或后代:报父子环且不做任何写入', async () => {
    const outer = makeFrame('1:1', '外');
    const inner = makeFrame('1:2', '内');
    attach(outer, inner);
    const host = makeHost([outer]);
    host.registry.set(inner.id, inner);

    await expect(
      reparentNodes(host, NO_CAPABILITIES, {
        ids: [outer.id],
        parentId: outer.id,
      }),
    ).rejects.toThrow(/父子环/);
    await expect(
      reparentNodes(host, NO_CAPABILITIES, {
        ids: [outer.id],
        parentId: inner.id,
      }),
    ).rejects.toThrow(/父子环/);
    expect(inner.parent?.id).toBe(outer.id);
  });

  it('removeNodes 同一 id 重复传入只删一次', async () => {
    const node = makeRect('1:1', '目标');
    let calls = 0;
    Object.defineProperty(node, 'remove', {
      value: () => {
        calls += 1;
      },
      configurable: true,
    });
    const host = makeHost([node]);
    const r = await removeNodes(host, NO_CAPABILITIES, {
      ids: [node.id, node.id],
    });
    expect(r.removed).toEqual(['1:1']);
    expect(calls).toBe(1);
  });

  it('repairNodes 传 ids 时只清理命中的损坏节点', () => {
    const brokenA = makeRect('1:1', '坏 A');
    const brokenB = makeRect('1:2', '坏 B');
    for (const n of [brokenA, brokenB]) {
      Object.defineProperty(n, 'type', {
        get: () => {
          throw new Error('bad record');
        },
        configurable: true,
      });
    }
    const host = makeHost([brokenA, brokenB]);
    const r = repairNodes(host, ['1:1']);
    expect(r.cleaned).toEqual(['1:1']);
  });

  it('布局 getter 毒节点:序列化不再整体失败,repair 仍能清走', () => {
    const poison = makeFrame('1:1', '毒布局');
    Object.defineProperty(poison, 'layoutGrow', {
      get: () => {
        throw new Error(
          "in get_layoutGrow: Cannot read properties of undefined (reading 'jsGet')",
        );
      },
      configurable: true,
    });
    const host = makeHost([poison]);
    expect(trySerialize(poison)).not.toBeNull();
    expect(repairNodes(host).cleaned).toEqual(['1:1']);
  });

  it('ensureLayoutMode 在引擎 setter 抛错时返回 false 而不是冒泡', () => {
    const node: Record<string, unknown> = {};
    Object.defineProperty(node, 'layoutMode', {
      get: () => {
        throw new Error(
          "in set_layoutMode: Cannot read properties of null (reading 'parentKey')",
        );
      },
      set: () => {
        throw new Error(
          "in set_layoutMode: Cannot read properties of null (reading 'type')",
        );
      },
      configurable: true,
    });
    expect(ensureLayoutMode(node, 'NONE')).toBe(false);
  });
});
