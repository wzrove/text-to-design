import Bug from '@lucide/solid/icons/bug';
import Check from '@lucide/solid/icons/check';
import Coffee from '@lucide/solid/icons/coffee';
import Download from '@lucide/solid/icons/download';
import Monitor from '@lucide/solid/icons/monitor';
import Moon from '@lucide/solid/icons/moon';
import Sun from '@lucide/solid/icons/sun';
import type { JSX } from '@solidjs/web';
import {
  ContactBar,
  createScrollProgress,
  QQ_GROUP,
  SegmentedControl,
  ThemeCycleButton,
  type ThemeMode,
  Tooltip,
} from 'text-to-design-components';
import { LOCALES, useLocale } from '../i18n/context';
import { createTheme } from '../theme';

const LOCALE_SHORT: Record<(typeof LOCALES)[number], string> = {
  'zh-CN': '中',
  en: 'EN',
};

const LOCALE_OPTIONS = LOCALES.map((code) => ({
  value: code,
  label: LOCALE_SHORT[code],
}));

const GHOST_ICON =
  'inline-flex h-8 w-8 items-center justify-center rounded-lg text-mute transition-colors duration-150 hover:bg-raise active:scale-95';

export function WebsiteContactBar(props: {
  popoverSide: 'top' | 'bottom';
  class?: string;
}) {
  const { d, f } = useLocale();
  const side = () => props.popoverSide;

  return (
    <ContactBar
      class={`gap-0.5 ${props.class ?? ''}`}
      popoverSide={side()}
      tooltipVariant="popover"
      iconSize={15}
      resetMs={1800}
      logoSrc="/logo.svg"
      qrSize={136}
      itemClass={GHOST_ICON}
      githubHoverClass="hover:text-txt"
      feedbackHoverClass="hover:text-txt"
      coffeeHoverClass="hover:text-warning"
      feedbackIcon={<Bug size={15} aria-hidden="true" />}
      coffeeIcon={<Coffee size={15} aria-hidden="true" />}
      qqCopiedIcon={<Check size={15} class="text-success" aria-hidden="true" />}
      qrPanelClass={
        'absolute right-0 z-50 w-[180px] rounded-xl border border-line bg-panel p-3 text-center shadow-[var(--shadow-panel)] ' +
        (side() === 'top' ? 'bottom-full mb-2' : 'top-full mt-2')
      }
      qrTitleClass="text-[11px] font-medium text-txt"
      qrWrapClass="relative mx-auto mt-2 inline-block rounded-lg border border-line/60 bg-white p-1.5 text-neutral-900"
      labels={{
        group: d().footer.contact,
        github: d().footer.contactItems.github,
        feedback: d().footer.contactItems.feedback,
        xhs: d().footer.contactItems.xhs,
        qqTip: f(d().footer.contactItems.qqTip, { qq: QQ_GROUP }),
        qqCopied: f(d().footer.contactItems.qqCopied, { qq: QQ_GROUP }),
        coffeeTip: d().footer.contactItems.coffeeTip,
        coffeeQrLabel: d().footer.contactItems.coffeeQrLabel,
      }}
    />
  );
}

export default function Header(props: { releasesUrl: string }) {
  const { d, f, locale, setLocale } = useLocale();
  const progress = createScrollProgress();
  const theme = createTheme();
  const themeIcons: Record<ThemeMode, JSX.Element> = {
    system: <Monitor size={15} aria-hidden="true" />,
    light: <Sun size={15} aria-hidden="true" />,
    dark: <Moon size={15} aria-hidden="true" />,
  };

  return (
    <header
      class={[
        'fixed inset-x-0 top-0 z-30 transition-[background-color,border-color,box-shadow] duration-200',
        progress() > 0.01
          ? 'border-b border-line/80 bg-ink/85 shadow-[0_10px_30px_-24px_rgba(0,0,0,0.45)] backdrop-blur-md'
          : 'border-b border-transparent bg-transparent',
      ]}
    >
      <div class="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-3 sm:gap-3 sm:px-8 sm:py-3.5">
        <a href="#top" class="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <img
            src="/logo.svg"
            alt=""
            width={28}
            height={28}
            class="h-7 w-7 rounded-[7px] transition-transform duration-200 hover:rotate-[-8deg]"
          />
          <span class="font-mono text-sm font-semibold tracking-tight text-txt sm:text-base">
            text-to-design
          </span>
        </a>

        <div class="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          <WebsiteContactBar popoverSide="bottom" class="hidden md:flex" />

          <span
            aria-hidden="true"
            class="mx-1 hidden h-4 w-px bg-line/80 md:inline-block"
          />

          <SegmentedControl
            options={LOCALE_OPTIONS}
            value={locale()}
            onChange={setLocale}
            label={d().header.langAria}
            class="flex items-center rounded-lg bg-raise/70 p-0.5"
            itemClass="rounded-md px-2 py-1 text-[13px] transition-colors duration-150"
            activeItemClass="font-medium text-txt"
            idleItemClass="text-mute hover:text-txt"
            indicatorClass="rounded-md bg-panel shadow-xs"
          />

          <Tooltip
            tip={f(d().header.themeTitle, {
              mode: d().header.theme[theme.mode()],
            })}
            position="bottom"
          >
            <ThemeCycleButton
              mode={theme.mode()}
              icons={themeIcons}
              label={f(d().header.themeAria, {
                mode: d().header.theme[theme.mode()],
              })}
              onCycle={theme.cycle}
              class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-mute transition-colors duration-150 hover:bg-raise hover:text-txt active:scale-95"
            />
          </Tooltip>

          <a
            href={props.releasesUrl}
            rel="noreferrer"
            target="_blank"
            aria-label={d().header.download}
            class="site-btn-primary ml-0.5 h-8 px-2.5 text-[13px] sm:ml-1 sm:px-3.5"
          >
            <Download size={14} aria-hidden="true" />
            <span class="hidden sm:inline">{d().header.download}</span>
          </a>
        </div>
      </div>
    </header>
  );
}
