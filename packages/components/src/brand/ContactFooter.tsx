import type { JSX } from '@solidjs/web';
import { QQ_GROUP } from '../contact';
import ContactBar, { type ContactBarLabels } from './ContactBar';

const QR_PANEL =
  'absolute right-0 bottom-full z-50 mb-1.5 w-[164px] rounded-box border border-base-300 bg-base-100 p-2.5 text-center text-base-content shadow-xl';
const QR_TITLE = 'text-[11px] font-medium text-base-content/85';
const QR_WRAP =
  'relative mx-auto mt-1.5 inline-block rounded-md border border-base-300/60 bg-white p-1.5 text-neutral-900';

const DEFAULT_LABELS: ContactBarLabels = {
  group: '联系我们',
  github: 'GitHub 仓库',
  feedback: '问题反馈',
  xhs: '小红书',
  qqTip: `QQ 群 ${QQ_GROUP} · 点击复制`,
  coffeeTip: '请作者喝杯咖啡',
  coffeeQrLabel: '赞赏支持',
};

export interface ContactFooterProps {
  logoSrc: string;
  feedbackIcon: JSX.Element;
  coffeeIcon: JSX.Element;
  labels?: Partial<ContactBarLabels>;
  onQqCopyResult?: (ok: boolean) => void;
  class?: string;
  dataTour?: string;
  /** 左侧插槽（默认显示 labels.group 文案） */
  leading?: JSX.Element;
  /** 右侧图标栏前置插槽 */
  barLeading?: JSX.Element;
  /** 右侧图标栏后置自定义插槽（如主题切换按钮） */
  children?: JSX.Element;
}

/** 统一面板底部「联系我们」栏：收口二维码样式与 ContactBar 接线，支持左右自定义插槽 */
export default function ContactFooter(props: ContactFooterProps) {
  const mergedLabels = (): ContactBarLabels => ({
    ...DEFAULT_LABELS,
    ...props.labels,
  });

  return (
    <footer
      data-tour={props.dataTour}
      class={`flex shrink-0 items-center justify-between text-[11px] text-base-content/45 ${props.class ?? 'px-3 py-1.5'}`}
    >
      {props.leading ?? <span>{mergedLabels().group}</span>}
      <ContactBar
        tooltipVariant="daisy"
        popoverSide="top"
        logoSrc={props.logoSrc}
        feedbackIcon={props.feedbackIcon}
        coffeeIcon={props.coffeeIcon}
        itemClass="btn btn-ghost btn-xs px-1 text-base-content/55"
        githubHoverClass="hover:text-base-content"
        feedbackHoverClass="hover:text-base-content"
        qrPanelClass={QR_PANEL}
        qrTitleClass={QR_TITLE}
        qrWrapClass={QR_WRAP}
        qrBackdropClass="fixed inset-0 z-40 cursor-default"
        qrHoverOnFocus
        qrDismissOnEscape
        onQqCopyResult={props.onQqCopyResult}
        labels={mergedLabels()}
        leading={props.barLeading}
      >
        {props.children}
      </ContactBar>
    </footer>
  );
}
