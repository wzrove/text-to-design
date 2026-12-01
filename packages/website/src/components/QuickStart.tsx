import ArrowRight from '@lucide/solid/icons/arrow-right';
import Check from '@lucide/solid/icons/check';
import ChevronDown from '@lucide/solid/icons/chevron-down';
import Copy from '@lucide/solid/icons/copy';
import { createSignal, For, Show } from 'solid-js';
import {
  Button,
  CollapsibleSection,
  CopyButton,
  flipGroup,
  PageSection,
  SegmentedControl,
} from 'text-to-design-components';
import { MCP_COMMAND, PLATFORMS, type Platform } from '../content';
import { useLocale } from '../i18n/context';

export default function QuickStart(props: { releasesUrl: string }) {
  const { d } = useLocale();
  const [current, setCurrent] = createSignal<Platform>(PLATFORMS[0]);
  const [promptOpen, setPromptOpen] = createSignal(false);
  const text = () => d().platforms.items[current().id];

  return (
    <PageSection
      id="install"
      index={d().install.index}
      title={d().install.title}
      lead={d().install.lead}
    >
      <div
        data-reveal="up"
        class="mt-10 overflow-hidden rounded-2xl border border-line bg-panel shadow-[var(--shadow-card)]"
      >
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
              label={d().copy.button}
              copiedLabel={d().copy.done}
              ariaLabel={d().install.copyPrompt}
              copyIcon={<Copy size={14} aria-hidden="true" />}
              copiedIcon={
                <Check size={14} class="text-success" aria-hidden="true" />
              }
            />
          </div>
          <CollapsibleSection
            variant="plain"
            open={promptOpen()}
            openChange={setPromptOpen}
            bodyId="install-prompt-body"
            header={
              <Button
                aria-expanded={promptOpen() ? 'true' : 'false'}
                aria-controls="install-prompt-body"
                onClick={() => setPromptOpen((v) => !v)}
                class="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-medium text-mute select-none transition-colors hover:text-txt sm:px-6 lg:px-8"
              >
                <span class="font-mono">{d().install.promptLabel}</span>
                <ChevronDown
                  size={15}
                  aria-hidden="true"
                  class={`shrink-0 transition-transform duration-200 ${
                    promptOpen() ? 'rotate-180' : ''
                  }`}
                />
              </Button>
            }
          >
            <pre class="overflow-x-auto border-t border-line/70 px-4 py-4 font-mono text-[13px] leading-relaxed text-mute sm:px-6 lg:px-8">
              {d().install.prompt}
            </pre>
          </CollapsibleSection>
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
              <SegmentedControl
                role="tablist"
                value={current().id}
                onChange={(id) => {
                  const target = PLATFORMS.find((p) => p.id === id);
                  if (target) setCurrent(target);
                }}
                label={d().platforms.tablistAria}
                options={PLATFORMS.map((platform) => ({
                  value: platform.id,
                  label: d().platforms.items[platform.id].name,
                  id: `platform-tab-${platform.id}`,
                  controls: 'platform-panel',
                }))}
                class="inline-flex flex-wrap gap-1.5 rounded-lg border border-line bg-raise p-1"
                itemClass="rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-150"
                activeItemClass="text-primary-content"
                idleItemClass="text-mute hover:text-txt"
                indicatorClass="rounded-md bg-primary shadow-xs"
              />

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
                    label={d().copy.button}
                    copiedLabel={d().copy.done}
                    ariaLabel={d().platforms.copyManifest}
                    copyIcon={<Copy size={14} aria-hidden="true" />}
                    copiedIcon={
                      <Check
                        size={14}
                        class="text-success"
                        aria-hidden="true"
                      />
                    }
                    class="ml-auto"
                  />
                </div>
              </div>

              <p class="mt-4 text-sm leading-relaxed text-mute">
                {text().chips.join(' · ')}
              </p>
            </div>

            <div class="flex min-w-0 flex-col justify-center">
              <ol ref={flipGroup(() => current().id)} class="space-y-3">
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
    </PageSection>
  );
}
