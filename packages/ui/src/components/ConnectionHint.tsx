import { createEffect, createMemo } from 'solid-js';
import { Button, PRESETS, REPO_URL, runWaapi } from 'text-to-design-components';
import type { MessageKey } from 'text-to-design-shared';
import type { BridgeStatus } from '../bridge/BridgeSocket';
import { useBridge } from '../bridge/useBridge';
import { t } from '../i18n/useLocale';
import { copyWithToast } from '../utils/clipboard';

type Variant = 'connected' | 'superseded' | 'disconnected';

const CARD: Record<Variant, string> = {
  connected: 'px-2.5 py-1.5 border-success/35 bg-success/8',
  superseded: 'px-2.5 py-1.5 border-warning/25 bg-warning/10',
  disconnected: 'p-2.5 border-warning/35 bg-warning/8',
};

const ANNOUNCE: Record<BridgeStatus, MessageKey> = {
  connected: 'conn.announce.connected',
  connecting: 'conn.announce.connecting',
  superseded: 'conn.announce.superseded',
  disconnected: 'conn.announce.disconnected',
};

export default function ConnectionHint() {
  const { status } = useBridge();
  let cardEl: HTMLDivElement | undefined;

  const variant = createMemo<Variant>(() => {
    const s = status();
    return s === 'connected' || s === 'superseded' ? s : 'disconnected';
  });

  createEffect(
    () => variant(),
    (v) => {
      if (v === 'connected' || !cardEl) return;
      runWaapi(cardEl, PRESETS.fade.enter, {
        duration: PRESETS.fade.duration,
        easing: PRESETS.fade.easing,
      });
    },
  );

  const line = createMemo(() => {
    switch (variant()) {
      case 'connected':
        return { cls: 'text-success-content/90', text: t('conn.connected') };
      case 'superseded':
        return { cls: 'text-warning-content/90', text: t('conn.superseded') };
      default:
        return { cls: 'hidden', text: '' };
    }
  });

  return (
    <div class="contents">
      <div role="status" aria-live="polite" class="sr-only">
        {t(ANNOUNCE[status()])}
      </div>

      <div
        ref={(el) => {
          cardEl = el;
        }}
        data-tour="connection-guide"
        class={[
          `rounded-lg border text-xs ${CARD[variant()]}`,
          { hidden: variant() === 'connected' },
        ]}
      >
        <p class={line().cls}>{line().text}</p>

        <div class={{ hidden: variant() !== 'disconnected' }}>
          <div class="flex items-center gap-2">
            <span class="font-bold text-warning-content">
              {t('conn.disconnected.title')}
            </span>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              class="ml-auto shrink-0 text-warning-content/70 underline"
            >
              {t('conn.disconnected.tutorial')}
            </a>
          </div>

          <p class="mt-1 text-warning-content/70">{t('conn.firstRun')}</p>

          <div class="mt-2">
            <Button
              variant="outline"
              size="xs"
              data-tour="connection-copy"
              onClick={() => void copyWithToast(t('conn.wakeCmd'))}
            >
              {t('conn.copyAi')}
            </Button>
            <p class="mt-1 leading-relaxed text-warning-content/70">
              {t('conn.copyAi.hint')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
