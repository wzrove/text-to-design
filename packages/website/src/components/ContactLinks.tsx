import Bug from '@lucide/solid/icons/bug';
import Check from '@lucide/solid/icons/check';
import Coffee from '@lucide/solid/icons/coffee';
import { createSignal, onCleanup, Show } from 'solid-js';
import {
  ISSUE_URL,
  QQ_GROUP,
  REPO_URL,
  SPONSOR_QR_PATH,
  XHS_URL,
} from '../content';
import { useLocale } from '../i18n/context';
import Tooltip from './Tooltip';

function GitHubIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55v-2.16c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.66.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

function XiaohongshuIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="5"
        stroke="currentColor"
        stroke-width="1.8"
      />
      <path
        d="M8.5 7.2 6.8 10.6h2.6l-1.9 3.6h2.8M6.5 16.5h4.2M12.2 8.2h5.3M14.85 8.2v8M11.8 16.2h6"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

function QqIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M21.39 15.04c-.4-1.56-1.48-3.03-2.31-3.93.14-.62.21-1.27.21-1.94C19.29 4.74 16.03 2 12 2S4.71 4.74 4.71 9.17c0 .67.07 1.32.21 1.94-.83.9-1.91 2.37-2.31 3.93-.47 1.82.11 2.66.71 2.75.47.07 1.07-.37 1.66-1.15.32.78.82 1.48 1.47 2.02-.77.41-1.35.95-1.35 1.54 0 .99 1.64 1.8 3.66 1.8 1.32 0 2.48-.34 3.12-.86.08.01.16.01.24.01s.16 0 .24-.01c.64.52 1.8.86 3.12.86 2.02 0 3.66-.81 3.66-1.8 0-.59-.58-1.13-1.35-1.54.65-.54 1.15-1.24 1.47-2.02.59.78 1.19 1.22 1.66 1.15.6-.09 1.18-.93.71-2.75Z" />
    </svg>
  );
}

const GHOST_ICON =
  'inline-flex h-8 w-8 items-center justify-center rounded-lg text-mute transition-colors duration-150 hover:bg-raise active:scale-95';

/** 无边框轻量化联系图标组，顶栏与页脚共用，靠 popoverSide 控制二维码展开方向 */
export default function ContactLinks(props: {
  class?: string;
  popoverSide?: 'top' | 'bottom';
}) {
  const { d, f } = useLocale();
  const [qqCopied, setQqCopied] = createSignal(false);
  const [qrHovered, setQrHovered] = createSignal(false);
  const [qrPinned, setQrPinned] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const showQr = () => qrHovered() || qrPinned();
  const side = () => props.popoverSide ?? 'bottom';

  async function copyQq() {
    try {
      await navigator.clipboard.writeText(QQ_GROUP);
      setQqCopied(true);
      clearTimeout(timer);
      timer = setTimeout(() => setQqCopied(false), 1800);
    } catch {
      setQqCopied(false);
    }
  }

  onCleanup(() => clearTimeout(timer));

  return (
    <div
      class={`flex items-center gap-0.5 ${props.class ?? ''}`}
      aria-label={d().footer.contact}
    >
      <Tooltip tip={d().footer.contactItems.github} position={side()}>
        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer"
          aria-label={d().footer.contactItems.github}
          class={`${GHOST_ICON} hover:text-txt`}
        >
          <GitHubIcon />
        </a>
      </Tooltip>

      <Tooltip tip={d().footer.contactItems.feedback} position={side()}>
        <a
          href={ISSUE_URL}
          target="_blank"
          rel="noreferrer"
          aria-label={d().footer.contactItems.feedback}
          class={`${GHOST_ICON} hover:text-txt`}
        >
          <Bug size={15} aria-hidden="true" />
        </a>
      </Tooltip>

      <Tooltip tip={d().footer.contactItems.xhs} position={side()}>
        <a
          href={XHS_URL}
          target="_blank"
          rel="noreferrer"
          aria-label={d().footer.contactItems.xhs}
          class={`${GHOST_ICON} hover:text-[#FF2442]`}
        >
          <XiaohongshuIcon />
        </a>
      </Tooltip>

      <Tooltip
        tip={
          qqCopied()
            ? f(d().footer.contactItems.qqCopied, { qq: QQ_GROUP })
            : f(d().footer.contactItems.qqTip, { qq: QQ_GROUP })
        }
        position={side()}
      >
        <button
          type="button"
          onClick={copyQq}
          aria-label={f(d().footer.contactItems.qqTip, { qq: QQ_GROUP })}
          class={`${GHOST_ICON} hover:text-[#12B7F5]`}
        >
          <Show when={qqCopied()} fallback={<QqIcon />}>
            <Check size={15} class="text-success" aria-hidden="true" />
          </Show>
        </button>
      </Tooltip>

      <div
        class="relative"
        onMouseEnter={() => setQrHovered(true)}
        onMouseLeave={() => setQrHovered(false)}
      >
        <button
          type="button"
          onClick={() => setQrPinned((v) => !v)}
          aria-label={d().footer.contactItems.coffeeTip}
          aria-expanded={showQr() ? 'true' : 'false'}
          class={`${GHOST_ICON} hover:text-warning`}
        >
          <Coffee size={15} aria-hidden="true" />
        </button>

        <Show when={showQr()}>
          <div
            role="tooltip"
            class={
              'absolute right-0 z-50 w-[180px] rounded-xl border border-line bg-panel p-3 text-center shadow-[var(--shadow-panel)] ' +
              (side() === 'top' ? 'bottom-full mb-2' : 'top-full mt-2')
            }
          >
            <p class="text-[11px] font-medium text-txt">
              {d().footer.contactItems.coffeeTip}
            </p>
            <div class="relative mx-auto mt-2 inline-block rounded-lg border border-line/60 bg-white p-1.5 text-neutral-900">
              <svg
                width="136"
                height="136"
                viewBox="-2 -2 45 45"
                shape-rendering="crispEdges"
                fill="currentColor"
                role="img"
                aria-label={d().footer.contactItems.coffeeQrLabel}
              >
                <path d={SPONSOR_QR_PATH} />
              </svg>
              <img
                src="/logo.svg"
                alt=""
                aria-hidden="true"
                class="pointer-events-none absolute top-1/2 left-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded bg-white p-0.5 shadow-sm"
              />
            </div>
          </div>
        </Show>
      </div>
    </div>
  );
}
