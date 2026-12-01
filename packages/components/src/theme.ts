import { type Accessor, createEffect, createSignal, onCleanup } from 'solid-js';

/**
 * 主题偏好三态。两端共用同一套读写与落点(`<html data-theme>`),但**主题名与
 * 色板各自保留**:面板走 daisyUI(textdesign / textdesign_dark),官网走自己的
 * `light` / `dark` token 表 —— 换掉任何一方的色值都属于视觉改版,不是这次抽取。
 */
export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeConfig {
  /** localStorage key:两端各用各的,保住已有用户的偏好 */
  storageKey: string;
  /** 写进 `data-theme` 的名字,默认就是 light / dark */
  names?: Readonly<Partial<Record<ResolvedTheme, string>>>;
}

const NEXT: Record<ThemeMode, ThemeMode> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};

const systemQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

export const nextThemeMode = (mode: ThemeMode): ThemeMode => NEXT[mode];

export function readThemeMode(storageKey: string): ThemeMode {
  try {
    const v = localStorage.getItem(storageKey);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  return mode === 'system' ? (systemQuery().matches ? 'dark' : 'light') : mode;
}

/** 把当前模式写到根节点;返回落到的那一档,调用方可据此再算别的 */
export function applyTheme(
  mode: ThemeMode,
  config: ThemeConfig,
): ResolvedTheme {
  const resolved = resolveTheme(mode);
  document.documentElement.setAttribute(
    'data-theme',
    config.names?.[resolved] ?? resolved,
  );
  return resolved;
}

/** 首屏渲染前调用:避免闪一下错主题 */
export function applyStoredTheme(config: ThemeConfig): ThemeMode {
  const mode = readThemeMode(config.storageKey);
  applyTheme(mode, config);
  return mode;
}

export function storeThemeMode(config: ThemeConfig, mode: ThemeMode): void {
  try {
    if (mode === 'system') localStorage.removeItem(config.storageKey);
    else localStorage.setItem(config.storageKey, mode);
  } catch {
    /* 无痕/受限环境:持久化失败只影响下次启动,不打断本次切换 */
  }
}

/**
 * 带信号的主题控制器,给官网这类「切换按钮在组件里」的场景。
 * 面板的切换按钮只读一个模块级信号,直接用下面几个纯函数即可,不必把
 * createEffect 建在模块作用域(那里没有 owner)。
 */
export function createTheme(config: ThemeConfig) {
  const initial = readThemeMode(config.storageKey);
  const [mode, setMode] = createSignal<ThemeMode>(initial);
  const [resolved, setResolved] = createSignal<ResolvedTheme>(
    resolveTheme(initial),
  );

  createEffect(
    () => resolved(),
    (next) => {
      document.documentElement.setAttribute(
        'data-theme',
        config.names?.[next] ?? next,
      );
    },
  );

  const set = (m: ThemeMode): void => {
    storeThemeMode(config, m);
    setMode(m);
    setResolved(resolveTheme(m));
  };

  // 只在「跟随系统」时响应系统切换,手动选过就不再被覆盖
  const onChange = (): void => {
    if (mode() === 'system') setResolved(resolveTheme('system'));
  };
  const mql = systemQuery();
  mql.addEventListener('change', onChange);
  onCleanup(() => mql.removeEventListener('change', onChange));

  return {
    mode: mode as Accessor<ThemeMode>,
    resolved: resolved as Accessor<ResolvedTheme>,
    set,
    cycle: (): void => set(NEXT[mode()]),
  };
}
