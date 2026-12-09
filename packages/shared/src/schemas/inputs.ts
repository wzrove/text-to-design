import { z } from 'zod';
import { FONT_PAGE_MAX } from '../dicts/font';
import { NODE_TYPES, OBSERVED_NODE_TYPES } from '../dicts/node-type';
import { SEARCH_SCOPES } from '../dicts/search-scope';
import { paddingSchema } from './base';
import { componentPropertyInputSchema } from './platform';

/** Figma 独有的只读类型,单独拼串,免得把 34 类一次糊在描述里 */
const READ_ONLY_TYPES = OBSERVED_NODE_TYPES.slice(NODE_TYPES.length).join('/');

export const findSchema = z.object({
  ids: z.array(z.string()).optional().describe('schema.inputs.ids'),
  name: z.string().optional().describe('schema.inputs.name'),
  type: z
    .string()
    .optional()
    .describe(
      `节点类型过滤,支持:${NODE_TYPES.join('/')};Figma 下还可按画布里本来就有的只读类型筛(${READ_ONLY_TYPES}),这些类型能读不能建`,
    ),
  scope: z
    .enum(SEARCH_SCOPES)
    .optional()
    .describe(
      "查找范围:'page'=当前页(缺省)|'document'=跨页全文档(触发全量加载,大文档有一次性成本,结果 note 点名)。⚠ 读不到非当前页的平台(即时设计/MasterGo)会自动退回当前页并在 note 点名 —— 结果只含当前页,不是全文档",
    ),
  recursive: z.boolean().optional().describe('schema.inputs.recursive'),
  depth: z.number().optional().describe('schema.inputs.depth'),
});

// 组件/实例操作 op 全集(与 manageComponentsSchema 的 op 枚举保持同步),
// 用于把误投到 jsd_manage_nodes 的组件操作在报错里指路到 jsd_manage_components
const COMPONENT_OPS = [
  'create_component',
  'create_instance',
  'detach_instance',
  'import_component',
  'swap_component',
  'set_instance_properties',
  'combine_as_variants',
  'copy_overrides',
  'apply_overrides',
  'sync_overrides',
];

/**
 * 节点结构操作入参:扁平结构 + 运行时按 op 精查(与 manageComponentsSchema 同范式)。
 * 不用 discriminatedUnion 生成 oneOf——根级 oneOf 有两个问题:
 * 1) 调用方漏传 op 时,JSON-Schema 校验把每个分支的缺失字段全列一遍(oneOf 复读机式报错);
 * 2) 部分客户端对「根级 oneOf 工具」的出参序列化存在缺陷,实参会在到达服务端前被丢弃
 *    (实测 7/7 复现,扁平对象工具无此现象)。扁平化后两点同时规避。
 */
export const manageNodesSchema = z
  .object({
    op: z
      .enum(
        [
          'select',
          'remove',
          'clone',
          'group',
          'ungroup',
          'flatten',
          'outline_stroke',
          'reparent',
          'repair',
        ],
        {
          error: (iss) => {
            const raw: unknown = (iss as { input?: unknown }).input;
            const v = typeof raw === 'string' ? raw : '';
            return COMPONENT_OPS.includes(v)
              ? `"${v}" 是组件/实例操作,应使用 jsd_manage_components;本工具仅支持:select|remove|clone|group|ungroup|flatten|outline_stroke|reparent|repair`
              : `无效 op${v === '' ? '(缺省)' : ` "${v}"`},本工具支持:select|remove|clone|group|ungroup|flatten|outline_stroke|reparent|repair(组件/实例操作在 jsd_manage_components)`;
          },
        },
      )
      .describe(
        '节点结构操作类型:select 设当前选中 | remove 删除(matchName 可再过滤) | clone 复制(右下偏移) | group 编组(可带 layoutMode/itemSpacing/padding* 参数) | ungroup 解组 | flatten 合并为矢量(至少 2 节点) | outline_stroke 描边转轮廓 | reparent 移到 parentId 下(缺省当前选中第一个) | repair 清理已损坏节点',
      ),
    ids: z
      .array(z.string())
      .optional()
      .describe(
        '节点 id 列表;除 remove/repair 外全部 op 必填(remove 缺省用当前选中)',
      ),
    matchName: z
      .string()
      .optional()
      .describe(
        '仅 remove:在 ids(或当前选中)范围内,仅删除 name 精确匹配的节点',
      ),
    name: z.string().optional().describe('schema.inputs.name2'),
    layoutMode: z
      .enum(['NONE', 'HORIZONTAL', 'VERTICAL'])
      .optional()
      .describe(
        '仅 group。自动布局方向:NONE=纯归组,子节点仅叠加,HORIZONTAL=水平排列,VERTICAL=垂直排列',
      ),
    itemSpacing: z
      .number()
      .optional()
      .describe(
        '仅 group。自动布局项间距(px);primaryAxisAlignItems=SPACE_BETWEEN 时该项被忽略(子项均匀分布)',
      ),
    paddingTop: paddingSchema.optional().describe('schema.inputs.paddingTop'),
    paddingRight: paddingSchema
      .optional()
      .describe('schema.inputs.paddingRight'),
    paddingBottom: paddingSchema
      .optional()
      .describe('schema.inputs.paddingBottom'),
    paddingLeft: paddingSchema.optional().describe('schema.inputs.paddingLeft'),
    primaryAxisSizingMode: z
      .enum(['FIXED', 'AUTO'])
      .optional()
      .describe('schema.inputs.primaryAxisSizingMode'),
    counterAxisSizingMode: z
      .enum(['FIXED', 'AUTO'])
      .optional()
      .describe('schema.inputs.counterAxisSizingMode'),
    primaryAxisAlignItems: z
      .enum(['MIN', 'MAX', 'CENTER', 'SPACE_BETWEEN'])
      .optional()
      .describe(
        '仅 group。主轴对齐:MIN|MAX|CENTER|SPACE_BETWEEN;设为 SPACE_BETWEEN 时 itemSpacing 被忽略(子项均匀分布)',
      ),
    counterAxisAlignItems: z
      .enum(['MIN', 'MAX', 'CENTER'])
      .optional()
      .describe('schema.inputs.counterAxisAlignItems'),
    parentId: z
      .string()
      .optional()
      .describe(
        '仅 reparent:目标父节点 id,缺省用当前选中第一个节点。跨父级移动保持节点绝对位置(内部自动换算成新父下的 x/y),无需手动修正;移入 auto-layout 容器时位置由布局接管',
      ),
    index: z
      .number()
      .optional()
      .describe(
        '仅 reparent:插入位置 = children 下标(0 = 最底层,末位 = 最上层,即序列化里的 z);缺省追加到末尾(最上层)。节点已在该父级下时用它调层序;auto-layout 容器同样支持',
      ),
  })
  .superRefine((v, ctx) => {
    const missing = (field: string): void => {
      ctx.addIssue({
        code: 'custom',
        path: [field],
        message: `op=${v.op} 缺少必填字段 ${field}`,
      });
    };
    const hasIds =
      Array.isArray(v.ids) &&
      v.ids.length > 0 &&
      v.ids.every((x) => typeof x === 'string');
    switch (v.op) {
      case 'select':
      case 'clone':
      case 'group':
      case 'ungroup':
      case 'flatten':
      case 'outline_stroke':
      case 'reparent':
        if (!hasIds) missing('ids');
        break;
      case 'remove':
      case 'repair':
        break;
    }
    if (
      v.op === 'flatten' &&
      hasIds &&
      Array.isArray(v.ids) &&
      v.ids.length < 2
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['ids'],
        message: 'op=flatten 至少需要 2 个节点 id',
      });
    }
  });

/**
 * 组件操作入参:扁平结构 + 运行时按 op 精查。
 * 不用 discriminatedUnion 生成 oneOf——调用方漏传 op 时,JSON-Schema 校验会把
 * 每个分支的缺失字段全列一遍(oneOf 复读机式报错);扁平化后缺 op 只有一行错,
 * op 合法但缺字段时由 superRefine 给出中文定位。
 */
export const manageComponentsSchema = z
  .object({
    op: z
      .enum([
        'create_component',
        'create_instance',
        'detach_instance',
        'import_component',
        'swap_component',
        'set_instance_properties',
        'combine_as_variants',
        'copy_overrides',
        'apply_overrides',
        'sync_overrides',
      ])
      .describe(
        '组件操作类型;注意 combine_as_variants/detach_instance 在当前即时设计引擎有内部崩溃,已内置多姿势/副本兜底,仍失败时详见 jsd_manage_components 工具描述',
      ),
    ids: z
      .array(z.string())
      .optional()
      .describe(
        '节点 id 列表;除 import_component 外全部 op 必填(create_component 为要固化的节点,其余为实例/组件节点)',
      ),
    name: z
      .string()
      .optional()
      .describe(
        '名称;create_component/import_component/combine_as_variants 可选',
      ),
    key: z.string().optional().describe('schema.inputs.key'),
    componentId: z.string().optional().describe('schema.inputs.componentId'),
    properties: z
      .record(z.string(), componentPropertyInputSchema)
      .optional()
      .describe(
        '属性名→值:变体属性传字符串(如 {"状态":"禁用"}),布尔属性传布尔,需要显式类型或换绑候选时传 {"type":"INSTANCE_SWAP","value":"1:2"}(仅 set_instance_properties 必填);属性名从 jsd_find/jsd_get_selection 返回的 variantProperties(变体)与 componentProperties(布尔/文本/换绑)里取,必须完全匹配',
      ),
    sourceId: z
      .string()
      .optional()
      .describe(
        '源实例(INSTANCE)节点 id;copy_overrides/apply_overrides/sync_overrides 必填',
      ),
    swapToSource: z
      .boolean()
      .optional()
      .describe(
        '套用时是否把目标实例 swap 成源组件,默认 false(swap 会丢失目标既有覆盖,需显式开启)',
      ),
  })
  .superRefine((v, ctx) => {
    const missing = (field: string): void => {
      ctx.addIssue({
        code: 'custom',
        path: [field],
        message: `op=${v.op} 缺少必填字段 ${field}`,
      });
    };
    const hasIds =
      Array.isArray(v.ids) &&
      v.ids.length > 0 &&
      v.ids.every((x) => typeof x === 'string');
    switch (v.op) {
      case 'create_component':
      case 'create_instance':
      case 'detach_instance':
      case 'swap_component':
      case 'set_instance_properties':
      case 'combine_as_variants':
        if (!hasIds) missing('ids');
        break;
      case 'import_component':
        if (typeof v.key !== 'string' || v.key.length === 0) missing('key');
        break;
      case 'copy_overrides':
        if (typeof v.sourceId !== 'string' || v.sourceId.length === 0)
          missing('sourceId');
        break;
      case 'apply_overrides':
        if (!hasIds) missing('ids');
        if (typeof v.sourceId !== 'string' || v.sourceId.length === 0)
          missing('sourceId');
        break;
      case 'sync_overrides':
        if (!hasIds) missing('ids');
        if (typeof v.sourceId !== 'string' || v.sourceId.length === 0)
          missing('sourceId');
        break;
    }
    if (v.op === 'swap_component' && typeof v.componentId !== 'string') {
      missing('componentId');
    }
    if (
      v.op === 'set_instance_properties' &&
      (v.properties == null || typeof v.properties !== 'object')
    ) {
      missing('properties');
    }
  });

/**
 * 单数 `id` → 复数 `ids` 的机械换算。
 *
 * 实测调用方会把「导出一个节点」写成 `{ id: "1:2" }`:描述里只防了 `nodeId`,
 * 而真正会犯的是 `id`(见 error_reports 里 jsd_export 的 invalid_args 记录)。
 * 一个节点 = 长度 1 的数组是无歧义的,**不涉及语义取舍**,所以在校验前直接归一化,
 * 而不是继续靠描述文字劝。原字段名与描述一律保留,老调用方不受影响。
 */
function normalizeExportIds(value: unknown): unknown {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) {
    return value;
  }
  const o = { ...(value as Record<string, unknown>) };
  // 两者都给了:以 ids 为准并保留 id,让 .strict() 照常点名它越界 —— 不静默二选一
  if (o.ids == null && o.id !== undefined) {
    o.ids = Array.isArray(o.id) ? o.id : [o.id];
    delete o.id;
  }
  return o;
}

export const exportSchema = z.preprocess(
  normalizeExportIds,
  z
    .object({
      ids: z
        .array(z.string())
        .min(1)
        .describe(
          '必填。要导出的节点 id 列表(数组);只导一个节点也要写成数组,如 ["123:456"]。字段名是 ids,不是 nodeId。',
        ),
      format: z
        .enum(['PNG', 'JPG', 'SVG', 'PDF'])
        .optional()
        .describe('schema.inputs.format'),
      scale: z.number().optional().describe('schema.inputs.scale'),
      savePath: z.string().optional().describe('schema.inputs.savePath'),
      includeDataUrl: z
        .boolean()
        .optional()
        .describe('schema.inputs.includeDataUrl'),
    })
    .strict(),
);

/**
 * 字体清单入参:按家族名过滤 + 分页。
 *
 * 为什么不回整表(默认):字体库随平台差一个量级,MasterGo 实测约 1900 族 / 322 KB,
 * 整表必然撑爆上下文。默认只回第一页,`total`/`truncated` 写清还有多少。
 */
export const listFontsSchema = z.object({
  family: z.string().optional().describe('schema.inputs.family'),
  offset: z.number().int().min(0).optional().describe('schema.inputs.offset'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(FONT_PAGE_MAX)
    .optional()
    .describe('schema.inputs.limit'),
});
/**
 * 空对象而非删掉方法:`list_styles` 的形状要留给未来加参数的位置,而**筛选参数不再有**
 * —— 0042 的单类入口与 `kinds` 是为「哪一类挂死」取证用的探针,0043 把判据换成平台
 * 能力声明后,未声明的平台一次 getter 都不调,「按类少问」不再承载任何判断。
 */
export const listStylesSchema = z.object({});
export const getPageStructureSchema = z.object({});

/** 图片填充入参:server 读本地文件,经二进制通道传给插件 */
export const fillImageSchema = z.object({
  ids: z.array(z.string()).describe('schema.inputs.ids2'),
  sourcePath: z.string().describe('schema.inputs.sourcePath'),
});
export type FillImageParams = z.infer<typeof fillImageSchema>;

/** 平台特有操作(platform_op)入参:通用通道,op 名与参数形状由 ping.platformOps 下发 */
export const platformOpParamsSchema = z.object({
  op: z
    .string()
    .describe(
      '平台特有操作名(如 figma_variables_create)。先 jsd_ping 读 platformOps 名单,照名单里的名字传,不要猜',
    ),
  params: z
    .record(z.string(), z.unknown())
    .optional()
    .describe('schema.inputs.params'),
});
export type PlatformOpParams = z.infer<typeof platformOpParamsSchema>;
