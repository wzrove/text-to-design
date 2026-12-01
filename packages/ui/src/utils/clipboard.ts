import { copyText } from 'text-to-design-components';
import { t } from '../i18n/useLocale';
import { showToast } from './toast';

export { copyText };

export async function copyWithToast(text: string): Promise<void> {
  const ok = await copyText(text);
  showToast(
    t(ok ? 'toast.copy.done' : 'toast.copy.failed'),
    ok ? 'success' : 'error',
  );
}
