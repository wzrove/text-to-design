import type { JSX } from '@solidjs/web';
import { omit, Show } from 'solid-js';
import Tooltip from '../overlays/Tooltip';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'outline'
  | 'plain';

export type ButtonSize = 'xs' | 'sm' | 'md';

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'btn btn-primary',
  secondary: 'btn',
  ghost: 'btn btn-ghost',
  outline: 'btn btn-outline',
  plain: '',
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  xs: 'btn-xs',
  sm: 'btn-sm',
  md: 'btn-md',
};

export interface ButtonProps extends Omit<
  JSX.ButtonHTMLAttributes<HTMLButtonElement>,
  'class'
> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  square?: boolean;
  leadingIcon?: JSX.Element;
  trailingIcon?: JSX.Element;
  tip?: string;
  tooltipVariant?: 'daisy' | 'popover';
  tooltipPosition?: 'bottom' | 'top';
  tooltipClass?: string;
  class?: string;
}

/** 统一基础按钮原语：默认 type="button"，支持语义变体、前后图标插槽与可选 Tooltip */
export default function Button(props: ButtonProps) {
  const rest = omit(
    props,
    'ref',
    'variant',
    'size',
    'square',
    'leadingIcon',
    'trailingIcon',
    'tip',
    'tooltipVariant',
    'tooltipPosition',
    'tooltipClass',
    'class',
    'children',
    'type',
  );

  const button = (
    <button
      {...rest}
      ref={props.ref}
      type={props.type ?? 'button'}
      class={[
        VARIANT_CLASS[props.variant ?? 'plain'],
        props.size ? SIZE_CLASS[props.size] : '',
        props.square ? 'btn-square' : '',
        props.class ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {props.leadingIcon}
      {props.children}
      {props.trailingIcon}
    </button>
  );

  return (
    <Show when={props.tip} fallback={button}>
      {(tip) => (
        <Tooltip
          tip={tip()}
          variant={props.tooltipVariant}
          position={props.tooltipPosition}
          class={props.tooltipClass}
        >
          {button}
        </Tooltip>
      )}
    </Show>
  );
}
