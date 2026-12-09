import { LAYOUT_PRESERVE_KEYS } from '../dicts/layout-fields';
import { CONTAINER_NODE_TYPES } from '../dicts/node-type';
import type {
  FindParams,
  FindResult,
  ObservedNodeType,
  PageStructureResult,
  SerializedNode,
  SerializedNodeType,
} from '../schemas';
import {
  canReadDocumentScope,
  ensurePagesLoaded,
  resolveNodes,
} from './access';
import { listDocumentAssets } from './assets';
import type {
  ContainerSkeleton,
  DesignHost,
  NodeSkeleton,
  PageSkeleton,
} from './host';
import type { RuntimeContext } from './runtime';
import { serializeNode, trySerialize } from './serialize';
import {
  describeValue,
  ensureLayoutMode,
  isEngineDamagedNodeError,
  type LayoutMode,
  resizeContainer,
} from './utils';

/**
 * 节点在页面坐标系里的原点(绝对坐标)。
 *
 * 平台差异:jsDesign 的 `absolutePosition` **存在但字段为 undefined**(实测读出
 * `{x:undefined,y:undefined}`),写入还会触发引擎 `set_x` 断言。因此这里:
 * 1. 优先读原生 `absolutePosition`,但**必须逐字段校验有限性**,否则 NaN 会顺着
 *    后续赋值流进引擎,报错变成难以定位的 `set_x` 断言;
 * 2. 读不到就沿父链累加 x/y 兜底(忽略旋转,覆盖无旋转的常见场景)。
 *    父级若为异常代理对象其 x/y 可能 undefined,每一步都要校验。
 *
 * 用于 reparent / groupNodes 前后对齐坐标:放置类操作一律以「页面系」为基准,
 * 不依赖引擎是否自动换算(实测同一父级会换算、深层容器不换算)。
 */
function absoluteOrigin(node: NodeSkeleton): { x: number; y: number } {
  const abs = node.absolutePosition;
  if (abs != null && Number.isFinite(abs.x) && Number.isFinite(abs.y)) {
    return { x: abs.x, y: abs.y };
  }
  let x = Number.isFinite(node.x) ? node.x : 0;
  let y = Number.isFinite(node.y) ? node.y : 0;
  let p: NodeSkeleton | null = node.parent;
  let guard = 0;
  while (p && guard < 64) {
    if (Number.isFinite(p.x)) x += p.x;
    if (Number.isFinite(p.y)) y += p.y;
    p = p.parent ?? null;
    guard += 1;
  }
  return { x, y };
}

/**
 * 目标父级必须真的能装子节点。
 *
 * 现场(2026-10-20 jsDesign):给 RECTANGLE 传 parentId,引擎只在 insertChild 里抛一句
 * `not a function` —— 既不点名是哪个参数错了,也不提示正确形状。而它恰好是搭「药丸 /
 * 标签」最自然的一步:拿 RECTANGLE 当底再平铺 TEXT(文字永远居不中),修起来只能拆了重建。
 * 这里在动手之前拦下并给出替代形状。
 *
 * 判据用**类型表**(dicts/node-type 的 CONTAINER_NODE_TYPES)而不是探测 `typeof appendChild`:
 * 引擎给所有节点都挂了同名方法,探测法在真机上恒真,等于没有前置。页面没有 type(它本来
 * 就是容器),直接放行。
 */
function assertCanParent(
  parent: NodeSkeleton | PageSkeleton,
  /** 被移动的节点:它们本来就在 parent 下时,插入合法(见下注释) */
  moving?: readonly NodeSkeleton[],
): void {
  const p = parent as unknown as { id?: string; type?: string };
  if (p.type == null) return;
  // 实例父级:成员本来就在实例里的情形放行 —— 本工具对此只调层序(reorderChild),
  // 不新增子节点,引擎允许。此前一刀切拒掉,「给实例内的子节点调 index」直接 400。
  const alreadyInside =
    moving != null &&
    moving.length > 0 &&
    moving.every((n) => n.parent?.id === p.id);
  if (p.type === 'INSTANCE') {
    if (alreadyInside) return;
    throw new Error(
      `目标父级 ${p.id ?? '?'} 是实例(INSTANCE),引擎不允许往实例里加节点 —— 先用 jsd_detach_instance 拆链接,或改用该实例的主组件作父级`,
    );
  }
  if ((CONTAINER_NODE_TYPES as readonly string[]).includes(p.type)) return;
  throw new Error(
    `目标父级 ${p.id ?? '?'}(type=${p.type})不是容器,不能容纳子节点 —— parentId 必须指向 FRAME / GROUP / COMPONENT 这类容器或页面。药丸 / 标签这类「底色 + 居中文字」请建成 FRAME(底色 + TEXT,两轴 CENTER 对齐),不要用 RECTANGLE 当底再平铺 TEXT(文字居不中,只能拆了重建)。`,
  );
}

/**
 * 容器是否开启 auto-layout。auto-layout 容器的子节点次序/坐标由布局接管:
 * 走 `insertChild` 会触发引擎布局重算路径读取子节点 layoutGrow,而插件侧节点
 * 代理在 jsDesign 上该读取会崩(实测 `get_layoutGrow: ... reading 'jsGet'`)。
 */
function isAutoLayoutContainer(node: ContainerSkeleton): boolean {
  return (
    'layoutMode' in node &&
    (node as { layoutMode?: string }).layoutMode != null &&
    (node as { layoutMode?: string }).layoutMode !== 'NONE'
  );
}

type LayoutRecord = Record<string, unknown>;

function snapshotLayout(container: ContainerSkeleton): LayoutRecord {
  const src = container as unknown as LayoutRecord;
  const snap: LayoutRecord = {};
  for (const key of LAYOUT_PRESERVE_KEYS) {
    if (src[key] != null) snap[key] = src[key];
  }
  return snap;
}

function restoreLayout(container: ContainerSkeleton, snap: LayoutRecord): void {
  const dst = container as unknown as LayoutRecord;
  for (const [key, value] of Object.entries(snap)) {
    try {
      dst[key] = value;
    } catch {
      // 单个属性恢复失败不影响其余属性:宁可少恢复一项,也不要把插入节点的操作整体回滚
    }
  }
}

/**
 * 快照写回后**再回读一遍**,不一致的重压一次。
 *
 * 实测:`layoutMode` 的 NONE ↔ 方向 往返会让引擎重进 auto-layout,这期间写回去的
 * 属性只是「回显是新值」——`primaryAxisSizingMode` 回读先显示 `FIXED`(正是我们写的
 * 那个值),再做一次布局操作就变回 `AUTO`,容器当场按内容撑开:显式 `height: 400`
 * 的容器插进一个 1px 子节点后**塌成 `height: 1`**。
 * 对照组:同一容器改走 `appendChild`(不触发这段往返)尺寸完好 —— 所以问题在
 * 「恢复写入不生效」,不在插入本身。
 */
function restoreLayoutVerified(
  container: ContainerSkeleton,
  snap: LayoutRecord,
): void {
  restoreLayout(container, snap);
  const dst = container as unknown as LayoutRecord;
  for (const [key, value] of Object.entries(snap)) {
    if (dst[key] === value) continue;
    try {
      dst[key] = value;
    } catch {}
  }
}

/** 显式定过尺寸的轴(仅该轴 sizingMode 在快照里是 FIXED 时才记,否则尊重调用方 hug) */
interface PinnedSize {
  width?: number;
  height?: number;
}

function pinnedSizeOf(
  container: ContainerSkeleton,
  snap: LayoutRecord,
  mode: LayoutMode,
): PinnedSize {
  const src = container as unknown as { width?: number; height?: number };
  const out: PinnedSize = {};
  // 主轴随方向变:VERTICAL 时主轴是高,HORIZONTAL 时主轴是宽
  const primaryIsWidth = mode === 'HORIZONTAL';
  const primaryFixed = snap.primaryAxisSizingMode === 'FIXED';
  const counterFixed = snap.counterAxisSizingMode === 'FIXED';
  const fixedWidth = primaryIsWidth ? primaryFixed : counterFixed;
  const fixedHeight = primaryIsWidth ? counterFixed : primaryFixed;
  if (
    fixedWidth &&
    typeof src.width === 'number' &&
    Number.isFinite(src.width)
  ) {
    out.width = src.width;
  }
  if (
    fixedHeight &&
    typeof src.height === 'number' &&
    Number.isFinite(src.height)
  ) {
    out.height = src.height;
  }
  return out;
}

/** 把被引擎吃掉的显式尺寸压回去(尺寸最后写,免得又被方向/尺寸模式的写入带走)。
 *  ⚠ 走 `resizeContainer`:此时子节点已在容器里,而组框的尺寸是**包围盒算出来的结论**,
 *  不能借 resize 顺手缩放子节点(jsDesign 上带 SCALE 约束的子节点会被等比乘,见 core/utils.ts)。 */
function applyPinnedSize(container: ContainerSkeleton, size: PinnedSize): void {
  if (size.width == null && size.height == null) return;
  const n = container as unknown as {
    width?: number;
    height?: number;
    resize?: (w: number, h: number) => void;
  };
  if (typeof n.resize !== 'function') return;
  const w = size.width ?? n.width;
  const h = size.height ?? n.height;
  if (typeof w !== 'number' || typeof h !== 'number') return;
  resizeContainer(n, w, h);
}

/**
 * 把节点按 index 插到 parent 下(index = children 下标 = 绘制顺序,0 = 最底层)。
 *
 * 非 auto-layout 容器直接 `insertChild`。
 * auto-layout 容器**临时**把 layoutMode 置 NONE、插好再恢复:插入本身不再是布局
 * 操作,从而绕过那条会崩的布局重算路径;恢复后引擎按新的 children 顺序重排,
 * index 因此在 auto-layout 容器上也能生效(此前只能报错)。
 * 恢复时连同布局属性一起还原(见 LAYOUT_PRESERVE_KEYS),异常一律在 finally 里恢复,
 * 不留半残状态。
 *
 * ⚠ index 必须在这里再夹一次(不能只信调用方的 `clampIndex`):跨父级移动时节点
 * 仍在**旧**父级的 children 里,目标父级的兄弟数才是上限;而节点已在该父级下时,
 * 引擎会先把它从 children 摘掉再插入 —— 那一刻兄弟数少一,index == 原长度 就会撞
 * `Cannot insert node at index greater than the number of existing siblings`
 * (error_reports 2026-11-17 的 r255)。故按「插入瞬间的兄弟数」夹取。
 */
function insertChildAt(
  parent: ContainerSkeleton,
  index: number,
  node: NodeSkeleton,
): string[] {
  const warnings: string[] = [];
  const parentLabel = `${(parent as { id?: string }).id ?? '?'}(type=${
    (parent as { type?: string }).type ?? '?'
  })`;
  if (!isAutoLayoutContainer(parent)) {
    parent.insertChild(siblingSafeIndex(parent, index, node), node);
    return warnings;
  }
  const owner = parent as ContainerSkeleton & { layoutMode?: LayoutMode };
  const mode: LayoutMode = owner.layoutMode ?? 'NONE';
  const snap = snapshotLayout(parent);
  const pinned = pinnedSizeOf(parent, snap, mode);
  let inserted = false;
  let toggled = false;
  let restoreError: unknown = null;

  const restore = (phase: string): void => {
    try {
      // 顺序要紧:方向 → 其余布局属性 → 尺寸。引擎在写方向时会把尺寸模式翻成 AUTO,
      // 尺寸放最后写才不会被它带走。
      owner.layoutMode = mode;
      restoreLayoutVerified(parent, snap);
      applyPinnedSize(parent, pinned);
    } catch (e) {
      restoreError = e;
      warnings.push(
        `容器 ${parentLabel} ${phase}后 layoutMode 无法恢复为 ${mode}: ${engineMessage(e)};容器当前布局可能停在 NONE 或异常状态,请用 jsd_set_layout 重新声明;仍失败则复制重建或用 jsd_repair_nodes`,
      );
    }
  };

  try {
    owner.layoutMode = 'NONE';
    toggled = true;
    parent.insertChild(siblingSafeIndex(parent, index, node), node);
    inserted = true;
  } catch (toggleError) {
    // 引擎可能「已经插进去了才抛」(布局重算阶段失败):先看父级是否已变,
    // 已变就不要再插一次(重复插入会错位/重复节点)。
    const attached =
      (node as { parent?: { id?: string } }).parent?.id ===
      (parent as { id?: string }).id;
    if (attached) {
      inserted = true;
      warnings.push(
        `容器 ${parentLabel} 插入在引擎内部收尾时报「${engineMessage(
          toggleError,
        )}」,但节点已挂到父级;请用 jsd_find 复核层序,必要时 jsd_set_layout 重设布局`,
      );
    } else {
      // 顺带解释:可能是「关布局」本身失败,也可能关成功后 insertChild 失败。
      // 两种情况都退一步走不关布局的直接插入,并保留原始错误做点名。
      try {
        parent.insertChild(siblingSafeIndex(parent, index, node), node);
        inserted = true;
        warnings.push(
          `容器 ${parentLabel} 的插入首次失败(${engineMessage(
            toggleError,
          )});已改用直接 insertChild 重试成功。层序/尺寸可能受布局接管影响,需要时用 jsd_set_layout 调整`,
        );
      } catch (insertError) {
        // 两次都失败时父级可能已被首步置成 NONE:尽力恢复,别把容器留在关布局状态
        if (toggled) {
          try {
            owner.layoutMode = mode;
            restoreLayoutVerified(parent, snap);
            applyPinnedSize(parent, pinned);
          } catch {
            // 恢复失败会随下面的 throw 一并暴露给调用方
          }
        }
        throw new Error(
          `插入节点 ${node.id} 到 ${parentLabel} 失败:首次报「${engineMessage(
            toggleError,
          )}」,直接插入又报「${engineMessage(
            insertError,
          )}」。请用 jsd_set_layout 把父容器设为 NONE 后重试,或复制重建 / jsd_repair_nodes`,
        );
      }
    }
  }
  if (inserted && toggled) restore('插入');
  // 方向最后回读校验:写方向会翻 sizing,所以它排在尺寸之后。这一次校验**真的**
  // 重写了方向时,属性与尺寸可能又被这记写入带走,再补一遍。
  if (inserted && readLayoutModeSafe(parent as NodeSkeleton) !== mode) {
    if (!ensureLayoutMode(parent, mode)) {
      warnings.push(
        `容器 ${parentLabel} 插入后 layoutMode 压不回 ${mode}(引擎内部布局记录异常);请用 jsd_set_layout 重新声明`,
      );
    }
    try {
      restoreLayoutVerified(parent, snap);
      applyPinnedSize(parent, pinned);
    } catch (e) {
      warnings.push(
        `容器 ${parentLabel} 布局属性还原失败: ${engineMessage(
          e,
        )};请用 jsd_find 复核尺寸与方向`,
      );
    }
  }
  if (restoreError != null && inserted) {
    // 插入已成功,收尾失败不能反向判整次调用失败(调用方按 warnings 点名,dec 0007)
    return warnings;
  }
  return warnings;
}

/** 引擎抛错 → 可读文本(错误对象之外的 throw 也兜住) */
function engineMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** 警告文案里回读 layoutMode:引擎 getter 本身可能抛,不能让它把报错流程再打断 */
function readLayoutModeSafe(node: NodeSkeleton): string {
  try {
    const value = (node as { layoutMode?: unknown }).layoutMode;
    if (typeof value === 'string') return value;
    return value == null ? 'undefined' : describeValue(value);
  } catch {
    return '未知(getter 抛错)';
  }
}

/**
 * 单节点序列化:引擎 getter 抛时降级成最小摘要,而不是让整次查找失败。
 *
 * 触发场景(Figma 真机 2026-09-24):文档里存在「带错误的组件集」,读它的
 * `variantProperties` 会抛 `Component set for node has existing errors`。
 * `serialize.ts` 已对该字段加了 try,但**其它引擎 getter 同样可能抛**(平台在
 * 节点处于错误状态时会),故这里再兜一层:坏节点回最小摘要(id / name / type),
 * 好节点照常全量 —— 调用方至少还能认节点、继续排查。
 */
function minimalOrFull(node: NodeSkeleton, depth: number): SerializedNode {
  try {
    return serializeNode(node, depth);
  } catch {
    try {
      return {
        id: node.id,
        name: node.name,
        type: node.type as SerializedNodeType,
        x: typeof node.x === 'number' ? Math.round(node.x) : 0,
        y: typeof node.y === 'number' ? Math.round(node.y) : 0,
      };
    } catch {
      return {
        id: '',
        name: '',
        type: 'UNKNOWN' as SerializedNodeType,
        x: 0,
        y: 0,
      };
    }
  }
}

/** findAll 不可用时的兜底遍历:子节点 getter 抛的节点只丢它自己,不连带整次查找 */
function walkChildren(node: NodeSkeleton): NodeSkeleton[] {
  const out: NodeSkeleton[] = [];
  let kids: readonly NodeSkeleton[] = [];
  try {
    kids = node.children ?? [];
  } catch {
    return out;
  }
  for (const child of kids) {
    out.push(child);
    out.push(...walkChildren(child));
  }
  return out;
}

export async function findNodes(
  host: DesignHost,
  ctx: RuntimeContext,
  params: FindParams,
): Promise<FindResult> {
  let nodes: NodeSkeleton[];
  // document 范围是否真的执行了全量加载(0011 批次 5:成本标注的事实来源)
  let pagesLoaded = false;
  /** scope=document 被退回当前页(本平台读不到非当前页,0039 修订) */
  let scopedToCurrentPage = false;

  if (params.ids != null && params.ids.length > 0) {
    nodes = await resolveNodes(host, params.ids, ctx);
  } else {
    // 0039 修订:跨页读的前提是平台声明了 `documentScopeRead`,判据在**调用前**。
    // 未声明的平台(即时设计 / MG)在这里退回当前页 —— 不是「不支持这个参数」,
    // 而是「只搜得到当前页」,由 note 点名;门控(ensurePagesLoaded)也一并跳过:
    // 即时设计的运行时有 `loadAllPagesAsync` 且永不返回,await 它就是挂死。
    scopedToCurrentPage =
      params.scope === 'document' && !canReadDocumentScope(ctx);
    if (params.scope === 'document' && !scopedToCurrentPage) {
      // 范围门控(0011 批次 5):document 范围先全量加载再跨页遍历;
      // dynamic-page 下不加载就读其他页的 children 会拿到空集。
      pagesLoaded = await ensurePagesLoaded(host);
    }
    const pages =
      params.scope === 'document' && !scopedToCurrentPage
        ? host.root.children
        : [host.currentPage];
    const collect = (page: PageSkeleton): NodeSkeleton[] => {
      try {
        if (params.type != null) {
          // 类型名由调用方给(读路径全表):本仓建模的 14 类 + Figma 独有只读类型都能筛,
          // 未知类型名由引擎返回空集,不必在此拦
          return page.findAllWithCriteria({
            types: [params.type as ObservedNodeType],
          });
        }
        return page.findAll();
      } catch {
        // 引擎的 findAll 会因**文档里任何一个坏节点**整体抛(实测 Figma:残留一个出错的
        // 组件集 → `in findAll: The node with id "…" does not exist`,整页一个节点都拿不到,
        // 连「查出来再删掉它」这条路都断了)。退化成自己走 children:坏节点只丢它自己。
        const all = walkChildren(page as unknown as NodeSkeleton);
        return params.type == null
          ? all
          : all.filter((n) => {
              try {
                return n.type === params.type;
              } catch {
                return false;
              }
            });
      }
    };
    nodes = pages.flatMap(collect);
  }

  const name = params.name;
  if (name != null) {
    nodes = nodes.filter((n) => n.name.includes(name));
  }
  const scoped = params.scope === 'document' && params.ids == null;
  const notes: string[] = [];
  if (scoped && pagesLoaded) {
    notes.push(
      '本次为全文档查找:已执行一次全量页加载(dynamic-page 下有一次性成本),再次调用不再重复加载',
    );
  }
  if (scopedToCurrentPage) {
    notes.push(
      '本平台读不到非当前页(触碰即挂死),scope=document 已退回当前页:结果只含当前页的内容',
    );
  }
  return {
    // 逐节点序列化**必须各带保护**:引擎 getter 会因节点自身状态抛(实测 Figma:
    // 文档里存在「带错误的组件集」时 `get_variantProperties` 抛),一个坏节点会让
    // 整次查找变成工具级报错 —— 调用方连其它好节点都拿不到。故单节点失败时降级
    // 成最小摘要(id / name / type),其余节点照常回传。
    nodes: nodes.slice(0, 100).map((n) => minimalOrFull(n, params.depth ?? 1)),
    total: nodes.length,
    ...(scoped ? { scope: 'document' as const } : {}),
    ...(notes.length > 0 ? { note: notes.join(';') } : {}),
  };
}

/** 节点是否位于当前页:沿父链找到所属页;测试 mock 未挂 parent 时 fail-open */
function isOnCurrentPage(node: NodeSkeleton, page: PageSkeleton): boolean {
  const pageId = (page as { id?: unknown }).id;
  let p: unknown = node.parent;
  let guard = 0;
  while (p != null && guard < 64) {
    if (p === page) return true;
    const rec = p as { id?: unknown; type?: unknown; parent?: unknown };
    if (rec.type == null || rec.type === 'PAGE') {
      if (typeof pageId === 'string' && typeof rec.id === 'string') {
        return rec.id === pageId;
      }
      return false;
    }
    p = rec.parent;
    guard += 1;
  }
  return true;
}

export async function setSelection(
  host: DesignHost,
  ctx: RuntimeContext,
  ids: string[],
): Promise<{ selected: string[]; warnings?: string[] }> {
  const nodes = await resolveNodes(host, ids, ctx);
  if (nodes.length === 0) {
    throw new Error('没有找到要选中的节点');
  }
  const onPage: NodeSkeleton[] = [];
  const offPage: NodeSkeleton[] = [];
  for (const n of nodes) {
    if (isOnCurrentPage(n, host.currentPage)) onPage.push(n);
    else offPage.push(n);
  }
  if (onPage.length === 0) {
    throw new Error(
      `节点 ${offPage.map((n) => n.id).join(', ')} 不在当前页「${host.currentPage.name}」中,无法设为当前页选中;请先在设计客户端切到目标页面,或用 jsd_find 确认当前页节点 id`,
    );
  }
  host.currentPage.selection = onPage;
  // 参考实现(set_selections)同步滚动视口,让「看一眼选中」时画面切过去
  host.viewport.scrollAndZoomIntoView(onPage);
  return {
    selected: onPage.map((n) => n.id),
    ...(offPage.length > 0
      ? {
          warnings: [
            `已跳过不在当前页「${host.currentPage.name}」的节点: ${offPage.map((n) => n.id).join(', ')}`,
          ],
        }
      : {}),
  };
}

/**
 * 顶层节点的几何摘要:只读本函数回传的那几个字段(0039)。
 *
 * 不能再走 `trySerialize(node, 0)`:depth 只挡子节点递归,`serializeNode` 对**每个**
 * 节点照样读 fills/strokes/effects/layoutGrids/boundVariables/children 等几十处引擎
 * 属性,还会为 z 回查一次父级 children(`childIndexOf` 逐兄弟比 id)。后者在页面顶层
 * 是 O(n²) 次跨边界属性读 —— 实测症状是 `jsd_get_page` 直接顶穿 UI 侧 25s 转发超时
 * (`ok=false error=forward_timeout`),而它自称「轻量摘要」。
 *
 * 字段集由 0039 定死:id/name/type/width/height/x/y,共 7 次跨边界读/节点 ——
 * 与原来的四十几次比降了一个量级,这是顶穿预算的那个量级差。`type` 值这 1 次读
 * (用户口径要求保留,用来一眼看出顶层是容器还是文本)。
 * 删掉的两项各有去处:`z`(顶层绘制顺序)在 0039 之后没有消费方(漂移复核只用 id/x/y);
 * `childCount` 要读 `n.children.length`,是**容器**才有的跨边界读 —— 顶层里混着叶子
 * 节点,这一读换来的是清单里多数行没有的字段。
 */
function lightTopLevel(
  n: NodeSkeleton,
): PageStructureResult['nodes'][number] | null {
  // 身份字段读即抛 = 节点已失效:跳过该节点,别让一个 stale id 把整次 get_page 打废
  // (`in get_name: The node with id "0:102" does not exist`)
  let id: string;
  let name: string;
  let type: PageStructureResult['nodes'][number]['type'];
  try {
    id = n.id;
    name = n.name;
    type = n.type as PageStructureResult['nodes'][number]['type'];
  } catch {
    return null;
  }
  const out: PageStructureResult['nodes'][number] = {
    id,
    name,
    type,
    x: 0,
    y: 0,
  };
  try {
    out.x = Math.round(n.x) || 0;
    out.y = Math.round(n.y) || 0;
  } catch {
    // 失效节点:坐标退化成 0,其余字段照常
  }
  try {
    if ('width' in n) {
      out.width = Math.round(n.width);
      out.height = Math.round(n.height);
    }
  } catch {
    // 同上:尺寸读不到就不给
  }
  return out;
}

/**
 * 页面结构总览:当前页顶层节点几何 + 设计系统资源清单(见 lightTopLevel / 0039)。
 *
 * 0011 批次 5:读取前显式门控 `loadAllPagesAsync`(幂等,重复调用不重复加载),
 * 附带文档级页面总览(pages)—— dynamic-page 下这是唯一安全的跨页读法;
 * 真正发生了全量加载时在 note 里标注成本,jsDesign 恒无 note(文档常驻)。
 *
 * 顺序不是随意的:门控必须在**任何**跨页读之前,资源清单要遍历各页找组件,
 * 故先取门控返回值(它只用于成本标注),再让资源清单复用同一次已完成的加载。
 */
export async function getPageStructure(
  host: DesignHost,
  ctx: RuntimeContext,
): Promise<PageStructureResult> {
  const {
    assets,
    failedPages,
    unavailableSurfaces,
    scopedToCurrentPage,
    pagesLoaded,
  } = await listDocumentAssets(host, ctx);
  // 页列表元数据同样要收口:读不到非当前页的平台,`pages` 也只给当前页 ——
  // 否则 `get_page` 会在这一段(而不是资源清单)再次挂到转发超时。
  const pageList = scopedToCurrentPage
    ? [host.currentPage]
    : host.root.children;
  const children = host.currentPage.children ?? [];
  const nodes: PageStructureResult['nodes'] = [];
  let staleNodes = 0;
  for (const c of children) {
    const row = lightTopLevel(c);
    if (row == null) {
      staleNodes += 1;
      continue;
    }
    nodes.push(row);
  }
  // note 是「本次读取的附加说明」通道:0011 的成本标注与 0039 的枚举降级各自成句
  const notes: string[] = [];
  if (staleNodes > 0) {
    notes.push(
      `跳过 ${staleNodes} 个失效顶层节点(读身份字段即抛,已从清单剔除)`,
    );
  }
  if (pagesLoaded) {
    notes.push(
      '本次读取前执行了一次全量页加载(dynamic-page 下有一次性成本),再次调用不再重复加载',
    );
  }
  if (failedPages.length > 0) {
    notes.push(
      `资源清单在 ${failedPages.join('、')} 页枚举失败(该页有失效节点,组件/变体集可能不全)`,
    );
  }
  if (unavailableSurfaces.length > 0) {
    // 0043:空数组有两种成因,必须区分 —— 不然「列不出来」会被当成「文档里没有」
    notes.push(
      `assets.${unavailableSurfaces.join(' / assets.')} 恒空:本平台未声明对应能力,这一面清单读不出来(不等于文档里没有)`,
    );
  }
  if (scopedToCurrentPage) {
    // 0039 修订:即时设计/MG 触碰非当前页会挂到转发超时(实测 25s),跨页一律不做
    notes.push(
      '资源清单与 pages 只覆盖当前页:本平台读不到非当前页(触碰即挂死),不等于文档只有一页',
    );
  }
  return {
    pageName: host.currentPage.name,
    nodes,
    count: nodes.length,
    assets,
    // 全量加载后各页顶层可安全读取;childCount 用 children.length(轻量,不序列化)
    pages: pageList.map((p) => ({
      name: p.name,
      childCount: p.children?.length ?? 0,
    })),
    ...(notes.length > 0 ? { note: notes.join(';') } : {}),
  };
}

/** 节点在文档树里的深度(页面 = 0);用于删除时先删孩子再删父 */
function nodeDepth(node: NodeSkeleton): number {
  let depth = 0;
  let p: unknown;
  try {
    p = (node as { parent?: unknown }).parent;
  } catch {
    return 0;
  }
  let guard = 0;
  while (p != null && guard < 64) {
    depth += 1;
    try {
      p = (p as { parent?: unknown }).parent;
    } catch {
      return depth;
    }
    guard += 1;
  }
  return depth;
}

export async function removeNodes(
  host: DesignHost,
  ctx: RuntimeContext,
  params: { ids?: string[]; matchName?: string },
): Promise<{
  removed: string[];
  warnings?: string[];
}> {
  let nodes: NodeSkeleton[];
  if (params.ids != null && params.ids.length > 0) {
    nodes = await resolveNodes(host, params.ids, ctx);
  } else {
    nodes = [...host.currentPage.selection];
  }
  if (params.matchName != null) {
    nodes = nodes.filter((n) => n.name === params.matchName);
  }
  if (nodes.length === 0) {
    // 点名请求了什么、为什么一个都没落到:调用方看到光秃秃的「没有要删除的节点」时,
    // 无法区分「id 无效」「matchName 过滤掉了」「什么都没选中」。
    if (params.ids != null && params.ids.length > 0) {
      const note =
        params.matchName != null
          ? `${params.ids.length} 个 id 里没有一个同时满足 matchName="${params.matchName}"`
          : `这 ${params.ids.length} 个 id 都没解析到节点(id 失效 / 不在当前页)`;
      throw new Error(
        `没有要删除的节点:${note}(请求 ids: ${JSON.stringify(params.ids)})。当前页${host.currentPage.selection.length} 个选中;可用 jsd_find 复核 id 是否有效`,
      );
    }
    throw new Error(
      '没有要删除的节点:既没传 ids(且未命中 matchName),当前页也没有选中任何节点。传 ids、先 jsd_select_nodes 选中,或用 matchName 按名字删',
    );
  }
  // 同一 id 重复出现在 ids 里时(线上 2026-12-07 的 26 个 id 里就有重复 0:2),
  // 第一次 remove 之后第二次必抛 `The node with id ... does not exist` —— 先去重。
  const unique: NodeSkeleton[] = [];
  const seen = new Set<string>();
  for (const n of nodes) {
    if (seen.has(n.id)) continue;
    seen.add(n.id);
    unique.push(n);
  }
  // 祖先与后代同批(嵌套选中/全选)时先删后代再删祖先:反序会撞
  // `in remove: The node with id ... does not exist`(祖先已删,后代代理失效)。
  unique.sort((a, b) => nodeDepth(b) - nodeDepth(a));
  const removed: string[] = [];
  const failed: { id: string; message: string }[] = [];
  for (const n of unique) {
    try {
      n.remove();
      removed.push(n.id);
    } catch (e) {
      failed.push({ id: n.id, message: engineMessage(e) });
    }
  }
  if (removed.length === 0 && failed.length > 0) {
    throw new Error(buildRemoveFailure(failed, params.ids));
  }
  return {
    removed,
    ...(failed.length > 0
      ? {
          warnings: [
            `以下节点未能删除(可能已随祖先移除,或引擎记录已失效;重试前先 jsd_find 复核): ${failed
              .map((f) => `${f.id}(${f.message})`)
              .join('、')}`,
          ],
        }
      : {}),
  };
}

function buildRemoveFailure(
  failed: readonly { id: string; message: string }[],
  ids: readonly string[] | undefined,
): string {
  return [
    `没有节点被删除:${failed.map((f) => `${f.id}(${f.message})`).join('、')}。`,
    ids != null ? `请求 ids: ${JSON.stringify(ids)}。` : '',
    'id 已失效/不在当前页时先用 jsd_find 复核;确属悬挂节点(读属性必崩)用 jsd_repair_nodes 清理。',
  ].join('');
}

export async function cloneNodes(
  host: DesignHost,
  ctx: RuntimeContext,
  ids: string[],
): Promise<{ created: SerializedNode[] }> {
  const nodes = await resolveNodes(host, ids, ctx);
  if (nodes.length === 0) {
    throw new Error(
      `没有找到要复制的节点(请求 ids: ${ids.length ? JSON.stringify(ids) : '无'});请先用 jsd_find 确认节点存在且 id 有效`,
    );
  }
  const page = host.currentPage;
  const created: NodeSkeleton[] = [];
  const failed: { id: string; message: string }[] = [];
  for (const n of nodes) {
    // 引擎**实际行为**:即时设计的 `clone()` 对**变体集成员**返回 undefined
    // (真机 2026-10-20:`cannot set property 'x' of undefined`),而同为 COMPONENT
    // 但独立于集合之外的克隆一切正常 —— 引擎缺陷,不能靠改调用方式绕开。
    // 逐个收错并点名可执行出口,别让整批只回一句引擎原文。
    try {
      const c = n.clone();
      if (c == null) throw new Error('clone() 返回了 undefined');
      c.x = n.x + 24;
      c.y = n.y + 24;
      page.appendChild(c);
      created.push(c);
    } catch (e) {
      failed.push({
        id: n.id,
        message: e instanceof Error ? e.message : String(e),
      });
    }
  }
  if (created.length === 0 && failed.length > 0) {
    const inSet = nodes.some((n) => n.parent?.type === 'COMPONENT_SET');
    const damaged = failed.some((f) => isEngineDamagedNodeError(f.message));
    throw new Error(
      [
        `全部节点都无法复制:${failed.map((f) => `${f.id}(${f.message})`).join(', ')}。`,
        inSet
          ? '本次涉及**组件集成员**:本引擎的 clone() 对变体集内的 COMPONENT 返回 undefined(真机实测,同结构与独立组件均正常)。可执行出口:① 复制**实例**(画布上已存在的变体实例可克隆);② 要新实例请在画布上手工拖出;③ 需要可编辑副本时先 jsd_detach_instance(本平台同样不可用时只能用画布操作)。'
          : '',
        damaged
          ? '这些节点的引擎内部记录已损坏:clone 在引擎内部读空指针。重试或再 jsd_clone_node 不会成功;jsd_repair_nodes 只清序列化失败的节点,这类节点能序列化、清不掉。可执行出口:在该平台客户端手工复制,或用 jsd_create_* 重建节点。'
          : '',
        !inSet && !damaged
          ? '本引擎的 clone 未成功。可执行出口:在该平台客户端手工复制,或改走 jsd_create_* 重建节点。'
          : '',
      ].join(''),
    );
  }
  if (created.length > 0) host.viewport.scrollAndZoomIntoView(created);
  return {
    created: created.map((n) => serializeNode(n)),
    ...(failed.length > 0
      ? {
          warnings: [
            // i18n-exempt: 随结果上行给模型,不走面板文案
            `部分节点没能复制:${failed.map((f) => `${f.id}(${f.message})`).join(', ')}`,
          ],
        }
      : {}),
  };
}

/**
 * 真正执行一次解组,返回是否成功。
 *
 * ⚠ typings 缺口(详见 host.ts):Figma 官方入口是 `PluginAPI.ungroup(node)`,
 * @figma/plugin-typings 的 GroupNode 只有 clone(),**没有**节点级 ungroup();
 * jsDesign typings 两级都没有。故按「平台级 → 节点级」探测,都不可用返回 false
 * 交上层报错 —— 绝不能静默当成功:此前写的是 `g.ungroup?.()`,在 Figma 上恒为
 * no-op,结果却回显 `ungrouped: [id]`,「回显不等于生效」同一类坑。
 */
function ungroupNode(host: DesignHost, node: NodeSkeleton): boolean {
  if (typeof host.ungroup === 'function') {
    // 契约收数组 = 引擎的实参形态(jsDesign 传单节点会直接抛
    // `First argument to ungroup() must be an array`)
    host.ungroup([node]);
    return true;
  }
  if (typeof node.ungroup === 'function') {
    node.ungroup();
    return true;
  }
  return false;
}

export async function groupNodes(
  host: DesignHost,
  ctx: RuntimeContext,
  params: {
    ids: string[];
    name?: string;
    ungroup?: boolean;
    layoutMode?: 'NONE' | 'HORIZONTAL' | 'VERTICAL';
    itemSpacing?: number;
    paddingTop?: number;
    paddingRight?: number;
    paddingBottom?: number;
    paddingLeft?: number;
    primaryAxisSizingMode?: 'FIXED' | 'AUTO';
    counterAxisSizingMode?: 'FIXED' | 'AUTO';
    primaryAxisAlignItems?: 'MIN' | 'MAX' | 'CENTER' | 'SPACE_BETWEEN';
    counterAxisAlignItems?: 'MIN' | 'MAX' | 'CENTER';
  },
): Promise<
  { created: SerializedNode; warnings?: string[] } | { ungrouped: string[] }
> {
  if (params.ungroup) {
    const nodes = await resolveNodes(host, params.ids, ctx);
    const grouped = nodes.filter(
      (n) => n.type === 'GROUP' || n.type === 'FRAME',
    );
    const ungrouped: string[] = [];
    const stuck: string[] = [];
    for (const g of grouped) {
      // 自动布局容器:关掉布局即等于解散布局,不拆容器(保留原语义)
      if (g.type === 'FRAME' && 'layoutMode' in g && g.layoutMode !== 'NONE') {
        g.layoutMode = 'NONE';
        ungrouped.push(g.id);
        continue;
      }
      if (ungroupNode(host, g)) ungrouped.push(g.id);
      else stuck.push(`${g.name}(${g.id})`);
    }
    if (stuck.length > 0) {
      throw new Error(
        [
          `解组失败:${stuck.join('、')} 仍是分组状态,子节点没有回到原父级。`,
          '原因是当前平台运行时未提供解组 API(PluginAPI.ungroup 与节点级 ungroup 都不可用,见 host.ts 的 typings 缺口说明)。',
          '可执行出口:①删掉分组容器,再用 jsd_reparent_nodes 把原来的子节点移出到目标父级(parentId 显式传,坐标不漂);',
          '②或在设计工具里手工解组后继续。',
        ].join(''),
      );
    }
    return { ungrouped };
  }
  const nodes = await resolveNodes(host, params.ids, ctx);
  if (nodes.length < 2) {
    throw new Error('分组至少需要 2 个节点');
  }

  // 记录每个节点的绝对原点与绝对包围盒。reparent(appendChild)在 Figma/jsDesign
  // 中不会自动换算坐标——子节点保留旧的相对 x/y,导致绝对位置漂移。这里先快照,
  // 归组后再用 absolutePosition 还原,实现「原地编组」。
  const absInfo = nodes.map((n) => {
    const native = n as NodeSkeleton & {
      absoluteBoundingBox?: {
        x: number;
        y: number;
        width: number;
        height: number;
      } | null;
    };
    // absoluteOrigin 内部已处理 jsDesign「absolutePosition 存在但字段为
    // undefined」的坑并校验有限性,这里直接取页面系原点。
    const pos = absoluteOrigin(n);
    const box = native.absoluteBoundingBox
      ? {
          x: native.absoluteBoundingBox.x,
          y: native.absoluteBoundingBox.y,
          width: native.absoluteBoundingBox.width,
          height: native.absoluteBoundingBox.height,
        }
      : { x: pos.x, y: pos.y, width: n.width, height: n.height };
    return { node: n, pos, box };
  });

  // 包围盒(绝对坐标):组框原点 = 左上角,尺寸 = 包围盒大小。
  // 平台差异:jsDesign 的 absolutePosition / absoluteBoundingBox 可能返回
  // undefined 或非有限值(实测写入 absolutePosition 会触发引擎 set_x 断言)。
  // 这里过滤掉无效项,全部无效时退回「沿父链累加」的相对坐标路径。
  const finite = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v);
  const validBoxes = absInfo.filter((a) => finite(a.box.x) && finite(a.box.y));
  if (validBoxes.length === 0) {
    throw new Error(
      '无法计算节点包围盒(平台未提供有效坐标),已中止分组以免产生错位容器',
    );
  }
  const minX = Math.min(...validBoxes.map((a) => a.box.x));
  const minY = Math.min(...validBoxes.map((a) => a.box.y));
  const maxX = Math.max(
    ...validBoxes.map((a) =>
      finite(a.box.width) ? a.box.x + a.box.width : a.box.x,
    ),
  );
  const maxY = Math.max(
    ...validBoxes.map((a) =>
      finite(a.box.height) ? a.box.y + a.box.height : a.box.y,
    ),
  );
  if (!finite(minX) || !finite(minY) || !finite(maxX) || !finite(maxY)) {
    throw new Error('节点包围盒含非法坐标,已中止分组');
  }

  // 目标父级:优先原地归组到第一个节点的父级(且所有节点同父);否则落到当前页。
  // 旧实现无条件 page.appendChild,把组框挂到页面根,破坏层级与绝对位置。
  const firstParent = nodes[0].parent;
  const sameParent =
    firstParent != null && nodes.every((n) => n.parent === firstParent);
  const parent: ContainerSkeleton =
    sameParent && firstParent ? firstParent : host.currentPage;

  // 建组框:透明(清掉 createFrame 默认白底)、不裁剪,避免遮挡/裁掉溢出子节点
  const frame = host.createFrame();
  frame.name = params.name ?? 'group';
  frame.fills = [];
  frame.clipsContent = false;

  // 插入到第一个被编组节点的原索引处,保持 z-order(原地),而不是追加到末尾
  const parentChildren = (parent as { children?: readonly NodeSkeleton[] })
    .children;
  const firstIndex = parentChildren
    ? parentChildren.findIndex((c) => c.id === nodes[0].id)
    : -1;
  const warnings: string[] = [];
  if (firstIndex >= 0) {
    // 走 insertChildAt:目标父级若是 auto-layout 容器,直接 insertChild 会崩,
    // 这里内部临时关掉布局插入再恢复,原索引位与 z-order 都能保住。
    warnings.push(...insertChildAt(parent, firstIndex, frame));
  } else {
    parent.appendChild(frame);
  }

  // 定位组框到包围盒原点(绝对坐标)。此时组框已在树中,absolutePosition 可写。
  // 平台差异(Figma 有 / jsDesign 实测会抛 set_x 断言):写 absolutePosition 需
  // 兜底为「相对父级」坐标赋值,不再让引擎断言冒泡成难以理解的 NaN 报错。
  const frameNative = frame as NodeSkeleton & {
    absolutePosition?: { x: number; y: number };
  };
  const parentPos = absoluteOrigin(parent as NodeSkeleton);
  const localX = minX - parentPos.x;
  const localY = minY - parentPos.y;
  let usedAbsolute = false;
  if (frameNative.absolutePosition !== undefined) {
    try {
      frameNative.absolutePosition = { x: minX, y: minY };
      usedAbsolute = true;
    } catch {
      // jsDesign 等平台不支持 absolutePosition 写入,落到相对坐标
    }
  }
  if (!usedAbsolute) {
    frame.x = localX;
    frame.y = localY;
  }

  const useLayout = params.layoutMode != null && params.layoutMode !== 'NONE';

  for (const a of absInfo) {
    frame.appendChild(a.node);
    if (!useLayout) {
      // 纯归组:还原子节点绝对位置(此时相对组框,setter 按组框原点自动换算)
      const childNative = a.node as NodeSkeleton & {
        absolutePosition?: { x: number; y: number };
      };
      let childUsedAbsolute = false;
      if (childNative.absolutePosition !== undefined) {
        try {
          childNative.absolutePosition = a.pos;
          childUsedAbsolute = true;
        } catch {
          // 不支持 absolutePosition 的平台落到相对坐标
        }
      }
      if (!childUsedAbsolute) {
        a.node.x = a.pos.x - minX;
        a.node.y = a.pos.y - minY;
      }
    }
  }

  if (useLayout) {
    // auto-layout:引擎接管子节点排布与组框尺寸,因此无需手动还原子节点坐标。
    // useLayout 已保证 layoutMode 非空且非 NONE,这里用局部变量承接以收窄类型(免非空断言)
    const layoutMode = params.layoutMode ?? 'NONE';
    frame.layoutMode = layoutMode;
    frame.itemSpacing = params.itemSpacing ?? 0;
    // 默认让组框按内容自适应尺寸(贴合子节点),除非调用方显式要求 FIXED
    frame.primaryAxisSizingMode = params.primaryAxisSizingMode ?? 'AUTO';
    frame.counterAxisSizingMode = params.counterAxisSizingMode ?? 'AUTO';
    if (params.primaryAxisAlignItems != null)
      frame.primaryAxisAlignItems = params.primaryAxisAlignItems;
    if (params.counterAxisAlignItems != null)
      frame.counterAxisAlignItems = params.counterAxisAlignItems;
    if (params.paddingTop != null) frame.paddingTop = params.paddingTop;
    if (params.paddingRight != null) frame.paddingRight = params.paddingRight;
    if (params.paddingBottom != null)
      frame.paddingBottom = params.paddingBottom;
    if (params.paddingLeft != null) frame.paddingLeft = params.paddingLeft;
  } else {
    // 纯归组:组框尺寸贴合包围盒,正好容纳所有子节点。
    // 引擎 resize 校验要求 >= 0.01(实测),同尺寸/单点节点会算出 0,
    // 这里夹到最小值避免 "Expected width to have value >= 0.01" 报错。
    // 走 resizeContainer:尺寸是包围盒算出来的结论,不能顺手缩放刚归拢进来的子节点。
    resizeContainer(
      frame,
      Math.max(maxX - minX, 0.01),
      Math.max(maxY - minY, 0.01),
    );
  }

  return {
    created: serializeNode(frame),
    ...(warnings.length > 0 ? { warnings } : {}),
  };
}

export async function flattenNodes(
  host: DesignHost,
  ctx: RuntimeContext,
  ids: string[],
): Promise<{ created: SerializedNode }> {
  const nodes = await resolveNodes(host, ids, ctx);
  if (nodes.length < 2) {
    throw new Error('flatten 至少需要 2 个节点');
  }
  const vector = host.flatten(nodes, host.currentPage);
  host.viewport.scrollAndZoomIntoView([vector]);
  return { created: serializeNode(vector) };
}

export async function outlineStrokeNodes(
  host: DesignHost,
  ctx: RuntimeContext,
  ids: string[],
): Promise<{
  created: SerializedNode[];
}> {
  const nodes = await resolveNodes(host, ids, ctx);
  if (nodes.length === 0) {
    throw new Error('没有找到要转描边的节点');
  }
  const created: NodeSkeleton[] = [];
  for (const n of nodes) {
    const v = n.outlineStroke?.();
    if (v) created.push(v);
  }
  if (created.length === 0) {
    throw new Error('所选节点没有可转换的描边');
  }
  host.viewport.scrollAndZoomIntoView(created);
  return { created: created.map((n) => serializeNode(n)) };
}

/** 解析 index(层序调整)时,候选父级里是否真的能装下这批节点 */
function canReorderInto(
  container: ContainerSkeleton,
  nodes: readonly NodeSkeleton[],
): boolean {
  const children = (container as { children?: readonly NodeSkeleton[] })
    .children;
  if (children == null) return false;
  return nodes.every((n) => children.some((c) => c.id === n.id));
}

/**
 * 目标父级不能位于任一被移动节点的子树内(含等于节点自身)。
 *
 * 把 A 移进 A 的子树会形成父子环:jsDesign 引擎不预先拒绝,在 appendChild 内
 * 沿父链换算时递归爆栈(真机 2026-12-07: in appendChild: Maximum call stack
 * size exceeded)。只沿目标父级的父链向上走一次,链上 id 与被移动节点 id 集合
 * 相交即拒绝 —— 命中者若是目标父级的祖先,它移进目标就是进入自己的子树,必然是环。
 *
 * 深度上限 64 与 absoluteOrigin / isOnCurrentPage 一致;PAGE/DOCUMENT/无 type
 * (测试骨架)为链端。必须在任何写入与引擎属性读之前调用(只读 id/type/parent)。
 * 用集合而不是逐节点判断:一批里同时含祖先与后代时,逐节点 return 会漏掉后面的
 * 环(ids=[target 的祖先, target] 时先判的那个不命中)。
 */
function assertTargetOutsideMovingSubtrees(
  parent: NodeSkeleton | PageSkeleton,
  moving: readonly NodeSkeleton[],
): void {
  if (moving.length === 0) return;
  const movingIds = new Set(moving.map((n) => n.id));
  const rawId = (parent as { id?: unknown }).id;
  const parentId = typeof rawId === 'string' ? rawId : '?';
  let p: unknown = parent;
  let guard = 0;
  while (p != null && guard < 64) {
    const rec = p as { id?: unknown; type?: unknown; parent?: unknown };
    const id = typeof rec.id === 'string' ? rec.id : null;
    if (id != null && movingIds.has(id)) {
      throw new Error(
        `不能把节点 ${id} 移入 ${parentId}:${
          id === parentId ? '目标就是节点自身' : `目标位于节点 ${id} 的子树内`
        },会形成父子环 —— 引擎在 appendChild 内沿父链换算会无限递归爆栈。请改用 ${id} 子树之外的容器作 parentId;只调整层序请在选中 ${id} 本身后只传 index`,
      );
    }
    if (rec.type == null || rec.type === 'PAGE' || rec.type === 'DOCUMENT') {
      return;
    }
    p = rec.parent;
    guard += 1;
  }
}

export async function reparentNodes(
  host: DesignHost,
  ctx: RuntimeContext,
  params: {
    ids: string[];
    parentId?: string;
    index?: number;
  },
): Promise<{
  moved: SerializedNode[];
  updated: SerializedNode[];
  warnings?: string[];
}> {
  const nodes = await resolveNodes(host, params.ids, ctx);
  if (nodes.length === 0) {
    throw new Error(
      `没有找到要移动的节点(请求 ids: ${JSON.stringify(params.ids)});可用 jsd_find 复核节点是否存在`,
    );
  }
  const selection = host.currentPage.selection;
  const movingIds = new Set(params.ids);
  // 只给 index 不给 parentId 时的语义歧义(旧实现直接把 selection[0] 当父节点用,
  // 于是「调整层序」变成了「移进当前选中的第一个节点下」):
  // - 若当前选中里含被移动节点本身(调层序的常见情形:选中一个先调它自己的 z),
  //   把第一个**不是被移动节点**的选中项当父节点;一个都没有则说明调用方要的是
  //   「在同级内调整层序」,按原父级解析;
  // - 若选中里不含被移动节点,维持旧语义:selection[0] 即目标父节点。
  const selectionHasTarget = selection.some((s) => movingIds.has(s.id));
  const firstParent = (nodes[0].parent as NodeSkeleton | null) ?? null;
  let parent: NodeSkeleton | PageSkeleton | undefined;
  if (params.parentId != null) {
    parent = (await resolveNodes(host, [params.parentId], ctx))[0];
  } else if (selectionHasTarget) {
    parent =
      selection.find((s) => !movingIds.has(s.id)) ??
      (params.index != null ? (firstParent ?? undefined) : selection[0]);
  } else {
    parent = selection[0];
  }
  // 仍解析不到时再兜一次:index + 全部节点同父 → 按原父级调层序
  if (!parent && params.index != null && firstParent) {
    if (
      nodes.every((n) => n.parent === nodes[0].parent) &&
      canReorderInto(firstParent, nodes)
    ) {
      parent = firstParent;
    }
  }
  if (!parent) {
    const got = params.parentId != null ? `parentId="${params.parentId}"` : '';
    throw new Error(
      `没有找到目标父节点${
        got ? `(${got} 不是有效节点 id,或节点已失效)` : ''
      };传 parentId 指定目标容器,或用 jsd_select_nodes 先选中父容器;只调整层序可传 index 且选中被调整节点本身`,
    );
  }
  assertCanParent(parent, nodes);
  assertTargetOutsideMovingSubtrees(parent, nodes);
  const isAutoLayout = isAutoLayoutContainer(parent);
  // 目标父级的绝对原点:reparent 后用它把子节点还原回原绝对位置。
  // 父级本身不移动,故移动前取值即可。
  const parentOrigin = absoluteOrigin(parent as NodeSkeleton);
  const inserted: { node: NodeSkeleton; index: number; target: number }[] = [];
  const layoutWarnings: string[] = [];
  const parentLabel = (parent as { id?: string }).id ?? '当前页';
  for (const n of nodes) {
    const alreadyChild = parent.id === n.parent?.id;

    // 已在目标父级下、又没要求位置:确实无需移动
    if (alreadyChild && params.index == null) continue;

    if (alreadyChild) {
      // 同父级 = 只调层序(旧实现在这里直接 continue,
      // 导致「用 reparent 调层序」静默失效)
      layoutWarnings.push(...reorderChild(host, parent, n, params.index ?? 0));
      continue;
    }

    try {
      // 移动前的绝对原点:引擎是否自动换算坐标**不稳定**
      // (实测同父级的一层容器会换算,嵌在 auto-layout 里的深层容器不换算,
      // 后者会让节点保留旧相对 x/y 而飞出画布)。这里自页面系记账,移动后统一还原。
      const origin = absoluteOrigin(n);
      // 移进 auto-layout 父级时,引擎会把**被移动节点自己**的布局属性改成父级那一套:
      // 实测(2026-10-20 jsDesign)一个 HORIZONTAL + pa=CENTER/ca=MAX 的行 FRAME 移进
      // VERTICAL 父级后,layoutMode 变 VERTICAL、primary/counterAxisAlignItems 对调 ——
      // 回包零告警、下一批再读才发现「行里的图标被竖着摞」。移前快照、移后压回。
      const layoutSnap = isAutoLayout ? snapshotLayout(n) : null;
      const layoutModeSnap = isAutoLayout
        ? ((n as { layoutMode?: LayoutMode }).layoutMode ?? null)
        : null;

      if (params.index != null) {
        // 指定插入位置:insertChildAt 在 auto-layout 父级上临时关布局再插,
        // 不再像旧实现那样把 index 静默丢掉、只往后追加。
        const target = clampIndex(parent, params.index);
        layoutWarnings.push(...insertChildAt(parent, target, n));
        inserted.push({ node: n, index: parentIndex(parent, n), target });
      } else if (isAutoLayout) {
        layoutWarnings.push(
          ...insertChildAt(parent, parent.children?.length ?? 0, n),
        );
      } else {
        parent.appendChild(n);
      }

      if (n.parent?.id !== parent.id) {
        throw new Error(`父级未变化(仍为 ${n.parent?.id ?? 'undefined'})`);
      }

      // 还原绝对位置。auto-layout 父级例外:子节点排布由布局接管,写 x/y 无效
      // 且会被引擎覆盖,交给布局即可。
      if (!isAutoLayout) {
        const x = origin.x - parentOrigin.x;
        const y = origin.y - parentOrigin.y;
        if (Number.isFinite(x)) n.x = x;
        if (Number.isFinite(y)) n.y = y;
      }

      // 压回被父级布局改写的属性(见上面 layoutSnap 的注释)。压回后**逐项回读**,
      // 压不住的写进 warnings —— 这是「回显成功实则被改」的第二处现场,不许静默。
      if (layoutSnap != null) {
        // 顺序照 insertChildAt 的教训:方向先写(写方向会连带把 sizing/对齐翻一次),
        // 再写其余布局属性,最后才是回读比对。
        if (layoutModeSnap != null) ensureLayoutMode(n, layoutModeSnap);
        restoreLayoutVerified(n, layoutSnap);
        if (layoutModeSnap != null && !ensureLayoutMode(n, layoutModeSnap)) {
          layoutWarnings.push(
            `节点 ${n.id} 移入 auto-layout 父级 ${parentLabel} 后,layoutMode 被引擎改成 ${readLayoutModeSafe(
              n,
            )}(移前 ${layoutModeSnap}),压回失败;请用 jsd_set_layout 重新声明`,
          );
        }
        const drift: string[] = [];
        for (const key of LAYOUT_PRESERVE_KEYS) {
          const want = layoutSnap[key];
          if (want == null) continue;
          const got = (n as unknown as LayoutRecord)[key];
          // 方向回压本身会再翻一次对齐/尺寸模式,故按压回失败后的实况比对
          if (got !== want)
            drift.push(
              `${key}(移前 ${describeValue(want)},现 ${describeValue(got)})`,
            );
        }
        if (drift.length > 0) {
          layoutWarnings.push(
            `节点 ${n.id} 移入 auto-layout 父级 ${parentLabel} 后,布局属性被引擎按父级重写且压不回:${drift.join('、')}。请用 jsd_set_layout 重新声明`,
          );
        }
      }
    } catch (e) {
      // 分层判定:节点是否真的落到了目标父级。已落地 = 这次移动成功、收尾失败,
      // 降级为 warning(dec 0007:点名而不是把整批判失败);未落地 = 真失败,报错。
      const landed = n.parent?.id === parent.id;
      if (!landed) {
        throw new Error(
          `节点 ${n.id} 未能移入 ${parentLabel}${
            params.parentId != null ? `(parentId=${params.parentId})` : ''
          }: ${engineMessage(e)}。写入未完成,该节点仍在原父级;可用 jsd_find 复核 ids/parentId 后重试`,
        );
      }
      layoutWarnings.push(
        `节点 ${n.id} 已移入 ${parentLabel},但收尾失败: ${engineMessage(
          e,
        )};请用 jsd_find 复核层序与布局,再用 jsd_set_layout 重新声明;反复失败先 jsd_repair_nodes`,
      );
    }
  }
  for (const it of inserted) {
    if (it.index !== it.target) {
      throw new Error(
        `节点 ${it.node.id} 插入 ${parent.id} 的位置未生效:期望 children 下标 ${it.target},实际 ${it.index}${
          isAutoLayout
            ? '(auto-layout 容器:次序由布局接管,可改用 itemSpacing / 对齐 控制)'
            : ''
        }`,
      );
    }
  }
  // 同一聚合入口(jsd_manage_nodes)下各 op 的返回键互不相同 —— reparent 回
  // moved,而 batch 里最顺手的写法是 {{步骤id.updated[0].id}}。调用方按 updated 写
  // 就报「无法解析占位符引用」,节点其实已经移好了(状态与回显不一致,整批还会被
  // stopOnError 掐断)。这里让两个键同时出现:同一份数组,习惯用哪个都能解析。
  // 单个坏节点的引擎 getter 抛错不能让整批已移动的结果失败(否则调用方看到
  // engine_error,节点其实已经移好)。坏节点降级成最小摘要,好节点照常全量。
  const moved = nodes.map((n) => minimalOrFull(n, 2));
  return {
    moved,
    updated: moved,
    // 布局属性被父级改写且压不回时才出现(见循环内的 layoutSnap 说明)
    ...(layoutWarnings.length > 0 ? { warnings: layoutWarnings } : {}),
  };
}

/** 节点在父级 children 里的实际下标;读不到返回 -1 */
function parentIndex(parent: ContainerSkeleton, node: NodeSkeleton): number {
  return (
    (parent as { children?: readonly NodeSkeleton[] }).children?.findIndex(
      (c) => c.id === node.id,
    ) ?? -1
  );
}

/**
 * 插入瞬间的合法下标。
 *
 * 引擎的约束是「index ≤ 插入时现存兄弟数」,而「现存兄弟数」要按**节点此刻是否还在
 * 该父级下**算:引擎在 insertChild 内部先摘掉已在场的节点,再按 index 插入。因此
 * 已在该父级下时上限是 `len - 1`,否则是 `len`。用统一的 len 会让 reorder 到
 * 末位(index = len)必抛 `Cannot insert node at index greater than the number of
 * existing siblings`。
 */
function siblingSafeIndex(
  parent: ContainerSkeleton,
  index: number,
  node: NodeSkeleton,
): number {
  const kids = (parent as { children?: readonly NodeSkeleton[] }).children;
  const len = kids?.length ?? 0;
  const inPlace = kids?.some((c) => c.id === node.id) === true;
  const max = inPlace ? Math.max(len - 1, 0) : len;
  return Math.min(Math.max(Math.trunc(index), 0), max);
}

/** 跨父级移动时的下标夹取:节点此刻还在别的父级下,上限就是目标 children 长度 */
function clampIndex(parent: ContainerSkeleton, index: number): number {
  const len =
    (parent as { children?: readonly NodeSkeleton[] }).children?.length ?? 0;
  return Math.min(Math.max(Math.trunc(index), 0), Math.max(len, 0));
}

/**
 * 同父级调层序。
 *
 * `index` 语义 = 目标在父节点 `children` 数组里的最终下标,
 * 而 `children` 是**绘制顺序**(下标 0 = 最底层,末位 = 最上层)。
 *
 * 两步走:
 * 1. 直接按 index 插(insertChildAt;auto-layout 容器内部临时关布局再恢复,
 *    因此 auto-layout 也走这条路,不再一上来就报错);
 * 2. 若引擎对「已是该父级子级」的节点不重排(实测 jsDesign 为 no-op,
 *    返回成功但顺序不变),兜底走「先移出到当前页 → 再按 index 插回」,
 *    这条路径已验证可行。往返后把 x/y 原样写回,同父级下坐标不变。
 *    auto-layout 容器不适用该兜底(移出即被布局摘掉),此时直接报错点名。
 */
function reorderChild(
  host: DesignHost,
  parent: NodeSkeleton,
  node: NodeSkeleton,
  index: number,
): string[] {
  const warnings: string[] = [];
  const actual = (): number => parentIndex(parent, node);
  // 期望值与插入用的是**同一把尺子**:index 的语义是最终下标,而插入时引擎先摘后插,
  // 上限是 len-1 —— 两者不一致时(调用方传 children.length)插入只会落到 len-1,
  // 却拿 clampIndex 的 len 去比对,必然误报「调整层序失败」(而顺序其实是对的)。
  const target = (): number => siblingSafeIndex(parent, index, node);

  warnings.push(...insertChildAt(parent, index, node));
  if (actual() === target()) return warnings;

  if (isAutoLayoutContainer(parent)) {
    throw new Error(
      `节点 ${node.id} 在 auto-layout 父级 ${parent.id} 下调层序未生效:期望下标 ${target()},实际 ${actual()};auto-layout 容器次序由布局接管,请改 itemSpacing / primaryAxisAlignItems,或先把 layoutMode 设为 NONE`,
    );
  }

  const { x, y } = node;
  host.currentPage.appendChild(node);
  warnings.push(...insertChildAt(parent, index, node));
  node.x = x;
  node.y = y;

  if (actual() !== target()) {
    throw new Error(
      `节点 ${node.id} 在父级 ${parent.id} 下调整层序失败:期望下标 ${target()},实际 ${actual()}`,
    );
  }
  return warnings;
}

function collectAll(node: NodeSkeleton, out: NodeSkeleton[]): void {
  out.push(node);
  if ('children' in node) {
    for (const c of node.children ?? []) {
      collectAll(c, out);
    }
  }
}

/**
 * 布局 getter 是否还能读:能序列化不代表引擎布局记录健康 —— 真机
 * 2026-12-07/08 有节点序列化正常,但 `get_layoutGrow` 读 `jsGet` 直接抛,
 * 后续任何布局重算/写入都会崩。repair 应把这些「毒节点」一并清走。
 */
function layoutGettersReadable(node: NodeSkeleton): boolean {
  try {
    if ('layoutGrow' in node) void node.layoutGrow;
    if ('layoutAlign' in node) void node.layoutAlign;
    return true;
  } catch {
    return false;
  }
}

/**
 * 清理损坏节点。
 *
 * `ids` 非空时只检查这些节点自身(与 schema/描述一致);缺省清理当前页全部。
 * 不走 resolveNodes:悬挂节点在读属性时就会崩,解析层会把它当「不存在」藏起来,
 * 这里必须逐节点 try。
 */
export function repairNodes(
  host: DesignHost,
  ids?: readonly string[],
): { cleaned: string[]; warnings?: string[] } {
  const cleaned: string[] = [];
  const warnings: string[] = [];
  const targetIds = ids != null && ids.length > 0 ? new Set(ids) : null;
  const todo: NodeSkeleton[] = [];
  for (const child of host.currentPage.children) {
    collectAll(child, todo);
  }
  let matched = 0;
  for (const node of todo) {
    let id: string | undefined;
    try {
      id = node.id;
    } catch {
      id = undefined;
    }
    if (targetIds != null) {
      if (id == null || !targetIds.has(id)) continue;
      matched += 1;
    }
    const broken = trySerialize(node, 0) === null;
    if (!broken && layoutGettersReadable(node)) continue;
    try {
      node.remove();
      if (id != null) cleaned.push(id);
    } catch (e) {
      warnings.push(
        `节点 ${id ?? '(id 读不出)'} 清理失败: ${engineMessage(
          e,
        )};可先 jsd_find 复核,或在客户端手工删除`,
      );
    }
  }
  if (targetIds != null && matched === 0) {
    warnings.push(
      `repair 的 ids ${JSON.stringify([
        ...targetIds,
      ])} 未命中当前页任何节点(可能已删除或不在当前页);要全页清理请不传 ids`,
    );
  }
  return { cleaned, ...(warnings.length > 0 ? { warnings } : {}) };
}
