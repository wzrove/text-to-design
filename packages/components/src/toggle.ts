export interface ToggleClasses {
  active: string;
  idle: string;
}

/**
 * 档位控件的选中态/未选中态取值规则。色值属于各主题(面板是 daisyUI 中性色阶,
 * 官网是自有 token),这里只共用「按选中与否二选一」这一条,不持有任何类名。
 */
export const toggleTone = (selected: boolean, classes: ToggleClasses): string =>
  selected ? classes.active : classes.idle;
