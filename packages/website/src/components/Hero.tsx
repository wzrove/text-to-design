import Check from '@lucide/solid/icons/check';
import Copy from '@lucide/solid/icons/copy';
import { createSignal, onCleanup, Show } from 'solid-js';
import { copyText } from '../clipboard';
import { useLocale } from '../i18n/context';
import { revealDelay } from '../motion';

export default function Hero(props: { releasesUrl: string; repoUrl: string }) {
  const { d, f } = useLocale();
  const [promptCopied, setPromptCopied] = createSignal(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  const titleParts = () => {
    const raw = d().hero.title;
    const idx = raw.indexOf('{brand}');
    if (idx === -1) return { before: raw, after: '' };
    return { before: raw.slice(0, idx), after: raw.slice(idx + 7) };
  };

  async function copyForAi() {
    const ok = await copyText(d().install.prompt);
    setPromptCopied(ok);
    if (ok) {
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => setPromptCopied(false), 2000);
    }
  }

  onCleanup(() => clearTimeout(copyTimer));

  return (
    <section
      id="top"
      data-repo={props.repoUrl}
      data-releases={props.releasesUrl}
      class="relative overflow-hidden px-4 pt-24 pb-10 sm:px-8 sm:pt-36 sm:pb-16"
    >
      {/* 顶部极柔棚拍顶光，零粒子零网格，让排版与画布工作台成为绝对主角 */}
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[min(92vw,960px)] -translate-x-1/2 rounded-full blur-3xl [background:radial-gradient(ellipse_at_center,color-mix(in_oklab,var(--color-info)_10%,transparent)_0%,color-mix(in_oklab,var(--color-brand)_7%,transparent)_45%,transparent_75%)]"
      />

      <div class="relative mx-auto flex w-full max-w-5xl flex-col items-center text-center">
        <h1
          data-reveal="up"
          class="text-balance text-[clamp(2rem,6.5vw,4.75rem)] leading-[1.2] font-bold tracking-[-0.04em] text-txt sm:leading-[1.12]"
        >
          {titleParts().before}
          <span class="relative mx-1.5 inline-block border border-info/60 bg-info/[0.07] px-3 py-0.5 leading-[1.06] text-txt transition-colors duration-200 hover:border-info hover:bg-info/12">
            {d().hero.titleBrand}
            <span
              aria-hidden="true"
              class="pointer-events-none absolute -top-[4px] -left-[4px] h-[7px] w-[7px] border border-info bg-panel"
            />
            <span
              aria-hidden="true"
              class="pointer-events-none absolute -top-[4px] -right-[4px] h-[7px] w-[7px] border border-info bg-panel"
            />
            <span
              aria-hidden="true"
              class="pointer-events-none absolute -bottom-[4px] -left-[4px] h-[7px] w-[7px] border border-info bg-panel"
            />
            <span
              aria-hidden="true"
              class="pointer-events-none absolute -right-[4px] -bottom-[4px] h-[7px] w-[7px] border border-info bg-panel"
            />
            {/* 右下角轻停一枚精致矢量光标，点题 AI 正在选中画布 */}
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 16 16"
              fill="none"
              class="pointer-events-none absolute -right-4 -bottom-4 text-info drop-shadow-sm"
            >
              <path
                d="M2 1.5L13.5 7.5L8.2 9.1L6.2 14.5L2 1.5Z"
                fill="currentColor"
                stroke="var(--color-panel)"
                stroke-width="1.2"
                stroke-linejoin="round"
              />
            </svg>
          </span>
          {titleParts().after}
        </h1>

        <p
          data-reveal="up"
          style={revealDelay(1, 70)}
          class="mt-6 max-w-[52ch] text-base leading-relaxed text-mute sm:text-lg"
        >
          {f(d().hero.lead, {
            assistants: d().hero.assistants.list.join(d().hero.assistants.sep),
          })}
        </p>

        <div
          data-reveal="up"
          style={revealDelay(2, 70)}
          class="mt-8 flex items-center justify-center"
        >
          <button
            type="button"
            onClick={copyForAi}
            class="btn-primary px-7 py-3 text-sm"
          >
            <Show
              when={promptCopied()}
              fallback={<Copy size={15} aria-hidden="true" />}
            >
              <Check size={15} aria-hidden="true" />
            </Show>
            <span aria-live="polite">
              {promptCopied() ? d().hero.ctaCopied : d().hero.ctaCopyAi}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
