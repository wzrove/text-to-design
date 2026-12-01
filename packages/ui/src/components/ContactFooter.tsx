import { Bug, Coffee } from '@lucide/solid';
import { ContactBar, QQ_GROUP } from 'text-to-design-components';
import logoUrl from '../../logo.svg';
import { t } from '../i18n/useLocale';
import { showToast } from '../utils/toast';

const QR_PANEL =
  'absolute right-0 bottom-full z-50 mb-1.5 w-[164px] rounded-box border border-base-300 bg-base-100 p-2.5 text-center text-base-content shadow-xl';
const QR_TITLE = 'text-[11px] font-medium text-base-content/85';
const QR_WRAP =
  'relative mx-auto mt-1.5 inline-block rounded-md border border-base-300/60 bg-white p-1.5 text-neutral-900';

export default function ContactFooter() {
  return (
    <footer
      data-tour="contact"
      class="flex shrink-0 items-center justify-between px-1 text-[11px] text-base-content/45"
    >
      <span>{t('header.contact')}</span>
      <ContactBar
        tooltipVariant="daisy"
        popoverSide="top"
        logoSrc={logoUrl}
        feedbackIcon={<Bug size={14} />}
        coffeeIcon={<Coffee size={14} />}
        itemClass="btn btn-ghost btn-xs px-1 text-base-content/55"
        githubHoverClass="hover:text-base-content"
        feedbackHoverClass="hover:text-base-content"
        qrPanelClass={QR_PANEL}
        qrTitleClass={QR_TITLE}
        qrWrapClass={QR_WRAP}
        qrBackdropClass="fixed inset-0 z-40 cursor-default"
        qrHoverOnFocus
        qrDismissOnEscape
        onQqCopyResult={(ok) => {
          showToast(
            ok
              ? t('contact.qq.copied', { qq: QQ_GROUP })
              : t('toast.copy.failed'),
            ok ? 'success' : 'error',
          );
        }}
        labels={{
          group: t('header.contact'),
          github: t('contact.github'),
          feedback: t('contact.feedback'),
          xhs: t('contact.xhs'),
          qqTip: t('contact.qq.tip', { qq: QQ_GROUP }),
          coffeeTip: t('contact.coffee.tip'),
          coffeeQrLabel: t('contact.coffee.qrLabel'),
        }}
      />
    </footer>
  );
}
