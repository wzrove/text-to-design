import {
  applyStoredTheme as applyStored,
  createTheme as create,
  type ThemeConfig,
} from 'text-to-design-components';

/** 官网沿用自己原来的 key,已有用户的偏好不因这次抽取而失效 */
const CONFIG: ThemeConfig = { storageKey: 'tdd-theme' };

/** 首屏渲染前调用:把系统/已存偏好写进 `<html data-theme>`,避免闪一下错主题 */
export const applyStoredTheme = (): void => {
  applyStored(CONFIG);
};

/** 切换按钮在 Header 里,控制器随组件生命周期 */
export const createTheme = () => create(CONFIG);
