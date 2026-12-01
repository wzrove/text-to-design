import type { JSX } from '@solidjs/web';
import Button from './Button';

export interface IconActionButtonProps {
  icon: JSX.Element;
  label: string;
  tip?: string;
  tooltipVariant?: 'daisy' | 'popover';
  tooltipPosition?: 'bottom' | 'top';
  tooltipClass?: string;
  class?: string;
  pressed?: boolean;
  expanded?: boolean;
  badge?: JSX.Element;
  onClick: () => void;
  ref?: (el: HTMLButtonElement) => void;
}

/** 通用图标动作按钮：基于 Button 原语，补充按压/展开态与右上角标 */
export default function IconActionButton(props: IconActionButtonProps) {
  return (
    <Button
      ref={(el) => props.ref?.(el)}
      class={props.class}
      aria-label={props.label}
      aria-pressed={
        props.pressed !== undefined
          ? props.pressed
            ? 'true'
            : 'false'
          : undefined
      }
      aria-expanded={
        props.expanded !== undefined
          ? props.expanded
            ? 'true'
            : 'false'
          : undefined
      }
      tip={props.tip}
      tooltipVariant={props.tooltipVariant}
      tooltipPosition={props.tooltipPosition}
      tooltipClass={props.tooltipClass}
      onClick={() => props.onClick()}
    >
      {props.icon}
      {props.badge}
    </Button>
  );
}
