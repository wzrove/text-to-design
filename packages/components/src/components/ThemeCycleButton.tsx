import type { JSX } from '@solidjs/web';
import Button from '../primitives/Button';
import type { ThemeMode } from '../theme';

/** 主题循环切换钮：三档（system → light → dark）循环，基于 Button 原语 */
export function ThemeCycleButton(props: {
  mode: ThemeMode;
  icons: Record<ThemeMode, JSX.Element>;
  label: string;
  onCycle: () => void;
  class?: string;
}) {
  return (
    <Button
      class={props.class}
      aria-label={props.label}
      onClick={() => props.onCycle()}
    >
      {props.icons[props.mode]}
    </Button>
  );
}
