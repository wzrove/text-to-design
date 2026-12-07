import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';
import ContactQrPopover from '../components/ContactQrPopover';
import { ISSUE_URL, QQ_GROUP, REPO_URL, XHS_URL } from '../contact';
import { useCopyFeedback } from '../hooks/copyFeedback';
import { GitHubIcon, QqIcon, XiaohongshuIcon } from '../icons';
import Tooltip from '../overlays/Tooltip';
import Button from '../primitives/Button';

export interface ContactBarLabels {
  group: string;
  github: string;
  feedback: string;
  xhs: string;
  qqTip: string;
  qqCopied?: string;
  coffeeTip: string;
  coffeeQrLabel: string;
}

export interface ContactBarProps {
  labels: ContactBarLabels;
  feedbackIcon: JSX.Element;
  coffeeIcon: JSX.Element;
  qqCopiedIcon?: JSX.Element;
  logoSrc: string;
  iconSize?: number;
  tooltipVariant?: 'daisy' | 'popover';
  popoverSide?: 'top' | 'bottom';
  qrSize?: number;
  resetMs?: number;
  onQqCopyResult?: (ok: boolean) => void;
  class?: string;
  itemClass?: string;
  githubHoverClass?: string;
  feedbackHoverClass?: string;
  xhsHoverClass?: string;
  qqHoverClass?: string;
  coffeeHoverClass?: string;
  qrPanelClass: string;
  qrTitleClass: string;
  qrWrapClass: string;
  qrBackdropClass?: string;
  qrHoverOnFocus?: boolean;
  qrDismissOnEscape?: boolean;
  /** 前置插槽 */
  leading?: JSX.Element;
  /** 后置插槽（如主题切换按钮） */
  children?: JSX.Element;
}

/** 5 联联系/反馈/打赏图标栏（零图标依赖，支持 toast 或图标打勾两种 QQ 复制反馈） */
export default function ContactBar(props: ContactBarProps) {
  const { copied: qqCopied, copy: copyQq } = useCopyFeedback({
    resetMs: props.resetMs,
    onResult: (ok) => props.onQqCopyResult?.(ok),
  });

  const side = (): 'top' | 'bottom' => props.popoverSide ?? 'bottom';
  const variant = (): 'daisy' | 'popover' => props.tooltipVariant ?? 'popover';
  const size = (): number => props.iconSize ?? 14;
  const baseItem = (): string => props.itemClass ?? '';

  return (
    <div
      class={`flex items-center ${props.class ?? 'gap-1'}`}
      aria-label={props.labels.group}
    >
      {props.leading}
      <Tooltip
        tip={props.labels.github}
        position={side()}
        variant={variant()}
        class="shrink-0"
      >
        <a
          href={REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={props.labels.github}
          class={`${baseItem()} ${props.githubHoverClass ?? ''}`}
        >
          <GitHubIcon size={size()} />
        </a>
      </Tooltip>

      <Tooltip
        tip={props.labels.feedback}
        position={side()}
        variant={variant()}
        class="shrink-0"
      >
        <a
          href={ISSUE_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={props.labels.feedback}
          class={`${baseItem()} ${props.feedbackHoverClass ?? ''}`}
        >
          {props.feedbackIcon}
        </a>
      </Tooltip>

      <Tooltip
        tip={props.labels.xhs}
        position={side()}
        variant={variant()}
        class="shrink-0"
      >
        <a
          href={XHS_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={props.labels.xhs}
          class={`${baseItem()} ${props.xhsHoverClass ?? 'hover:text-[#FF2442]'}`}
        >
          <XiaohongshuIcon size={size()} />
        </a>
      </Tooltip>

      <Button
        tip={
          qqCopied() && props.labels.qqCopied
            ? props.labels.qqCopied
            : props.labels.qqTip
        }
        tooltipPosition={side()}
        tooltipVariant={variant()}
        tooltipClass="shrink-0"
        onClick={() => void copyQq(QQ_GROUP)}
        aria-label={props.labels.qqTip}
        class={`${baseItem()} ${props.qqHoverClass ?? 'hover:text-[#12B7F5]'}`}
      >
        <Show
          when={qqCopied() && props.qqCopiedIcon != null}
          fallback={<QqIcon size={size()} />}
        >
          {props.qqCopiedIcon}
        </Show>
      </Button>

      <ContactQrPopover
        label={props.labels.coffeeTip}
        title={props.labels.coffeeTip}
        qrLabel={props.labels.coffeeQrLabel}
        icon={props.coffeeIcon}
        logoSrc={props.logoSrc}
        triggerClass={`${baseItem()} ${props.coffeeHoverClass ?? 'hover:text-amber-500'}`}
        panelClass={props.qrPanelClass}
        titleClass={props.qrTitleClass}
        qrWrapClass={props.qrWrapClass}
        qrSize={props.qrSize}
        wrapperClass="shrink-0"
        backdropClass={props.qrBackdropClass}
        hoverOnFocus={props.qrHoverOnFocus}
        dismissOnEscape={props.qrDismissOnEscape}
      />
      {props.children}
    </div>
  );
}
