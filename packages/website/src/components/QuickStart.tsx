import ArrowRight from '@lucide/solid/icons/arrow-right';
import ChevronDown from '@lucide/solid/icons/chevron-down';
import { createSignal, For, Show } from 'solid-js';
import { MCP_COMMAND, PLATFORMS, type Platform } from '../content';
import { useLocale } from '../i18n/context';
import CopyButton from './CopyButton';
import Section from './Section';

/**
 * 按真实先后顺序组织两步上手流程：
 * 第一步先发给 AI 注册 MCP 并下载插件包到本地（或手动从 Releases 下载），
 * 第二步再在对应设计软件中导入本地 manifest.json 并重启 AI 会话。
 */
export default function QuickStart(props: { releasesUrl: string }) {
  const { d } = useLocale();
  const [current, setCurrent] = createSignal<Platform>(PLATFORMS[0]);
  const text = () => d().platforms.items[current().id];

  function onTabKeyDown(e: KeyboardEvent, index: number) {
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (index + 1) % PLATFORMS.length;
    else if (e.key === 'ArrowLeft')
      nextIdx = (index - 1 + PLATFORMS.length) % PLATFORMS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = PLATFORMS.length - 1;
    if (nextIdx === -1) return;
    e.preventDefault();
    const target = PLATFORMS[nextIdx];
    setCurrent(target);
    document.getElementById(`platform-tab-${target.id}`)?.focus();
  }

  return (
    <Section
      id="install"
      index={d().install.index}
      title={d().install.title}
      lead={d().install.lead}
    >
      <div
        data-reveal="up"
        class="mt-10 overflow-hidden rounded-2xl border border-line bg-panel shadow-[var(--shadow-card)]"
      >
        {/* 第一步：先让 AI 注册 MCP 并把插件包下载解压到本地 */}
        <div class="border-b border-line bg-ink/45">
          <div class="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
            <div class="max-w-2xl">
              <h3 class="text-base font-semibold text-txt">
                {d().install.steps[0].title}
              </h3>
              <p class="mt-1 text-sm leading-relaxed text-mute">
                {d().install.steps[0].body}
              </p>
            </div>
            <CopyButton
              text={d().install.prompt}
              label={d().install.copyPrompt}
            />
          </div>
          <details class="group">
            <summary class="flex list-none items-center justify-between gap-2 px-4 py-3 text-xs font-medium text-mute select-none transition-colors hover:text-txt sm:px-6 lg:px-8 [&::-webkit-details-marker]:hidden">
              <span class="font-mono">{d().install.promptLabel}</span>
              <ChevronDown
                size={15}
                aria-hidden="true"
                class="shrink-0 transition-transform duration-150 group-open:rotate-180"
              />
            </summary>
            <pre class="overflow-x-auto border-t border-line/70 px-4 py-4 font-mono text-[13px] leading-relaxed text-mute sm:px-6 lg:px-8">
              {d().install.prompt}
            </pre>
          </details>
          <div class="flex flex-wrap items-center gap-4 border-t border-line/70 px-4 py-3.5 text-sm sm:px-6 lg:px-8">
            <span class="text-mute">
              {d().install.whereLabel}
              <a
                href={props.releasesUrl}
                rel="noreferrer"
                target="_blank"
                class="ml-1.5 inline-flex items-center gap-1 text-info underline-offset-4 hover:underline"
              >
                GitHub Releases
                <ArrowRight size={14} aria-hidden="true" />
              </a>
            </span>
            <code class="ml-auto hidden font-mono text-sm text-mute sm:inline">
              {MCP_COMMAND}
            </code>
          </div>
        </div>

        {/* 第二步：插件已落到本地后，按平台导入 manifest.json 并重启 AI 会话 */}
        <div class="p-4 sm:p-6 lg:p-8">
          <div class="max-w-2xl">
            <h3 class="text-base font-semibold text-txt">
              {d().install.steps[1].title}
            </h3>
            <p class="mt-1 text-sm leading-relaxed text-mute">
              {d().install.steps[1].body}
            </p>
          </div>

          <div
            id="platform-panel"
            role="tabpanel"
            aria-labelledby={`platform-tab-${current().id}`}
            class="mt-6 grid gap-6 lg:grid-cols-[1fr_1.15fr]"
          >
            <div class="min-w-0">
              <div
                role="tablist"
                aria-label={d().platforms.tablistAria}
                class="inline-flex flex-wrap gap-1.5 rounded-lg border border-line bg-raise p-1"
              >
                <For each={PLATFORMS}>
                  {(platform, i) => (
                    <button
                      id={`platform-tab-${platform.id}`}
                      type="button"
                      role="tab"
                      aria-controls="platform-panel"
                      aria-selected={
                        current().id === platform.id ? 'true' : 'false'
                      }
                      tabindex={current().id === platform.id ? 0 : -1}
                      onClick={() => setCurrent(platform)}
                      onKeyDown={(e) => onTabKeyDown(e, i())}
                      class={
                        'rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-150 ' +
                        (current().id === platform.id
                          ? 'bg-primary text-primary-content shadow-xs'
                          : 'text-mute hover:text-txt')
                      }
                    >
                      {d().platforms.items[platform.id].name}
                    </button>
                  )}
                </For>
              </div>

              <div class="mt-5 rounded-lg border border-line bg-ink px-3.5 py-3">
                <p class="font-mono text-sm text-mute">
                  {d().platforms.manifestLabel}
                </p>
                <div class="mt-2 flex flex-wrap items-center gap-2">
                  <code class="font-mono text-sm break-all text-code">
                    {current().manifest}
                  </code>
                  <CopyButton
                    text={current().manifest}
                    label={d().platforms.copyManifest}
                    class="ml-auto"
                  />
                </div>
              </div>

              <p class="mt-4 text-sm leading-relaxed text-mute">
                {text().chips.join(' · ')}
              </p>
            </div>

            <div class="flex min-w-0 flex-col justify-center">
              <ol class="space-y-3">
                <For each={text().steps}>
                  {(step, i) => (
                    <li class="flex items-start gap-3 text-base">
                      <span class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-raise font-mono text-sm text-txt">
                        {i() + 1}
                      </span>
                      <span class="leading-relaxed text-body">{step}</span>
                    </li>
                  )}
                </For>
              </ol>
              <Show when={current().id === 'mastergo'}>
                <p class="mt-3 pl-9 text-sm text-mute">
                  {d().platforms.mastergoNote}
                </p>
              </Show>
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}
