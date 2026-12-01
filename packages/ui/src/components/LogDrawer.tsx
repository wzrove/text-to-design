import { createEffect, createSignal, For, Show } from 'solid-js';
import {
  Button,
  CollapsibleSection,
  Presence,
  prefersReducedMotion,
} from 'text-to-design-components';
import {
  LOG_LEVEL_ORDER,
  type LogScope,
  type MessageKey,
} from 'text-to-design-shared';
import type { LogLevel } from '../bridge/types';
import { type LogEntry, useBridge } from '../bridge/useBridge';
import { t } from '../i18n/useLocale';
import { copyWithToast } from '../utils/clipboard';

type FilterKey = 'all' | LogLevel;

const RANK: Record<FilterKey, number> = {
  all: 0,
  debug: LOG_LEVEL_ORDER.debug + 1,
  info: LOG_LEVEL_ORDER.info + 1,
  warn: LOG_LEVEL_ORDER.warn + 1,
  error: LOG_LEVEL_ORDER.error + 1,
  fatal: LOG_LEVEL_ORDER.fatal + 1,
};

const LEVEL_CLASS: Record<LogLevel, string> = {
  debug: 'text-base-content/70',
  info: 'text-base-content',
  warn: 'text-warning',
  error: 'text-error',
  fatal: 'text-error',
};

const LEVEL_ACCENT: Record<LogLevel, string> = {
  debug: '',
  info: '',
  warn: 'border-l-2 border-warning',
  error: 'border-l-2 border-error bg-error/6',
  fatal: 'border-l-2 border-error bg-error/6',
};

const LEVEL_MARK: Partial<Record<LogLevel, string>> = {
  warn: '⚠ ',
  error: '✕ ',
  fatal: '✕ ',
};

const FILTERS: { key: FilterKey; label: MessageKey }[] = [
  { key: 'all', label: 'log.drawer.filter.all' },
  { key: 'info', label: 'log.drawer.filter.info' },
  { key: 'warn', label: 'log.drawer.filter.warn' },
  { key: 'error', label: 'log.drawer.filter.error' },
];

const DEFAULT_FILTER: FilterKey = 'warn';
const LONG_LINE_CHARS = 120;

const SCOPE_CLASS: Record<LogScope, string> = {
  bridge: 'badge-info',
  tool: 'badge-primary',
  daemon: 'badge-outline',
};

function LogEntryItem(props: { entry: LogEntry }) {
  const level = (): LogLevel => props.entry.level ?? 'info';
  const [expanded, setExpanded] = createSignal(false);
  const isLong = () => props.entry.message.length > LONG_LINE_CHARS;

  const content = () => (
    <>
      <span
        class={`badge badge-sm badge-soft mr-1 ${SCOPE_CLASS[props.entry.scope]}`}
      >
        {props.entry.scope}
      </span>
      {LEVEL_MARK[level()]}
      {props.entry.message}
      {props.entry.count ? (
        <span class="badge badge-sm badge-ghost ml-1 border-base-300">
          ×{props.entry.count}
        </span>
      ) : null}
    </>
  );

  const toggle = (): void => {
    const sel = window.getSelection();
    if (sel && sel.toString().length > 0) return;
    setExpanded((v) => !v);
  };

  return (
    <div
      class={`group relative flex items-start gap-1 rounded-r px-1.5 py-0.5 hover:bg-base-200 ${LEVEL_CLASS[level()]} ${LEVEL_ACCENT[level()]}`}
    >
      <span class="shrink-0 text-base-content/60">{props.entry.time}</span>
      <Show
        when={isLong()}
        fallback={
          <span class={`min-w-0 flex-1 ${LEVEL_CLASS[level()]}`}>
            {content()}
          </span>
        }
      >
        <Button
          class={`flex min-w-0 flex-1 cursor-pointer items-start gap-1 text-left ${LEVEL_CLASS[level()]}`}
          onClick={toggle}
          title={expanded() ? undefined : props.entry.message}
        >
          <span
            class={`min-w-0 flex-1 ${
              expanded()
                ? 'max-h-48 overflow-y-auto whitespace-pre-wrap break-all'
                : 'truncate'
            }`}
          >
            {content()}
          </span>
          <span
            class={`shrink-0 text-base-content/40 transition-transform duration-200 ${
              expanded() ? 'rotate-180' : ''
            }`}
          >
            ▾
          </span>
        </Button>
      </Show>
      <Button
        class="absolute top-0.5 right-0.5 z-10 rounded bg-base-100/90 px-1 text-base-content/60 text-[10px] opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 hover:text-base-content"
        onClick={() => void copyWithToast(props.entry.message)}
      >
        {t('log.drawer.copy')}
      </Button>
    </div>
  );
}

/** 底部日志抽屉（dec 0015） */
export default function LogDrawer(props: {
  open: boolean;
  onClose: () => void;
  onClosed?: () => void;
}) {
  const { log, clearLog } = useBridge();
  const [filter, setFilter] = createSignal<FilterKey>(DEFAULT_FILTER);
  const [newCount, setNewCount] = createSignal(0);
  let containerRef: HTMLDivElement | undefined;
  let closeRef: HTMLButtonElement | undefined;
  let atBottom = true;
  let prevLen = 0;

  const shown = () =>
    log().filter((e) => RANK[e.level ?? 'info'] >= RANK[filter()]);

  const filterKey = (): MessageKey =>
    FILTERS.find((f) => f.key === filter())?.label ?? 'log.drawer.filter.all';

  const emptyText = (): string =>
    log().length === 0
      ? t('log.drawer.empty')
      : t('log.drawer.emptyFiltered', { filter: t(filterKey()) });

  const followBottom = () => {
    const el = containerRef;
    if (!el || !atBottom) return;
    el.scrollTop = el.scrollHeight;
  };

  createEffect(
    () => ({ open: props.open, len: log().length }),
    (v) => {
      if (!v.open) return;
      atBottom = true;
      setNewCount(0);
      prevLen = v.len;
    },
  );

  createEffect(
    () => ({ open: props.open, len: log().length }),
    (v) => {
      if (v.open && v.len > prevLen && !atBottom) setNewCount((c) => c + 1);
      prevLen = v.len;
    },
  );

  createEffect(
    () => ({ open: props.open, entries: shown() }),
    (v) => {
      if (!v.open) return;
      followBottom();
    },
  );

  createEffect(
    () => props.open,
    (open) => {
      if (open) closeRef?.focus();
    },
  );

  const onScroll = () => {
    const el = containerRef;
    if (!el) return;
    atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
    if (atBottom) setNewCount(0);
  };

  const jumpToLatest = (): void => {
    if (!containerRef) return;
    containerRef.scrollTo({
      top: containerRef.scrollHeight,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  };

  return (
    <CollapsibleSection
      variant="sheet"
      open={props.open}
      openChange={(v) => {
        if (!v) props.onClose();
      }}
      label={t('log.drawer.title')}
      closeLabel={t('log.drawer.close')}
      onExitComplete={props.onClosed}
      header={
        <div class="flex items-center gap-2 px-2.5 pt-2">
          <h2 class="shrink-0 text-xs font-bold text-base-content/70">
            {t('log.drawer.title')}
          </h2>
          <span class="min-w-0 flex-1 truncate text-base-content/60 text-[10px]">
            {t('log.drawer.count', {
              shown: shown().length,
              total: log().length,
            })}
          </span>
          <Button
            variant="ghost"
            size="xs"
            class="text-base-content/60 hover:text-base-content"
            onClick={() => clearLog()}
          >
            {t('log.drawer.clear')}
          </Button>
          <Button
            ref={(el) => {
              closeRef = el;
            }}
            variant="ghost"
            size="xs"
            class="px-1.5 text-base-content/60 hover:text-base-content"
            aria-label={t('log.drawer.close')}
            onClick={() => props.onClose()}
          >
            ✕
          </Button>
        </div>
      }
    >
      <div class="join flex-wrap items-center gap-0.5 px-2.5 py-1.5">
        <For each={FILTERS}>
          {(f) => (
            <Button
              variant={filter() === f.key ? 'primary' : 'ghost'}
              size="xs"
              class="join-item"
              onClick={() => setFilter(f.key)}
            >
              {t(f.label)}
            </Button>
          )}
        </For>
      </div>

      <div class="relative min-h-0 flex-1 border-base-200 border-t">
        <div
          ref={(el) => {
            containerRef = el;
          }}
          onScroll={onScroll}
          class="h-full overflow-y-auto px-2.5 py-2 font-mono text-xs"
        >
          <For
            each={shown()}
            fallback={
              <p class="px-2 py-8 text-center text-xs text-base-content/60 leading-relaxed">
                {emptyText()}
              </p>
            }
          >
            {(entry) => <LogEntryItem entry={entry} />}
          </For>
        </div>
        <Presence when={newCount() > 0} preset="slideUp">
          {(ref) => (
            <div
              ref={ref}
              role="status"
              aria-live="polite"
              class="absolute right-2 bottom-2"
            >
              <Button
                variant="secondary"
                size="xs"
                class="border-base-300 bg-base-100 text-base-content shadow-md hover:bg-base-200"
                onClick={jumpToLatest}
              >
                {t('log.drawer.newCount', { count: newCount() })}
              </Button>
            </div>
          )}
        </Presence>
      </div>
    </CollapsibleSection>
  );
}
