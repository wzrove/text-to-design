import { createMemo } from 'solid-js';
import { SpotlightTour, type SpotlightStep } from 'text-to-design-components';
import type { CopyRequest } from 'text-to-design-shared';
import { useBridge } from '../bridge/useBridge';
import { t } from '../i18n/useLocale';

export default function OnboardingTour(props: {
  open: boolean;
  onPreviewMode: (mode: CopyRequest['mode']) => void;
  onFinish: () => void;
}) {
  const { canResize, status } = useBridge();

  const steps = createMemo<SpotlightStep[]>(() => {
    const all: (SpotlightStep & { requiresResize?: boolean })[] = [
      status() === 'disconnected'
        ? {
            selector: '[data-tour="connection-guide"]',
            title: t('tour.step.connection.title'),
            body: t('tour.step.connection.body'),
          }
        : {
            selector: '[data-tour="status"]',
            title: t('tour.step.status.title'),
            body: t('tour.step.status.body'),
          },
      {
        selector: '[data-tour="mode-design"]',
        title: t('tour.step.modeDesign.title'),
        body: t('tour.step.modeDesign.body'),
        onEnter: () => props.onPreviewMode('design'),
      },
      {
        selector: '[data-tour="mode-code"]',
        title: t('tour.step.modeCode.title'),
        body: t('tour.step.modeCode.body'),
        onEnter: () => props.onPreviewMode('code'),
      },
      {
        selector: '[data-tour="selection"]',
        title: t('tour.step.selection.title'),
        body: t('tour.step.selection.body'),
      },
      {
        selector: '[data-tour="log"]',
        title: t('tour.step.log.title'),
        body: t('tour.step.log.body'),
      },
      {
        selector: '[data-tour="more"]',
        title: t('tour.step.more.title'),
        body: t('tour.step.more.body'),
      },
      {
        selector: '[data-tour="minimize"]',
        title: t('tour.step.minimize.title'),
        body: t('tour.step.minimize.body'),
        requiresResize: true,
      },
      {
        selector: '[data-tour="contact"]',
        title: t('tour.step.contact.title'),
        body: t('tour.step.contact.body'),
      },
    ];
    return canResize() ? all : all.filter((s) => !s.requiresResize);
  });

  return (
    <SpotlightTour
      open={props.open}
      steps={steps()}
      onFinish={props.onFinish}
      labels={{
        dialog: t('tour.dialog.label'),
        skip: t('tour.skip'),
        prev: t('tour.prev'),
        next: t('tour.next'),
        done: t('tour.done'),
      }}
    />
  );
}
