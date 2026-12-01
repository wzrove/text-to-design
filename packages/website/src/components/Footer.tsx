import { REPO_URL } from '../content';
import { useLocale } from '../i18n/context';
import { WebsiteContactBar } from './Header';

export default function Footer() {
  const { d } = useLocale();

  return (
    <footer class="border-t border-line/80 bg-panel/35">
      <div class="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-8">
        <div class="flex items-center gap-3 text-xs text-mute">
          <a href="#top" class="inline-flex items-center gap-2 text-txt">
            <img
              src="/logo.svg"
              alt=""
              width={20}
              height={20}
              class="rounded-[5px]"
            />
            <span class="font-mono font-medium">text-to-design</span>
          </a>
          <span aria-hidden="true" class="text-line">
            ·
          </span>
          <a
            href={`${REPO_URL}/blob/main/LICENSE`}
            target="_blank"
            rel="noreferrer"
            class="font-mono transition-colors hover:text-txt"
          >
            MIT © 2026 wzrove
          </a>
        </div>

        <div class="flex items-center gap-2">
          <span class="font-mono text-xs text-mute">{d().footer.contact}</span>
          <WebsiteContactBar popoverSide="top" />
        </div>
      </div>
    </footer>
  );
}
