import { createSignal, onSettled } from 'solid-js';
import { Button, PetLogo, type PetPhase } from 'text-to-design-components';
import {
  type CodeRole,
  type CopyRequest,
  PANEL_MINIMIZED_SIZE,
} from 'text-to-design-shared';
import { useBridge } from '../bridge/useBridge';
import { t } from '../i18n/useLocale';
import { copyText } from '../utils/clipboard';
import { makeCopyRequest } from '../utils/copyRequest';

export default function MinimizedPet(props: {
  mode: CopyRequest['mode'];
  roles: CodeRole[];
  onRestore: () => void;
}) {
  const { activity, status, selection, requestCopy } = useBridge();
  const [phase, setPhase] = createSignal<PetPhase | null>(null);
  let clickTimer: number | undefined;
  let phaseTimer: number | undefined;
  let copying = false;

  const clearClick = (): void => {
    if (clickTimer !== undefined) window.clearTimeout(clickTimer);
    clickTimer = undefined;
  };
  const clearPhase = (): void => {
    if (phaseTimer !== undefined) window.clearTimeout(phaseTimer);
    phaseTimer = undefined;
  };
  const flash = (next: PetPhase): void => {
    clearPhase();
    setPhase(next);
    phaseTimer = window.setTimeout(
      () => {
        phaseTimer = undefined;
        setPhase(null);
      },
      next === 'success' ? 1000 : 700,
    );
  };

  const copySelected = async (): Promise<boolean> => {
    if (status() !== 'connected') return false;
    const snapshot = selection();
    const selected = snapshot.data?.selection;
    const ids = Array.isArray(selected)
      ? selected
          .map((node) => node.id)
          .filter((id): id is string => typeof id === 'string' && id !== '')
      : [];
    if (ids.length === 0) return false;
    try {
      const request = makeCopyRequest(
        snapshot,
        props.mode,
        props.roles,
        'selection',
        ids,
      );
      const result = await requestCopy(request);
      return await copyText(result.text);
    } catch (e) {
      console.debug('[ui] 宠物单击复制失败', e); // i18n-exempt: developer console only
      return false;
    }
  };

  const runCopy = async (): Promise<void> => {
    if (copying) return;
    copying = true;
    let ok = false;
    try {
      ok = await copySelected();
    } finally {
      copying = false;
    }
    flash(ok ? 'success' : 'error');
  };

  onSettled(() => () => {
    clearClick();
    clearPhase();
  });

  return (
    <Button
      variant="ghost"
      tabindex={-1}
      class="relative h-screen w-screen overflow-hidden rounded-none p-0 hover:bg-transparent"
      onClick={() => {
        if (clickTimer !== undefined) {
          clearClick();
          return;
        }
        clickTimer = window.setTimeout(() => {
          clickTimer = undefined;
          void runCopy();
        }, 220);
      }}
      onDblClick={() => {
        clearClick();
        props.onRestore();
      }}
      title={t('pet.hint')}
      aria-label={t('pet.hint')}
    >
      <span
        class="absolute top-0 left-0 flex shrink-0 items-center justify-center"
        style={{
          width: `${PANEL_MINIMIZED_SIZE}px`,
          height: `${PANEL_MINIMIZED_SIZE}px`,
        }}
      >
        <PetLogo phase={phase() ?? activity()} />
      </span>
    </Button>
  );
}
