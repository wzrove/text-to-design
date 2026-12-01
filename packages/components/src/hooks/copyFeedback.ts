import { type Accessor, createSignal, onCleanup } from 'solid-js';
import { copyText } from '../clipboard';

export interface CopyFeedbackOptions {
  /** 打勾维持时长,默认 2s(官网复制按钮与面板页脚同此口径) */
  resetMs?: number;
  /** 复制结果回给调用方:面板要弹 toast,官网只靠按钮自身打勾 */
  onResult?: (ok: boolean) => void;
}

/**
 * 复制反馈:复制 → 成功则打勾 → 计时复位。
 *
 * 两端原来各写一份(官网 CopyButton / Hero,面板页脚 QQ);文案与 icon 归调用方,
 * 这里只管状态机,所以不碰任何 token 类或字典。
 */
export function useCopyFeedback(opts: CopyFeedbackOptions = {}): {
  copied: Accessor<boolean>;
  copy: (text: string) => Promise<boolean>;
} {
  const [copied, setCopied] = createSignal(false);
  const resetMs = opts.resetMs ?? 2000;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const copy = async (text: string): Promise<boolean> => {
    const ok = await copyText(text);
    setCopied(ok);
    if (ok) {
      clearTimeout(timer);
      timer = setTimeout(() => setCopied(false), resetMs);
    }
    opts.onResult?.(ok);
    return ok;
  };

  onCleanup(() => clearTimeout(timer));

  return { copied, copy };
}
