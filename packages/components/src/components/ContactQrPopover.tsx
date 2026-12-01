import type { JSX } from '@solidjs/web';
import { createSignal, Show } from 'solid-js';
import { SPONSOR_QR_PATH } from '../contact';
import { useEscapeKey } from '../hooks/useEscapeKey';
import Button from '../primitives/Button';

export interface ContactQrPopoverProps {
  /** 触发钮的 aria-label(已本地化) */
  label: string;
  /** 气泡标题(打赏/咖啡说明,已本地化) */
  title: string;
  /** 二维码图形的无障碍名(已本地化) */
  qrLabel: string;
  /** 触发钮内的图标元素(咖啡杯,由调用方给,不引入图标依赖) */
  icon: JSX.Element;
  /** 二维码中间的 logo 图片地址(两端资源路径不同) */
  logoSrc: string;
  /** 触发钮 class(含 hover 色),主题差异由调用方决定 */
  triggerClass: string;
  /** 气泡定位/尺寸/描边/底色/阴影 class,由调用方按侧向与主题拼 */
  panelClass: string;
  /** 气泡标题 class */
  titleClass: string;
  /** 二维码外框 class */
  qrWrapClass: string;
  /** 二维码边长:面板 128 / 官网 136 */
  qrSize?: number;
  /** 外层容器附加 class(面板要 shrink-0) */
  wrapperClass?: string;
  /** 聚焦时也打开(面板的既有交互;官网只跟随鼠标) */
  hoverOnFocus?: boolean;
  /** 置顶时铺一层遮罩,点外套关掉(面板用;官网没有) */
  backdropClass?: string;
  /** Escape 关闭(面板用;官网保持原交互) */
  dismissOnEscape?: boolean;
}

/**
 * 打赏/咖啡二维码气泡:悬停或点击打开,点击触发钮可置顶。
 *
 * 面板页脚与官网顶栏原来是两份逐字相似的实现(触发钮 + 标题 + 二维码 +
 * 中间 logo),这里只共用结构与开关状态机;主题类、图标、文案、二维码尺寸
 * 全部由调用方传入,组件自身不写任何 daisyUI / token 类。
 */
export default function ContactQrPopover(props: ContactQrPopoverProps) {
  const [hovered, setHovered] = createSignal(false);
  const [pinned, setPinned] = createSignal(false);

  const open = (): boolean => hovered() || pinned();
  const close = (): void => {
    setHovered(false);
    setPinned(false);
  };

  useEscapeKey(() => props.dismissOnEscape === true && open(), close);

  return (
    <div
      class={`relative ${props.wrapperClass ?? ''}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusIn={() => {
        if (props.hoverOnFocus === true) setHovered(true);
      }}
      onFocusOut={(e) => {
        if (
          props.hoverOnFocus === true &&
          !e.currentTarget.contains(e.relatedTarget as Node | null)
        ) {
          setHovered(false);
        }
      }}
    >
      <Button
        aria-label={props.label}
        aria-expanded={open() ? 'true' : 'false'}
        class={props.triggerClass}
        onClick={() => setPinned((v) => !v)}
      >
        {props.icon}
      </Button>

      <Show when={props.backdropClass != null && pinned()}>
        <button
          type="button"
          tabindex={-1}
          aria-hidden="true"
          class={props.backdropClass}
          onClick={close}
        />
      </Show>

      <Show when={open()}>
        <div role="tooltip" class={props.panelClass}>
          <p class={props.titleClass}>{props.title}</p>
          <div class={props.qrWrapClass}>
            <svg
              width={props.qrSize ?? 128}
              height={props.qrSize ?? 128}
              viewBox="-2 -2 45 45"
              shape-rendering="crispEdges"
              fill="currentColor"
              role="img"
              aria-label={props.qrLabel}
            >
              <path d={SPONSOR_QR_PATH} />
            </svg>
            <img
              src={props.logoSrc}
              alt=""
              aria-hidden="true"
              class="pointer-events-none absolute top-1/2 left-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded bg-white p-0.5 shadow-sm"
            />
          </div>
        </div>
      </Show>
    </div>
  );
}
