import { type Accessor, createSignal } from 'solid-js';
import {
  applyTheme,
  nextThemeMode,
  readThemeMode,
  storeThemeMode,
  type ThemeMode,
  type ThemeConfig,
  type ApplyThemeOptions,
} from 'text-to-design-components';

/**
 * 面板主题偏好。存 UI iframe 自己的 localStorage(纯视觉偏好,与 locale 不同 ——
 * 那边要跨面板会话存活才走 code 侧 clientStorage,这里重开回到系统默认无伤)。
 *
 * 读写与 `data-theme` 落点在 shared 的 theme 模块;这里只保留面板特有的两件事:
 * daisyUI 的主题名映射,以及一个模块级信号(切换按钮读它,不建 effect —— 模块
 * 作用域没有 owner)。
 */
export type ThemePref = ThemeMode;

const CONFIG: ThemeConfig = {
  storageKey: 'text-to-design:theme',
  names: { light: 'textdesign', dark: 'textdesign_dark' },
};

/** 初始档:用户选过亮/暗就沿用,没选过跟随系统 */
const [pref, setPref] = createSignal<ThemePref>(
  readThemeMode(CONFIG.storageKey),
);

const apply = (p: ThemePref, options?: ApplyThemeOptions): void => {
  applyTheme(p, CONFIG, options);
};

/** 启动即调(main.tsx,render 之前):避免首帧闪白/闪黑 */
export function initTheme(): void {
  apply(readThemeMode(CONFIG.storageKey));
  window
    .matchMedia('(prefers-color-scheme: dark)')
    .addEventListener('change', () => {
      if (pref() === 'system') apply('system', { animate: true });
    });
}

export const themePref: Accessor<ThemePref> = pref;

export function toggleTheme(event?: MouseEvent): void {
  const next = nextThemeMode(pref());
  setPref(next);
  storeThemeMode(CONFIG, next);
  apply(next, {
    animate: true,
    origin: event ? { x: event.clientX, y: event.clientY } : undefined,
  });
}
