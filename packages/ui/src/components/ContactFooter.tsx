import Bug from '@lucide/solid/icons/bug';
import Coffee from '@lucide/solid/icons/coffee';
import {
  ContactFooter as BaseContactFooter,
  QQ_GROUP,
} from 'text-to-design-components';
import logoUrl from '../../logo.svg';
import { t } from '../i18n/useLocale';
import { showToast } from '../utils/toast';

export default function ContactFooter() {
  return (
    <BaseContactFooter
      dataTour="contact"
      class="px-1"
      logoSrc={logoUrl}
      feedbackIcon={<Bug size={14} />}
      coffeeIcon={<Coffee size={14} />}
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
  );
}
