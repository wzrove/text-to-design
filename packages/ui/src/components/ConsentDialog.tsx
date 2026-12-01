import { For, Show } from 'solid-js';
import { Button, Dialog } from 'text-to-design-components';
import { useBridge } from '../bridge/useBridge';
import { t } from '../i18n/useLocale';

export default function ConsentDialog(props: {
  open: boolean;
  onClose: () => void;
  onDecided: () => void;
}) {
  const { consentGranted, setConsent } = useBridge();

  const items = (): string[] => [
    t('telemetry.item.error'),
    t('telemetry.item.identity'),
    t('telemetry.item.version'),
  ];

  const decide = (granted: boolean): void => {
    setConsent(granted);
    props.onDecided();
  };

  return (
    <Dialog
      open={props.open}
      title={t('telemetry.title')}
      closeLabel={t('panel.close')}
      onClose={props.onClose}
      footer={
        <Show
          when={!consentGranted()}
          fallback={
            <Button
              variant="secondary"
              size="xs"
              class="ml-auto"
              onClick={() => decide(false)}
            >
              {t('telemetry.disable')}
            </Button>
          }
        >
          <Button variant="ghost" size="xs" onClick={() => props.onClose()}>
            {t('telemetry.decline')}
          </Button>
          <Button variant="primary" size="xs" onClick={() => decide(true)}>
            {t('telemetry.enable')}
          </Button>
        </Show>
      }
    >
      <p class="text-xs leading-relaxed text-base-content/80">
        {t('telemetry.body')}
      </p>
      <ul class="flex flex-col gap-1 rounded-box border border-base-300 bg-base-200 px-2.5 py-1.5 text-xs leading-relaxed">
        <For each={items()}>
          {(item) => (
            <li class="flex gap-1.5">
              <span aria-hidden="true" class="text-base-content/50">
                ·
              </span>
              <span class="min-w-0 flex-1">{item}</span>
            </li>
          )}
        </For>
      </ul>
    </Dialog>
  );
}
