import { REPO_URL } from 'text-to-design-components';

export { REPO_URL };

export const RELEASES_URL = `${REPO_URL}/releases`;
export const MCP_COMMAND = 'npx -y text-to-design-mcp@latest';

/** 语言无关的事实(链接、路径、端口、图标名)。文案一律在 `i18n/messages/*`。 */

export const WS_PORT = 47812;
export const HTTP_PORT = 47820;

/** 联系方式:新增渠道只改这里 + 字典 contacts.labels,Header 自动带上图标按钮
 * 有 href 就跳转,没 href 就把 value 复制走 */
export type Contact = {
  id: 'qq';
  value?: string;
  href?: string;
};

export const CONTACTS: Contact[] = [{ id: 'qq', value: '1121373402' }];

export type DemoTaskId = 'card' | 'chart' | 'code';

export type DemoTask = {
  id: DemoTaskId;
  sizeTag: string;
  props: { w: string; h: string; layout: string; radius: string };
};

export const DEMO_TASKS: DemoTask[] = [
  {
    id: 'card',
    sizeTag: '360 × 216',
    props: { w: '360', h: '216', layout: 'Auto · ↓ 12', radius: '12' },
  },
  {
    id: 'chart',
    sizeTag: '420 × 220',
    props: { w: '420', h: '220', layout: 'SVG Vector', radius: '12' },
  },
  {
    id: 'code',
    sizeTag: 'Read-Only',
    props: { w: '360', h: '216', layout: 'Code Mode', radius: '12' },
  },
];

export type PlatformId = 'jsdesign' | 'figma' | 'mastergo';

export type Platform = {
  id: PlatformId;
  latin: string;
  /** 相对插件包根目录的导入入口 */
  manifest: string;
};

export const PLATFORMS: Platform[] = [
  {
    id: 'jsdesign',
    latin: 'jsDesign',
    manifest: '~/text-to-design-plugin/dist/jsdesign/manifest.json',
  },
  {
    id: 'figma',
    latin: 'Figma',
    manifest: '~/text-to-design-plugin/dist/figma/manifest.json',
  },
  {
    id: 'mastergo',
    latin: 'MasterGo',
    manifest: '~/text-to-design-plugin/dist/mastergo/manifest.json',
  },
];
