import { createMemo } from 'solid-js';
import { SpotlightTour, type SpotlightStep } from 'text-to-design-components';
import { useBridge } from '../bridge/useBridge';
import { t } from '../i18n/useLocale';

export default function OnboardingTour(props: {
  open: boolean;
  onFinish: () => void;
}) {
  const { canResize, status } = useBridge();

  const closeMoreMenu = (): void => {
    document
      .querySelector<HTMLButtonElement>(
        '[data-tour="more"] button[aria-expanded="true"]',
      )
      ?.click();
  };

  const steps = createMemo<SpotlightStep[]>(() => {
    const all: (SpotlightStep & { requiresResize?: boolean })[] = [
      status() === 'disconnected'
        ? {
            selector: '[data-tour="connection-copy"]',
            title: t('tour.step.connection.title'),
            body: t('tour.step.connection.body'),
            requireClick: true,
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
      },
      {
        selector: '[data-tour="mode-code"]',
        title: t('tour.step.modeCode.title'),
        body: t('tour.step.modeCode.body'),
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
        onEnter: closeMoreMenu,
        requireClick: true,
      },
      {
        selector: '[data-tour="more-menu"]',
        title: t('tour.step.more.menu.title'),
        body: t('tour.step.more.menu.body'),
      },
      {
        selector: '[data-tour="minimize"]',
        title: t('tour.step.minimize.title'),
        body: t('tour.step.minimize.body'),
        onEnter: closeMoreMenu,
        requiresResize: true,
      },
      {
        selector: '[data-tour="contact"]',
        title: t('tour.step.contact.title'),
        body: t('tour.step.contact.body'),
        onEnter: closeMoreMenu,
      },
    ];
    return canResize() ? all : all.filter((s) => !s.requiresResize);
  });

  return (
    <SpotlightTour
      open={props.open}
      steps={steps()}
      onFinish={() => {
        closeMoreMenu();
        props.onFinish();
      }}
      labels={{
        dialog: t('tour.dialog.label'),
        skip: t('tour.skip'),
        prev: t('tour.prev'),
        next: t('tour.next'),
        done: t('tour.done'),
        clickHint: t('tour.clickHint'),
      }}
    />
  );
}
