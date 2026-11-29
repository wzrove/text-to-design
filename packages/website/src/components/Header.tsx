import Download from '@lucide/solid/icons/download';
import Monitor from '@lucide/solid/icons/monitor';
import Moon from '@lucide/solid/icons/moon';
import Sun from '@lucide/solid/icons/sun';
import { For, Match, Switch } from 'solid-js';
import { LOCALES, useLocale } from '../i18n/context';
import { createScrollProgress } from '../motion';
import { createTheme } from '../theme';
import ContactLinks from './ContactLinks';
import Tooltip from './Tooltip';

const LOCALE_SHORT: Record<(typeof LOCALES)[number], string> = {
  'zh-CN': '中',
  en: 'EN',
};

export default function Header(props: {
  releasesUrl: string;
  repoUrl: string;
}) {
  const { d, f, locale, setLocale } = useLocale();
  const progress = createScrollProgress();
  const theme = createTheme();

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
          <ContactLinks class="hidden md:flex" popoverSide="bottom" />

          <span
            aria-hidden="true"
            class="mx-1 hidden h-4 w-px bg-line/80 md:inline-block"
          />

          <div
            role="group"
            aria-label={d().header.langAria}
            class="flex items-center rounded-lg bg-raise/70 p-0.5"
          >
            <For each={LOCALES}>
              {(code) => (
                <button
                  type="button"
                  onClick={() => setLocale(code)}
                  aria-pressed={locale() === code ? 'true' : 'false'}
                  class={
                    'rounded-md px-2 py-1 text-[13px] transition-colors duration-150 ' +
                    (locale() === code
                      ? 'bg-panel font-medium text-txt shadow-xs'
                      : 'text-mute hover:text-txt')
                  }
                >
                  {LOCALE_SHORT[code]}
                </button>
              )}
            </For>
          </div>

          <Tooltip
            tip={f(d().header.themeTitle, {
              mode: d().header.theme[theme.mode()],
            })}
            position="bottom"
          >
            <button
              type="button"
              onClick={theme.cycle}
              aria-label={f(d().header.themeAria, {
                mode: d().header.theme[theme.mode()],
              })}
              class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-mute transition-colors duration-150 hover:bg-raise hover:text-txt active:scale-95"
            >
              <Switch>
                <Match when={theme.mode() === 'system'}>
                  <Monitor size={15} aria-hidden="true" />
                </Match>
                <Match when={theme.mode() === 'light'}>
                  <Sun size={15} aria-hidden="true" />
                </Match>
                <Match when={theme.mode() === 'dark'}>
                  <Moon size={15} aria-hidden="true" />
                </Match>
              </Switch>
            </button>
          </Tooltip>

          <a
            href={props.releasesUrl}
            rel="noreferrer"
            target="_blank"
            aria-label={d().header.download}
            class="btn-primary ml-0.5 h-8 px-2.5 text-[13px] sm:ml-1 sm:px-3.5"
          >
            <Download size={14} aria-hidden="true" />
            <span class="hidden sm:inline">{d().header.download}</span>
          </a>
        </div>
      </div>
    </header>
  );
}
