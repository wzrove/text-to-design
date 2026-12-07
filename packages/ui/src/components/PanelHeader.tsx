import ArrowUpCircle from '@lucide/solid/icons/circle-arrow-up';
import Code2 from '@lucide/solid/icons/code-xml';
import Lock from '@lucide/solid/icons/lock';
import Minimize2 from '@lucide/solid/icons/minimize-2';
import Monitor from '@lucide/solid/icons/monitor';
import Moon from '@lucide/solid/icons/moon';
import MoreHorizontal from '@lucide/solid/icons/ellipsis';
import PenTool from '@lucide/solid/icons/pen-tool';
import Sun from '@lucide/solid/icons/sun';
import Unlock from '@lucide/solid/icons/lock-open';
import { createMemo, Show } from 'solid-js';
import {
  Button,
  IconActionButton,
  PopoverMenu,
  SegmentedControl,
  StatusBadge,
  type StatusTone,
  ThemeCycleButton,
  Tooltip,
  toggleTone,
} from 'text-to-design-components';
import {
  type CopyRequest,
  LOCALES,
  type Locale,
  type MessageKey,
} from 'text-to-design-shared';
import logoUrl from '../../logo.svg';
import { useBridge } from '../bridge/useBridge';
import { locale, selectLocale, t } from '../i18n/useLocale';
import { type ThemePref, themePref, toggleTheme } from '../theme';
import {
  TOGGLE_ACTIVE,
  TOGGLE_IDLE,
  TOGGLE_TRACK,
} from '../utils/toggleStyles';

const MAX_UNREAD_SHOWN = 99;

const NEXT_THEME_TIP: Record<ThemePref, MessageKey> = {
  system: 'header.theme.toLight',
  light: 'header.theme.toDark',
  dark: 'header.theme.toSystem',
};

export interface PanelHeaderProps {
  copyMode: CopyRequest['mode'];
  hasUpgrade: boolean;
  unread: number;
  logOpen: boolean;
  cameraLocked: boolean;
  onModeChange: (mode: CopyRequest['mode']) => void;
  onOpenUpgrade: () => void;
  onOpenLog: () => void;
  onOpenConsent: () => void;
  onStartTour: () => void;
  onToggleCameraLock: () => void;
  onMinimize: () => void;
  upgradeRef?: (el: HTMLButtonElement) => void;
  logTriggerRef?: (el: HTMLButtonElement) => void;
  overflowRef?: (el: HTMLButtonElement) => void;
}

export default function PanelHeader(props: PanelHeaderProps) {
  const { status, rescan, consentGranted, canResize } = useBridge();

  const statusMeta = createMemo<{
    tone: StatusTone;
    dotClass?: string;
    spinning?: boolean;
    label: string;
    tip: string;
  }>(() => {
    const s = status();
    if (s === 'connected') {
      return {
        tone: 'neutral',
        dotClass: 'text-success',
        label: t('status.connected.label'),
        tip: t('status.connected.title'),
      };
    }
    if (s === 'connecting') {
      return {
        tone: 'info',
        spinning: true,
        label: t('status.connecting.label'),
        tip: t('status.connecting.title'),
      };
    }
    if (s === 'superseded') {
      return {
        tone: 'warning',
        label: t('status.superseded.label'),
        tip: t('status.superseded.title'),
      };
    }
    return {
      tone: 'warning',
      label: t('status.waiting.label'),
      tip: t('status.waiting.title'),
    };
  });

  const themeTip = () => t(NEXT_THEME_TIP[themePref()]);

  return (
    <header class="flex shrink-0 items-center gap-2">
      <div data-tour="status" class="flex shrink-0 items-center gap-1.5">
        <StatusBadge
          label={statusMeta().label}
          tip={statusMeta().tip}
          tone={statusMeta().tone}
          dotClass={statusMeta().dotClass}
          spinning={statusMeta().spinning}
          tooltipVariant="daisy"
        />

        <Show when={status() !== 'connected'}>
          <Button
            variant="ghost"
            size="xs"
            tooltipVariant="daisy"
            tooltipClass="shrink-0"
            tip={
              status() === 'superseded'
                ? t('header.reclaim.title')
                : t('header.retry.title')
            }
            class="shrink-0 px-1.5 text-base-content/70 hover:text-base-content"
            onClick={() => rescan()}
          >
            {status() === 'superseded'
              ? t('header.reclaim')
              : t('header.retry')}
          </Button>
        </Show>
      </div>

      <div class="shrink-0">
        <SegmentedControl
          value={props.copyMode}
          onChange={props.onModeChange}
          label={t('selection.code.modeLabel')}
          class="flex shrink-0 items-center gap-0.5"
          itemClass="btn btn-ghost btn-xs border border-transparent px-1 hover:bg-base-content/10"
          activeItemClass="text-base-content"
          idleItemClass={TOGGLE_IDLE}
          indicatorClass={`rounded-[var(--radius-field)] border ${TOGGLE_ACTIVE}`}
          tooltipVariant="daisy"
          tooltipClass="shrink-0"
          options={[
            {
              value: 'design',
              icon: <PenTool size={14} />,
              tip: t('selection.code.design'),
              ariaLabel: t('selection.code.design'),
              dataTour: 'mode-design',
            },
            {
              value: 'code',
              icon: <Code2 size={14} />,
              tip: t('selection.code.code'),
              ariaLabel: t('selection.code.code'),
              dataTour: 'mode-code',
            },
          ]}
        />
      </div>

      <div class="ml-auto flex shrink-0 items-center gap-0.5">
        <Show when={props.hasUpgrade}>
          <IconActionButton
            ref={props.upgradeRef}
            icon={<ArrowUpCircle size={14} />}
            label={t('upgrade.title')}
            tip={t('upgrade.title')}
            tooltipVariant="daisy"
            class="btn btn-ghost btn-xs shrink-0 px-1 text-warning hover:text-warning"
            onClick={() => props.onOpenUpgrade()}
          />
        </Show>

        <div data-tour="log" class="shrink-0">
          <Button
            variant="ghost"
            size="xs"
            tooltipVariant="daisy"
            tooltipClass="shrink-0"
            tip={t('log.trigger.title')}
            ref={props.logTriggerRef}
            class={`shrink-0 gap-1 px-2 ${
              props.unread > 0
                ? 'border border-error/25 bg-error/10 text-error hover:bg-error/25'
                : 'text-base-content/60 hover:text-base-content/80'
            }`}
            aria-label={
              props.unread > 0
                ? t('log.trigger.unread', { count: props.unread })
                : t('log.trigger')
            }
            aria-haspopup="dialog"
            aria-expanded={props.logOpen ? 'true' : 'false'}
            onClick={() => props.onOpenLog()}
          >
            <svg
              class="size-3.5 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M4 17l6-6-6-6" />
              <path d="M12 19h8" />
            </svg>
            <Show
              when={props.unread > 0}
              fallback={<span>{t('log.trigger')}</span>}
            >
              <span class="font-mono tabular-nums">
                {props.unread > MAX_UNREAD_SHOWN
                  ? `${MAX_UNREAD_SHOWN}+`
                  : String(props.unread)}
              </span>
              <span>{t('log.trigger.unit')}</span>
            </Show>
          </Button>
          <span role="status" aria-live="polite" class="sr-only">
            {props.unread > 0
              ? t('log.trigger.announce', { count: props.unread })
              : ''}
          </span>
        </div>

        <div data-tour="more" class="shrink-0">
          <PopoverMenu
            ref={props.overflowRef}
            triggerIcon={<MoreHorizontal size={14} />}
            triggerLabel={t('header.more')}
            triggerTip={t('header.more')}
            panelTour="more-menu"
            tooltipVariant="daisy"
          >
            {(closeMenu) => (
              <>
                <div class="flex items-center justify-between gap-2 rounded px-2 py-1">
                  <span class="text-base-content/70">{t('menu.tour')}</span>
                  <Button
                    variant="ghost"
                    size="xs"
                    role="menuitem"
                    class="px-2 text-base-content/70 hover:text-base-content"
                    onClick={() => {
                      closeMenu();
                      props.onStartTour();
                    }}
                  >
                    {t('menu.tour.start')}
                  </Button>
                </div>
                <div class="flex items-center justify-between gap-2 rounded px-2 py-1">
                  <span class="text-base-content/70">
                    {t('menu.telemetry')}
                  </span>
                  <Button
                    variant="ghost"
                    size="xs"
                    role="menuitem"
                    class={`px-2 ${
                      consentGranted()
                        ? 'text-success'
                        : 'text-base-content/50 hover:text-base-content'
                    }`}
                    onClick={() => {
                      closeMenu();
                      props.onOpenConsent();
                    }}
                  >
                    {consentGranted()
                      ? t('telemetry.state.on')
                      : t('telemetry.state.off')}
                  </Button>
                </div>

                <div class="my-1 h-px bg-base-300" aria-hidden="true" />

                <div class="flex items-center justify-between gap-2 rounded px-2 py-1">
                  <span class="text-base-content/70">
                    {t('menu.cameraLock')}
                  </span>
                  <IconActionButton
                    icon={
                      props.cameraLocked ? (
                        <Lock size={14} />
                      ) : (
                        <Unlock size={14} />
                      )
                    }
                    label={
                      props.cameraLocked
                        ? t('header.cameraLock.locked')
                        : t('header.cameraLock.unlocked')
                    }
                    tip={
                      props.cameraLocked
                        ? t('header.cameraLock.title.locked')
                        : t('header.cameraLock.title.unlocked')
                    }
                    tooltipVariant="daisy"
                    pressed={props.cameraLocked}
                    class={`btn btn-ghost btn-xs shrink-0 border px-1 ${toggleTone(
                      props.cameraLocked,
                      {
                        active: `${TOGGLE_ACTIVE} hover:bg-base-content/20`,
                        idle: TOGGLE_IDLE,
                      },
                    )}`}
                    onClick={() => props.onToggleCameraLock()}
                  />
                </div>

                <div class="flex items-center justify-between gap-2 rounded px-2 py-1">
                  <span class="text-base-content/70">{t('menu.theme')}</span>
                  <Tooltip variant="daisy" tip={themeTip()}>
                    <ThemeCycleButton
                      mode={themePref()}
                      icons={{
                        system: <Monitor size={14} />,
                        light: <Sun size={14} />,
                        dark: <Moon size={14} />,
                      }}
                      label={themeTip()}
                      onCycle={toggleTheme}
                      class="btn btn-ghost btn-xs shrink-0 px-1 text-base-content/60 hover:text-base-content"
                    />
                  </Tooltip>
                </div>

                <div class="flex items-center justify-between gap-2 rounded px-2 py-1">
                  <span class="text-base-content/70">{t('menu.locale')}</span>
                  <SegmentedControl
                    options={LOCALES.map((value) => ({
                      value,
                      label: t(`locale.abbr.${value}`),
                      ariaLabel: t(`locale.${value}`),
                    }))}
                    value={locale()}
                    label={t('locale.menu')}
                    onChange={(value) => {
                      if (value !== locale()) selectLocale(value as Locale);
                    }}
                    class={`flex shrink-0 items-center gap-0.5 ${TOGGLE_TRACK}`}
                    itemClass="cursor-pointer rounded border border-transparent px-1.5 py-0.5 font-mono text-[10px] leading-none transition-colors"
                    activeItemClass="text-base-content"
                    idleItemClass={TOGGLE_IDLE}
                    indicatorClass={`rounded border ${TOGGLE_ACTIVE}`}
                  />
                </div>
              </>
            )}
          </PopoverMenu>
        </div>

        <Show when={canResize()}>
          <div data-tour="minimize" class="shrink-0">
            <IconActionButton
              tooltipVariant="daisy"
              tip={t('header.minimize.title')}
              label={t('header.minimize')}
              class="btn btn-ghost btn-xs group shrink-0 px-1 text-base-content/60 hover:text-base-content"
              onClick={() => props.onMinimize()}
              icon={
                <span class="relative block h-4 w-4">
                  <Minimize2
                    size={14}
                    class="absolute inset-0 m-auto transition-all duration-200 group-hover:scale-50 group-hover:opacity-0"
                  />
                  <span class="absolute inset-0 block scale-50 overflow-hidden opacity-0 transition-all duration-200 group-hover:scale-100 group-hover:opacity-100">
                    <img
                      src={logoUrl}
                      alt=""
                      draggable={false}
                      class="absolute top-[-2px] left-[-2px] h-5 w-5 max-w-none"
                    />
                  </span>
                </span>
              }
            />
          </div>
        </Show>
      </div>
    </header>
  );
}
