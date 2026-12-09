import { readFileSync, statSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import type { McpServer } from '@modelcontextprotocol/server';
import {
  BOOLEAN_OPERATION_LIST,
  booleanOperationNodeSchema,
  type CreatableNodeType,
  createdResultSchema,
  createIconSchema,
  createSvgInputSchema,
  ellipseNodeSchema,
  frameNodeSchema,
  groupNodeSchema,
  htmlToDesignSchema,
  lineNodeSchema,
  placementSchema,
  polygonNodeSchema,
  rectangleNodeSchema,
  starNodeSchema,
  textNodeSchema,
  vectorNodeSchema,
} from 'text-to-design-shared';
import { z } from 'zod';
import type { Bridge } from '../bridge';
import { LONG_IO_TIMEOUT_MS, MAX_SVG_SOURCE_BYTES } from '../config';
import { BridgeError } from '../core/bridge-error';
import { detectUniformLayout } from '../core/layout-hint';
import type { FollowUp } from '../core/response';
import { countSemanticGroups } from '../core/structure-hint';
import type { BridgeToolDef, ToolHandle } from '../core/tool-def';
import { bridgeTool } from '../core/tool-exec';
import { htmlToSvg } from '../htmlToDesign';
import type { McpI18n } from '../i18n';
import { fetchIconifySvg, IconifyError, parseIconifyId } from '../iconify';
import {
  findIcon,
  ICON_COUNT,
  iconToSvg,
  LUCIDE_VERSION,
  suggestIcons,
} from '../icons';

/** 各节点类型的 per-type 子 schema(取 shape,type 口径按 0034 覆盖,再挂 placement)。
 *  类型只用到 .shape 重建同形 object,故只声明 shape 这一必需成员,避免 any 逃逸类型检查;
 *  子 schema 带 refine/strict 包装,不能收窄成 z.ZodObject。
 */
type PerTypeNodeSchema = { shape: Record<string, z.ZodType> };

const PER_TYPE_NODE_SCHEMA: Record<CreatableNodeType, PerTypeNodeSchema> = {
  FRAME: frameNodeSchema,
  RECTANGLE: rectangleNodeSchema,
  ELLIPSE: ellipseNodeSchema,
  LINE: lineNodeSchema,
  POLYGON: polygonNodeSchema,
  STAR: starNodeSchema,
  VECTOR: vectorNodeSchema,
  TEXT: textNodeSchema,
  GROUP: groupNodeSchema,
  BOOLEAN_OPERATION: booleanOperationNodeSchema,
};

/**
 * 单节点 per-type 入参 schema:复用该类型 executeNodeSchema 子类型的字段集合,
 * 顶层 type 改「可选但必须等于该工具固化的类型」(0034)——同一字段在 children[] 内
 * 必填、在 jsd_batch 的 args 里无约束,唯独顶层禁止,是调用方唯一看不到的一条;
 * 实测一次会话因此连撞 5 次,且模型会重写整份入参而不是删该字段。挂上可选 placement,
 * children 等 lazy 字段原样保留,strict 拒绝其余越界字段。zod4 的 .omit 不支持含
 * refine 的 object,故用 shape 重建。
 */
export function nodeCreateInputSchema(type: CreatableNodeType): z.ZodType {
  const shape: Record<string, unknown> = {
    ...PER_TYPE_NODE_SCHEMA[type].shape,
    type: z.literal(type).optional(),
  };
  return z.object({ ...shape, placement: placementSchema.optional() }).strict();
}

/** 类型 → create 工具名。与 registerCreateTools 里的 `name:` 一一对应,出错由测试守 */
const CREATE_TOOL_NAME: Record<CreatableNodeType, string> = {
  FRAME: 'jsd_create_frame',
  RECTANGLE: 'jsd_create_rectangle',
  ELLIPSE: 'jsd_create_ellipse',
  LINE: 'jsd_create_line',
  POLYGON: 'jsd_create_polygon',
  STAR: 'jsd_create_star',
  VECTOR: 'jsd_create_vector',
  TEXT: 'jsd_create_text',
  GROUP: 'jsd_create_group',
  BOOLEAN_OPERATION: 'jsd_create_boolean_operation',
};

/**
 * 字段名 → **只有**某个 create 工具接受它(加上工具名)。
 *
 * 用途:调用方把文本字段塞进椭圆入参(`characters`/`fontName`/`fontSize`)时,
 * 只说「这些字段不被接受」等于让模型自己猜该换哪个工具。这里给出归属。
 *
 * 从 PER_TYPE_NODE_SCHEMA 派生而非手抄:任何一次 schema 改动自动同步,不会漂移。
 * 一个字段被多个类型共享时**不收**(归属不唯一,说了反而误导)。
 */
export const CREATE_EXCLUSIVE_FIELDS: ReadonlyMap<
  string,
  { tool: string; type: CreatableNodeType }
> = (() => {
  const where = new Map<string, CreatableNodeType[]>();
  for (const type of Object.keys(PER_TYPE_NODE_SCHEMA) as CreatableNodeType[]) {
    for (const k of Object.keys(PER_TYPE_NODE_SCHEMA[type].shape)) {
      const list = where.get(k);
      if (list == null) where.set(k, [type]);
      else list.push(type);
    }
  }
  const out = new Map<string, { tool: string; type: CreatableNodeType }>();
  for (const [field, types] of where) {
    if (types.length !== 1) continue;
    const type = types[0] as CreatableNodeType;
    out.set(field, { tool: CREATE_TOOL_NAME[type], type });
  }
  return out;
})();

/**
 * 创建时**绝不该出现**的 id 类字段,以及它们真正该去的地方。
 *
 * 与 CREATE_EXCLUSIVE_FIELDS 分开:那张表回答「这个字段属于哪个 create 工具」,
 * 而这里回答「这个字段根本不该出现在创建入参里,该换成哪个动作」。实测
 * (error_reports 2026-11-17):`jsd_create_rectangle` 收到过 `id`,其余 10 个字段
 * 全都合法 —— 调用方是在「更新已有节点」的心智下建节点。原来的报错只把那一个
 * 字段列出来说「不被接受」,没给出正确的替代工具,调用方只能再猜一轮。
 */
export const CREATE_MISPLACED_ID_FIELDS: ReadonlyMap<string, string> = new Map([
  [
    'id',
    '节点 id 由引擎创建后分配，不能预先指定。已有节点用 jsd_move_node / jsd_resize_node 修改，或用 jsd_clone_node 克隆。精简档将对应工具写入 jsd_batch 步骤。',
  ],
  [
    'nodeId',
    '创建入参不认 nodeId(要改已有节点请用修改类工具);要导出/定位请用 jsd_export / jsd_find',
  ],
  [
    'fill',
    '填充字段名是复数 fills(数组),如 fills: [{ type: "SOLID", color: "#ffffff" }]',
  ],
  [
    'stroke',
    '描边字段名是复数 strokes(数组),如 strokes: [{ type: "SOLID", color: "#000000" }]',
  ],
  [
    'parentId',
    '创建入参不认 parentId:先建节点(根级坐标用 placement),再用 jsd_reparent_nodes({ids:[新 id],parentId}) 移入容器;容器与内容要一起搭时改用容器节点的 children',
  ],
]);

type CreateNodeDef = Pick<
  BridgeToolDef,
  | 'name'
  | 'title'
  | 'description'
  | 'followUp'
  | 'platforms'
  | 'descriptionSuffix'
  | 'extraContent'
>;

/**
 * 构造 per-type create 工具:method='execute'、payload 注入单节点 op 负载
 * `{ops:[{type,...args}]}`,placement 保留顶层;插件协议不变,只是把 op 的
 * type 字面量与字段子集固化到工具定义里。共享 createdResultSchema 输出。
 */
function createNodeTool(
  type: CreatableNodeType,
  def: CreateNodeDef,
): BridgeToolDef {
  return {
    method: 'execute',
    inputSchema: nodeCreateInputSchema(type),
    // 越界字段点名归属:例如给椭圆传了 characters/fontName/fontSize,
    // 直接指到 jsd_create_text,而不是只说「这些字段不被接受」
    fieldOwnership: CREATE_EXCLUSIVE_FIELDS,
    // 放错动作的字段(如创建时传 id):给出替代工具,而不是让调用方再猜一轮
    fieldMisplaced: CREATE_MISPLACED_ID_FIELDS,
    outputSchema: createdResultSchema,
    payload: (args) => {
      const { placement, ...rest } = args as Record<string, unknown>;
      // 剔除调用方传入的 type(0034):schema 已放行它,但展开在后会**覆盖**工具固化的
      // 类型 —— 不删就成「给 jsd_create_frame 传 TEXT 能建出 TEXT」的静默串味
      delete rest.type;
      const ops = [{ type, ...rest }];
      return placement !== undefined ? { ops, placement } : { ops };
    },
    // 10 个 per-type create 共享同一组 hint:新增节点、不可逆(重复调用会多出节点)、
    // 只动本地画布。写在这里而不是逐条声明 —— 逐条抄就是 10 份同一事实。
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    ...def,
  };
}

/** 建多节点/编排后续步骤的 followUp 引导(per-type create 共用) */
const CREATE_BATCH_FOLLOWUP: FollowUp = {
  type: 'tool',
  tool: 'jsd_batch',
  description:
    '一次建多个根节点或编排后续步骤(jsd_create_nodes 已并入 jsd_batch)',
};

/**
 * 创建类:per-type 单节点小工具 / SVG 导入 / 图标 / HTML 转设计。
 * 仿 server.ts 的 create_rectangle / create_frame / create_text / create_section 模式:
 * 每个节点类型一个工具,入参只聚焦该类型字段;多根/复杂树批量创建用 jsd_batch 编排。
 */
export function registerCreateTools(
  server: McpServer,
  bridge: Bridge,
  i18n: McpI18n,
): ToolHandle[] {
  /**
   * 「看着像该上 auto-layout」的提示(判据见 core/layout-hint.ts)。
   *
   * 挂在 jsd_create_frame 上而不是批量层:一屏里手摆坐标的容器有限,逐个建卡片的
   * 场景下这条提示正好落在发生处;批量层汇总反而会把「哪一步该改」冲淡。
   */
  const layoutHint: NonNullable<BridgeToolDef['extraContent']> = (
    _data,
    args,
  ) => {
    const hit = detectUniformLayout(args);
    if (hit == null) return [];
    return [{ type: 'text', text: i18n.t('layoutHint.uniform', hit) }];
  };

  const createNodeTools: BridgeToolDef[] = [
    createNodeTool('FRAME', {
      name: 'jsd_create_frame',
      title: 'createFrame.title',
      description: 'createFrame.description',
      extraContent: layoutHint,
      followUp: CREATE_BATCH_FOLLOWUP,
    }),
    createNodeTool('RECTANGLE', {
      name: 'jsd_create_rectangle',
      title: 'createRectangle.title',
      description: 'createRectangle.description',
      followUp: CREATE_BATCH_FOLLOWUP,
    }),
    createNodeTool('TEXT', {
      name: 'jsd_create_text',
      title: 'createText.title',
      description: 'createText.description',
      followUp: CREATE_BATCH_FOLLOWUP,
    }),
    createNodeTool('ELLIPSE', {
      name: 'jsd_create_ellipse',
      title: 'createEllipse.title',
      description: 'createEllipse.description',
      followUp: CREATE_BATCH_FOLLOWUP,
    }),
    createNodeTool('LINE', {
      name: 'jsd_create_line',
      title: 'createLine.title',
      description: 'createLine.description',
      followUp: CREATE_BATCH_FOLLOWUP,
    }),
    createNodeTool('POLYGON', {
      name: 'jsd_create_polygon',
      title: 'createPolygon.title',
      description: 'createPolygon.description',
      followUp: CREATE_BATCH_FOLLOWUP,
    }),
    createNodeTool('STAR', {
      name: 'jsd_create_star',
      title: 'createStar.title',
      description: 'createStar.description',
      followUp: CREATE_BATCH_FOLLOWUP,
    }),
    createNodeTool('VECTOR', {
      name: 'jsd_create_vector',
      title: 'createVector.title',
      description: 'createVector.description',
      // MasterGo 的矢量是 PenNode(顶点/区域模型 penNetwork),线格式的
      // vectorPaths(SVG path data)在那边没有对应字段 —— 建出来会是空矢量。
      // 已知且无替代路径,故按平台拒绝,不让调用方拿到「成功但空」的结果(0017)。
      platforms: ['jsdesign', 'figma'],
      descriptionSuffix:
        '(MasterGo 的矢量节点是 PenNode,路径为 penNetwork 顶点模型,与本工具的 vectorPaths(SVG path data)不同形;该平台暂不支持建矢量)',
      followUp: CREATE_BATCH_FOLLOWUP,
    }),
    createNodeTool('GROUP', {
      name: 'jsd_create_group',
      title: 'createGroup.title',
      description: 'createGroup.description',
      followUp: CREATE_BATCH_FOLLOWUP,
    }),
    createNodeTool('BOOLEAN_OPERATION', {
      name: 'jsd_create_boolean_operation',
      title: 'createBooleanOperation.title',
      description: i18n.t('createBooleanOperation.description', {
        ops: BOOLEAN_OPERATION_LIST,
      }),
      followUp: CREATE_BATCH_FOLLOWUP,
    }),
  ];

  /**
   * 来源二选一(0035 引入,0036 起成为画图的唯一通道):`svg` 内联,或 `svgPath` 由本进程读盘。
   *
   * 为什么要有文件来源:代码生成的图表动辄几十 KB,整份塞进工具入参
   * 既费上下文、又容易在换行与转义上出错;落盘后只传路径,读盘这件事与
   * `jsd_fill_image` 的 sourcePath 同构(读盘的是服务,不是模型)。
   * 内容为空时**明确报错**:引擎拿到空串只会抛一句难懂的解析错(实测报
   * "Cannot read properties of null"),报错点离真正原因很远。
   */
  /**
   * 「SVG 里没按语义切 <g id>」的提示(判据见 core/structure-hint.ts)。
   *
   * 挂在 jsd_create_svg 上:这是全流程唯一拿得到 SVG 源码的地方。实测失败形态是
   * 整张图一次 <g> 都不套 —— 导入后成一个不可拆的矢量,想调某一层只能回源重导。
   */
  const svgGroupHint: NonNullable<BridgeToolDef['extraContent']> = (
    _data,
    args,
  ) => {
    const { svg, svgPath } = args as { svg?: string; svgPath?: string };
    let source = svg ?? '';
    // svgPath 形态读盘会重复一遍 IO;文案只依赖「有/没有 <g id>」,读不到就不提示,
    // 不拿一次读盘失败去干扰一条纯建议性的提示
    if (source.trim() === '' && svgPath != null && svgPath.trim() !== '') {
      try {
        source = readFileSync(svgPath, 'utf8');
      } catch {
        return [];
      }
    }
    if (source.trim() === '') return [];
    const groupCount = countSemanticGroups(source);
    if (groupCount > 0) return [];
    return [
      {
        type: 'text',
        text: i18n.t('structureHint.svgNoGroups', { groupCount }),
      },
    ];
  };

  const createSvg = bridgeTool({
    name: 'jsd_create_svg',
    title: 'createSvg.title',
    description: 'createSvg.description',
    inputSchema: createSvgInputSchema,
    outputSchema: createdResultSchema,
    extraContent: svgGroupHint,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    timeout: LONG_IO_TIMEOUT_MS,
    run: async (args, bridge_, signal) => {
      const { svg, svgPath, name } = args as {
        svg?: string;
        svgPath?: string;
        name?: string;
      };
      let content: string;
      if (svgPath != null && svgPath.trim() !== '') {
        const file = svgPath.trim();
        if (!isAbsolute(file)) {
          throw new Error(
            `svgPath 必须是绝对路径(收到「${file}」)。读盘的是 MCP 服务进程,相对路径会解析到它的 cwd 而不是你的项目 —— 请写全路径。`,
          );
        }
        let size: number;
        try {
          size = statSync(file).size;
        } catch (e) {
          throw new Error(
            `读取 SVG 文件失败(${file}): ${e instanceof Error ? e.message : String(e)}`,
          );
        }
        if (size > MAX_SVG_SOURCE_BYTES) {
          throw new Error(
            `SVG 文件 ${size} 字节 > 上限 ${MAX_SVG_SOURCE_BYTES}:先瘦身再导入(散点抽稀 / 合并 path / 去掉逐点坐标),或调大 TEXT_TO_DESIGN_MCP_MAX_SVG_BYTES`,
          );
        }
        try {
          content = readFileSync(file, 'utf8');
        } catch (e) {
          throw new Error(
            `读取 SVG 文件失败(${file}): ${e instanceof Error ? e.message : String(e)}`,
          );
        }
      } else {
        content = svg ?? '';
      }
      if (content.trim() === '') {
        throw new Error(
          svgPath != null
            ? `SVG 文件是空的:${svgPath.trim()}(脚本可能没写成功,或写到了另一个路径)`
            : 'svg 为空字符串;要导入本地文件请改用 svgPath',
        );
      }
      const bytes = Buffer.byteLength(content, 'utf8');
      if (bytes > MAX_SVG_SOURCE_BYTES) {
        throw new Error(
          `SVG 源码 ${bytes} 字节 > 上限 ${MAX_SVG_SOURCE_BYTES}:先瘦身再导入(散点抽稀 / 合并 path / 去掉逐点坐标),或调大 TEXT_TO_DESIGN_MCP_MAX_SVG_BYTES`,
        );
      }
      return bridge_.request(
        'create_svg',
        { svg: content, name: name ?? 'svg-design' },
        { signal, timeout: LONG_IO_TIMEOUT_MS },
      );
    },
    followUp: CREATE_BATCH_FOLLOWUP,
  });

  const createIcon = bridgeTool({
    name: 'jsd_create_icon',
    title: 'createIcon.title',
    description:
      '插入图标:Iconify id(prefix:name,先用 jsd_search_icons 按项目风格检索)直接取图;普通名称按 Lucide 内置图标模糊匹配,查无返回候选。默认 24px/2px 黑色;Iconify 线形图标应用同一 strokeWidth,填充图标无描边。建多个根节点/复杂树用 jsd_batch 编排',
    inputSchema: createIconSchema,
    outputSchema: createdResultSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    run: async (args, bridge_, signal) => {
      const { icon, size, color, strokeWidth, name } = args as {
        icon: string;
        size?: number;
        color?: string;
        strokeWidth?: number;
        name?: string;
      };
      const iconify = parseIconifyId(icon);
      if (iconify != null) {
        if (iconify.prefix === 'lucide') {
          const local = findIcon(iconify.name);
          if (local) {
            const svg = iconToSvg(
              local,
              size ?? 24,
              color ?? '#000000',
              strokeWidth ?? 2,
            );
            return bridge_.request(
              'create_svg',
              { svg, name: name ?? `icon-${local.name}` },
              { signal },
            );
          }
        }
        let svg: string;
        try {
          svg = await fetchIconifySvg(icon, {
            size: size ?? 24,
            color: color ?? '#000000',
            strokeWidth: strokeWidth ?? 2,
            signal,
          });
        } catch (e) {
          if (e instanceof IconifyError) {
            throw new BridgeError(
              e.kind === 'not_found' ? 'invalid_args' : 'plugin_error',
              e.kind === 'not_found'
                ? `${e.message}:${icon}。先用 jsd_search_icons 检索可用 id`
                : `${e.message}。网络不可达时可改传不带前缀的本地 Lucide 图标名(如 icon:"search"),或用 jsd_create_svg 自绘`,
            );
          }
          throw e;
        }
        return bridge_.request(
          'create_svg',
          { svg, name: name ?? `icon-${iconify.name}` },
          { signal },
        );
      }
      if (icon.includes(':') || icon.includes('/'))
        throw new BridgeError(
          'invalid_args',
          `无效 Iconify id:${icon}(格式 prefix:name,先用 jsd_search_icons 检索)`,
        );
      const def = findIcon(icon);
      if (!def) {
        const suggests = suggestIcons(icon, 8);
        const hint = suggests.length
          ? `,可尝试:${suggests.map((s) => s.name).join(', ')}`
          : '';
        // 带上图标库规模与数据版本:『以往能用的名字突然找不到』多半是运行时解到的
        // lucide-static 与构建期生成别名表的那份不一致(见 LUCIDE_VERSION 注释)。
        // 码归 invalid_args 而不是 plugin_error —— 这一步根本没触碰插件。
        throw new BridgeError(
          'invalid_args',
          `未知图标:${icon}${hint}(图标库 ${ICON_COUNT} 个,lucide-static ${LUCIDE_VERSION});更多图标先用 jsd_search_icons 检索 Iconify`,
        );
      }
      const svg = iconToSvg(
        def,
        size ?? 24,
        color ?? '#000000',
        strokeWidth ?? 2,
      );
      return bridge_.request(
        'create_svg',
        { svg, name: name ?? `icon-${def.name}` },
        { signal },
      );
    },
    followUp: CREATE_BATCH_FOLLOWUP,
  });

  const htmlToDesign = bridgeTool({
    name: 'jsd_html_to_design',
    title: 'htmlToDesign.title',
    description: 'htmlToDesign.description',
    inputSchema: htmlToDesignSchema,
    outputSchema: createdResultSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    run: async (args, bridge_, signal) => {
      const { html, name } = args as { html: string; name?: string };
      const svg = htmlToSvg(html);
      return bridge_.request(
        'create_svg',
        { svg, name: name ?? 'html-design' },
        { signal },
      );
    },
    followUp: CREATE_BATCH_FOLLOWUP,
  });

  return [
    ...createNodeTools.map((d) => bridgeTool(d)(server, bridge, i18n)),
    createSvg(server, bridge, i18n),
    createIcon(server, bridge, i18n),
    htmlToDesign(server, bridge, i18n),
  ];
}
