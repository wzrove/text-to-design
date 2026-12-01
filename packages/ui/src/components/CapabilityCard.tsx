import { createSignal, For, Show } from 'solid-js';
import {
  Button,
  CollapsibleSection,
  CollapsibleTrigger,
} from 'text-to-design-components';
import {
  CORE_CAPABILITIES,
  CORE_CAPABILITY_SPEC,
  HOST_CAPABILITIES,
  HOST_CAPABILITY_SPEC,
  type HostCapabilityKey,
} from 'text-to-design-shared';
import { useBridge } from '../bridge/useBridge';
import { t } from '../i18n/useLocale';

export default function CapabilityCard() {
  const { platform, capability, refreshCapabilities } = useBridge();
  const [expanded, setExpanded] = createSignal(false);

  const coreCount = () => capability()?.coreCapabilities.length ?? 0;
  const opCount = () => capability()?.platformOps.length ?? 0;
  const isOn = (cap: HostCapabilityKey): boolean =>
    capability()?.capabilities.includes(cap) ?? false;
  const onCount = (): number => HOST_CAPABILITIES.filter(isOn).length;

  return (
    <Show when={platform() !== null}>
      <CollapsibleSection
        open={expanded()}
        openChange={setExpanded}
        class="shrink-0"
        bodyId="capability-body"
        bodyClass="max-h-40 overflow-y-auto border-base-300 border-t px-2 py-1.5 text-[11px] leading-relaxed"
        header={
          <div class="flex items-center gap-2 px-2 py-1.5">
            <h2 class="shrink-0 text-xs font-bold text-base-content/70">
              {t('capability.card.title')}
            </h2>
            <Show
              when={capability()}
              fallback={
                <span class="min-w-0 flex-1 truncate text-[10px] text-base-content/60">
                  {t('capability.card.missing')}
                </span>
              }
            >
              <span
                class="badge badge-sm badge-ghost min-w-0 truncate border-base-300 font-mono text-[10px] text-base-content/60"
                title={t('capability.card.badgeTitle')}
              >
                {t('capability.card.badge', {
                  core: coreCount(),
                  host: onCount(),
                  total: HOST_CAPABILITIES.length,
                  ops: opCount(),
                })}
              </span>
            </Show>
            <CollapsibleTrigger
              open={expanded()}
              controls="capability-body"
              expandLabel={t('panel.expand')}
              collapseLabel={t('panel.collapse')}
              onClick={() => setExpanded((v) => !v)}
              class="ml-auto"
            />
          </div>
        }
      >
        <Show when={capability()}>
          <p class="text-base-content/60">{t('capability.card.coreSection')}</p>
          <ul class="mt-0.5 mb-2 flex flex-wrap gap-1">
            <For each={CORE_CAPABILITIES}>
              {(cap) => (
                <li class="rounded bg-base-200 px-1.5 py-0.5 text-base-content/80">
                  {t(CORE_CAPABILITY_SPEC[cap].labelKey)}
                </li>
              )}
            </For>
          </ul>

          <p class="text-base-content/60">{t('capability.card.hostSection')}</p>
          <ul class="mt-0.5 mb-2 space-y-0.5">
            <For each={HOST_CAPABILITIES}>
              {(cap) => (
                <li
                  class={isOn(cap) ? 'text-success' : 'text-base-content/50'}
                  title={t(
                    isOn(cap)
                      ? 'capability.card.opTitle'
                      : 'capability.card.opTitleOff',
                    { op: cap },
                  )}
                >
                  <span aria-hidden="true">{isOn(cap) ? '✓' : '—'}</span>{' '}
                  {t(HOST_CAPABILITY_SPEC[cap].labelKey)}
                  <span class="ml-1 font-mono text-[10px] text-base-content/40">
                    {cap}
                  </span>
                </li>
              )}
            </For>
          </ul>

          <div class="flex items-center gap-1">
            <p class="text-base-content/60">
              {t('capability.card.opsSection')}
            </p>
            <Button
              variant="ghost"
              size="xs"
              class="text-base-content/60"
              onClick={() => refreshCapabilities()}
            >
              {t('capability.card.refresh')}
            </Button>
          </div>
          <Show
            when={opCount() > 0}
            fallback={
              <p class="mt-0.5 text-base-content/50">
                {t('capability.card.noOps')}
              </p>
            }
          >
            <ul class="mt-0.5 space-y-0.5">
              <For each={capability()?.platformOps ?? []}>
                {(op) => (
                  <li class="truncate" title={op.description}>
                    <span class="font-mono text-base-content/80">
                      {op.name}
                    </span>
                    <span class="text-base-content/60"> {op.title}</span>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </Show>
      </CollapsibleSection>
    </Show>
  );
}
