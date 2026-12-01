import { For, Show } from 'solid-js';
import { Button, Dialog } from 'text-to-design-components';
import { useBridge } from '../bridge/useBridge';
import { t } from '../i18n/useLocale';
import { copyWithToast } from '../utils/clipboard';
import { APP_VERSION, isOutdated } from '../utils/version';

const RELEASES_URL = 'https://github.com/wzrove/text-to-design/releases';

/** 升级步骤弹窗（dec 0038） */
export default function UpgradeModal(props: {
  open: boolean;
  onClose: () => void;
}) {
  const { daemonVersion, latest } = useBridge();

  const outdated = () => ({
    ui: isOutdated(APP_VERSION, latest().ui),
    mcp: isOutdated(daemonVersion(), latest().mcp),
  });

  const rows = () => {
    const all = [
      {
        label: t('upgrade.plugin.label'),
        current: APP_VERSION,
        latest: latest().ui,
      },
      {
        label: t('upgrade.service.label'),
        current: daemonVersion(),
        latest: latest().mcp,
      },
    ];
    const diff = all.filter(
      (row) => row.latest == null || isOutdated(row.current, row.latest),
    );
    return diff.length > 0 ? diff : all;
  };

  type Step = { text?: string; head?: string; link?: string; tail?: string };

  const steps = (): Step[] => {
    const list: Step[] = [];
    if (outdated().mcp) list.push({ text: t('upgrade.step.service') });
    if (outdated().ui)
      list.push({
        head: t('upgrade.step.plugin.head'),
        link: 'text-to-design-ui',
        tail: t('upgrade.step.plugin.tail'),
      });
    list.push({ text: t('upgrade.step.verify') });
    return list;
  };

  const promptText = (): string =>
    `${t('upgrade.prompt', {
      ui: APP_VERSION,
      uiLatest: latest().ui ?? APP_VERSION,
      mcp: daemonVersion(),
      mcpLatest: latest().mcp ?? daemonVersion(),
    })}\n${RELEASES_URL}`;

  return (
    <Dialog
      open={props.open}
      title={t('upgrade.modal.title')}
      closeLabel={t('panel.close')}
      onClose={props.onClose}
      class="max-h-[min(24rem,80vh)]"
      footer={
        <>
          <a
            class="btn btn-xs btn-ghost"
            href={RELEASES_URL}
            target="_blank"
            rel="noreferrer"
          >
            {t('upgrade.openReleases')}
          </a>
          <Button
            variant="primary"
            size="xs"
            onClick={() => void copyWithToast(promptText())}
          >
            {t('upgrade.copy')}
          </Button>
        </>
      }
    >
      <div class="flex shrink-0 flex-wrap gap-x-3 gap-y-1 rounded-box border border-base-300 bg-base-200 px-2.5 py-1.5 text-[11px]">
        <For each={rows()}>
          {(row) => (
            <div class="flex min-w-0 items-center gap-1">
              <span class="shrink-0 text-base-content/70">{row.label}</span>
              <span class="truncate">{row.current}</span>
              <Show
                when={row.latest != null}
                fallback={
                  <span class="truncate text-base-content/50">
                    {t('upgrade.latestUnknown')}
                  </span>
                }
              >
                <span aria-hidden="true">→</span>
                <span class="truncate text-primary">{row.latest}</span>
              </Show>
              <span class="sr-only">
                <Show
                  when={row.latest != null}
                  fallback={t('upgrade.current', { version: row.current })}
                >
                  {`${t('upgrade.current', { version: row.current })} ${t('upgrade.latest', { version: row.latest ?? row.current })}`}
                </Show>
              </span>
            </div>
          )}
        </For>
      </div>

      <ol class="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto overscroll-contain text-xs leading-relaxed">
        <For each={steps()}>
          {(step, i) => (
            <li class="flex gap-1.5">
              <span
                aria-hidden="true"
                class="shrink-0 text-base-content/50 tabular-nums"
              >
                {i() + 1}
              </span>
              <span class="min-w-0 flex-1">
                {step.head ?? ''}
                <Show when={step.link != null}>
                  <a
                    href={RELEASES_URL}
                    target="_blank"
                    rel="noreferrer"
                    class="link text-primary"
                  >
                    {step.link}
                  </a>
                </Show>
                {step.head != null ? step.tail : step.text}
              </span>
            </li>
          )}
        </For>
      </ol>
    </Dialog>
  );
}
