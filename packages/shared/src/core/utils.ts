import type { DesignHost, NodeSkeleton } from './host';

/** 诊断文案里的 unknown:对象转 JSON,避免 `[object Object]` */
export function describeValue(value: unknown): string {
  if (typeof value !== 'object' || value === null) return String(value);
  try {
    return (
      JSON.stringify(value, (_key, v) =>
        typeof v === 'bigint' ? `${v}n` : v,
      ) ?? '[unserializable]'
    );
  } catch {
    return '[unserializable]';
  }
}

/**
 * 是否为「引擎内部记录损坏」型错误:节点能解析、能序列化,但引擎 API 内部读
 * null/undefined(如 `in createInstance: Cannot read properties of null (reading 'type')`)。
 * 这类错误重试同一 id 不会成功,消息必须给换路径(重建 / 手工操作),不能只说引擎原文。
 */
export function isEngineDamagedNodeError(message: string): boolean {
  return /Cannot read propert(y|ies) of (null|undefined)/.test(message);
}

/**
 * 引擎 resize 校验的最小尺寸(实测 0.01,小于该值报
 * `Expected "width" to have value >= 0.01`)。
 * LINE 的「线长 + 零厚」是合法形态(画布上已有线段序列化就是 `height: 0`),
 * 但引擎校验要求两维都 >= 该值:创建与改尺寸两条路径都对 LINE 做零轴豁免。
 * 其他类型低于该值时给可读报错,而不是把引擎断言原样抛给调用方。
 */
export const MIN_RESIZE_SIZE = 0.01;

export const FONT_LOAD_TIMEOUT_MS = 5000;

export type FontLoadStatus = 'loaded' | 'failed' | 'timeout';

/**
 * 同一字体的加载结果按宿主缓存。
 *
 * 一次 execute 里每个 TEXT 都会走 loadFont；字体名不存在/引擎永不 settle 时每次
 * 都要等满 5s —— 一屏 6 个同类文本就顶穿 25s 转发上限(线上 jsd_create_frame
 * 超时的直接成因之一)。字体本身是文档级资源:成功结果可永久复用；失败/超时在
 * 短时间内复用，过了窗口再重试，避免一次瞬时故障把同名字体永久判死。
 */
const FONT_LOAD_FAILURE_TTL_MS = 30_000;
const fontLoadCache = new WeakMap<
  object,
  Map<
    string,
    { promise: Promise<FontLoadStatus>; at: number; status?: FontLoadStatus }
  >
>();

/**
 * 加载字体并回报 `loaded / failed / timeout`。失败或 5 秒未返回时，调用方跳过
 * 依赖字体的写入并点名；不能让一个永不 settle 的引擎 Promise 拖满整条请求。
 */
export async function loadFont(
  host: DesignHost,
  family: string,
  style: string,
): Promise<FontLoadStatus> {
  const key = `${family}\u0000${style}`;
  let cache = fontLoadCache.get(host);
  if (cache == null) {
    cache = new Map();
    fontLoadCache.set(host, cache);
  }
  const now = Date.now();
  const hit = cache.get(key);
  if (
    hit != null &&
    (hit.status === undefined ||
      hit.status === 'loaded' ||
      now - hit.at < FONT_LOAD_FAILURE_TTL_MS)
  ) {
    return hit.promise;
  }
  const loading = (async (): Promise<'loaded' | 'failed'> => {
    try {
      await host.loadFontAsync({ family, style });
      return 'loaded';
    } catch {
      return 'failed';
    }
  })();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<'timeout'>((resolve) => {
    // 字体加载挂死时必须让出 25s 转发超时前的控制权
    timer = setTimeout(() => resolve('timeout'), FONT_LOAD_TIMEOUT_MS);
  });
  const promise = Promise.race([loading, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
  const entry: {
    promise: Promise<FontLoadStatus>;
    at: number;
    status?: FontLoadStatus;
  } = { promise, at: now };
  cache.set(key, entry);
  void promise.then((status) => {
    entry.status = status;
  });
  return promise;
}

/**
 * family 的归一键:`jsd_list_fonts` 的清单里形如 `SourceHanSansCN_family`,
 * 引擎解析成功后落库是短名 `SourceHanSansCN` —— 判等时两边都去掉这个后缀。
 */
export function fontFamilyKey(family: unknown): string {
  return typeof family === 'string'
    ? family
        .trim()
        .toLowerCase()
        .replace(/_family$/, '')
    : '';
}

/**
 * `fontName` 是否**真的被引擎解析**。
 *
 * ⚠️ 必须用**结果里序列化后的** fontName 判,不能用写/结算时刻回读的值:实测
 * (2026-09-19,jsDesign 0.8.0 插件)写入瞬间读回的是**原样回显**(请求什么读什么),
 * 引擎的规范化要等到后续读取才可见 —— 拿写后立刻回读的值判,会把合法写法误报成
 * 「未生效」(上一轮实测踩过这个坑,见 docs/design-decisions/0007)。
 * 结果里的 fontName 已是引擎落库形态,判据于是稳定(四组实测):
 *
 * | 请求 family | 请求 style | 回读 family | 实际 |
 * |---|---|---|---|
 * | `SourceHanSansCN_family` | `SourceHanSansCN-Bold` | `SourceHanSansCN` | 解析成功 |
 * | `SourceHanSansCN` | `Bold` | `SourceHanSansCN` | 解析成功 |
 * | `SourceHanSansCN_family` | `Bold`(简称) | `SourceHanSansCN_family` | **未解析** |
 * | `NoSuchFontXYZ_family` | `NoSuchFontXYZ-Bold` | 被换成别的字面 | **未解析** |
 *
 * 即:请求带 `_family` 却回读**仍带** `_family` ⇒ 没被解析(这正是「style 写成简称」
 * 的失败形态);回读的族与请求不是同一个族 ⇒ 整族回退。反之放行 —— 判不出来时
 * **宁可漏报**(family 不带 `_family` 的少数族无法用这个信号)。
 *
 * @returns null = 本次字形请求成立;否则给一句「为什么没成立」
 * (修法文案由 `dicts/unapplied-prop.ts` 提供,两条写路径共用)
 */
export function fontNotResolved(
  want: { family?: unknown; style?: unknown },
  got: unknown,
): string | null {
  if (typeof got !== 'object' || got === null) return null;
  const wantFamily = typeof want.family === 'string' ? want.family.trim() : '';
  if (wantFamily === '') return null;
  const gotFamily = (got as { family?: unknown }).family;
  const gotStyle = (got as { style?: unknown }).style;
  // 引擎对解析不了的组合会用 `@@` 前缀的哨兵字面(实测 style 落成 "@@Regular")
  if (typeof gotStyle === 'string' && gotStyle.startsWith('@@')) {
    return `回读的字型是哨兵值「${gotStyle}」,引擎没有解析这个 family/style`;
  }
  if (fontFamilyKey(gotFamily) !== fontFamilyKey(wantFamily)) {
    return `回读的族是「${String(gotFamily)}」,与请求的「${wantFamily}」不同(整族回退)`;
  }
  const isListForm = (v: unknown): boolean =>
    typeof v === 'string' && v.trim().endsWith('_family');
  if (isListForm(wantFamily) && isListForm(gotFamily)) {
    return `回读仍是清单形态「${String(gotFamily)}」,说明该 family/style 组合没被解析`;
  }
  return null;
}

/** 容器布局方向三态(各文件不再各写一份字面量联合) */
export type LayoutMode = 'NONE' | 'HORIZONTAL' | 'VERTICAL';

/**
 * 给**已经有子节点**的容器压尺寸:优先走不施加约束的重载,别让子节点被等比缩放。
 *
 * 为什么单开一个函数:`resize()` 在 Figma / jsDesign 上都会**递归施加 constraints**
 * (Figma 官方注释原话:*"Since this function applies constraints recursively … use
 * `resizeWithoutConstraints` if you don't need to apply constraints"*),而本仓的创建路径
 * 收尾动作恰好是「子节点插完再压尺寸」(`core/component.ts`、`core/buildNode.ts` 的
 * settle、`core/nodes.ts` 的组框贴合)。于是子节点的默认约束值成了**平台默认值的赌注**:
 *
 * | 平台 | 容器子节点默认约束 | resize 后果 |
 * |---|---|---|
 * | jsDesign | `SCALE` | **子节点按 (w/oldW, h/oldH) 各轴独立缩放** |
 * | Figma | `MIN` | 不动 |
 * | MasterGo | `MIN` | 不动(且无 `resizeWithoutConstraints` 重载) |
 *
 * 真机实测(即时设计,2026-10-14):`jsd_create_component{width:375,height:44,children:[4 个]}` ——
 * 组件壳初始 100×100,收尾 resize 把子节点整体乘 (3.75, 0.44):`时间` 由 (24,14) 变成 (90,6)、
 * `信号` 由 287 变成 1076(x≥287 的全部飞出 375 边界被 `clipsContent` 裁掉),导图里「只剩第一个
 * 子件」。同一份调用在 Figma/MG 上正常,是**只赌了平台默认值**才没暴露(见 0044)。
 *
 * 调用约定:只有「容器尺寸是调用方给的结论、子节点坐标也是调用方给的结论」时才用它 ——
 * 即创建路径与组框贴合。**用户驱动的改尺寸语义**(`jsd_resize_node`)保持 `resize()`,
 * 那里「按约束缩放子节点」可能正是调用方想要的,不在本函数职责内。
 *
 * @returns 实际走的哪条路:`'withoutConstraints'` 正常;`'constraints'` = 本平台无此重载
 * (MasterGo),已回退 —— 调用方若明知子节点带 SCALE 约束,应点名而不是静默接受。
 */
export function resizeContainer(
  node: object,
  width: number,
  height: number,
): 'withoutConstraints' | 'constraints' {
  const target = node as {
    resize?: (w: number, h: number) => void;
    resizeWithoutConstraints?: (w: number, h: number) => void;
  };
  if (typeof target.resizeWithoutConstraints === 'function') {
    target.resizeWithoutConstraints(width, height);
    return 'withoutConstraints';
  }
  if (typeof target.resize === 'function') {
    target.resize(width, height);
  }
  return 'constraints';
}

/**
 * 写 `layoutMode` 并**回读校验**(与既有的布局回读补丁同族:布局属性写完不能假定它还在)。
 *
 * 实测:引擎在布局重算之后会回写容器方向 —— 出现「显式传 `HORIZONTAL`、回读却是
 * `VERTICAL`」,子节点于是按垂直方向排布、全叠在同一点(两个导航按钮叠在 (16,8),
 * 渲染上只看得见一个,极易误判成样式或 z-order 问题)。
 * 触发点不确定(切方向 / 改尺寸 / 往 auto-layout 容器插子节点都可能命中),所以不赌
 * 是哪一次写丢了:统一「写 → 回读 → 不一致再压一次」。
 *
 * @returns 最终是否与 `expected` 一致。`false` = 压不住,调用方必须点名
 * (进 `warnings` 或报错),不允许「回显成功实则没生效」。
 */
export function ensureLayoutMode(node: object, expected: LayoutMode): boolean {
  const target = node as { layoutMode?: LayoutMode };
  if (!('layoutMode' in target)) return true;
  // 引擎 setter 本身会抛(真机 2026-12-09:in set_layoutMode: Cannot read properties
  // of null (reading 'parentKey'/'type'))。本函数的契约是「压不住返回 false」,
  // 不能让引擎错误冒泡成整次调用的 engine_error(dec 0007:调用方按返回值点名)。
  try {
    if (target.layoutMode !== expected) target.layoutMode = expected;
    return target.layoutMode === expected;
  } catch {
    return false;
  }
}

export interface CollectTargetsOptions {
  /**
   * recursive=true 时是否连目标节点自身一起改,默认 false。
   * 历史行为是「自身 + 全部后代」,照字面理解「子树/后代」的调用方会中招:
   * 给 12 个图标 FRAME 传 recursive 刷描边,容器自己也被套上 strokeWeight:1 的
   * 矩形框(渲染成「每个图标一个方框」)。现在默认只作用于后代,要连自身一起改
   * 必须显式传 true。
   */
  includeSelf?: boolean;
}

export function collectTargets(
  base: readonly NodeSkeleton[],
  matchName: string | undefined,
  recursive: boolean,
  out: NodeSkeleton[] = [],
  options: CollectTargetsOptions = {},
): NodeSkeleton[] {
  for (const node of base) {
    const children = 'children' in node ? (node.children ?? []) : null;
    // 叶子节点(无子节点)例外:此时「自身」就是整棵子树,跳过会让 recursive 变成
    // 空操作,调用方的合理请求会被回一句「没有命中」。
    const includeSelf =
      !recursive ||
      options.includeSelf === true ||
      (children?.length ?? 0) === 0;
    if (includeSelf && (matchName == null || node.name === matchName)) {
      out.push(node);
    }
    if (recursive && children != null) {
      collectTargets(children, matchName, recursive, out, options);
    }
  }
  return out;
}
