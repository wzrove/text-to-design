import Check from '@lucide/solid/icons/check';
import Layers from '@lucide/solid/icons/layers';
import Loader from '@lucide/solid/icons/loader';
import Lock from '@lucide/solid/icons/lock';
import RotateCw from '@lucide/solid/icons/rotate-cw';
import SlidersHorizontal from '@lucide/solid/icons/sliders-horizontal';
import { createSignal, For, Match, onSettled, Show, Switch } from 'solid-js';
import {
  Button,
  createTimeline,
  MOTION_EASE,
  onFirstVisible,
  PetLogo,
  type PetPhase,
  prefersReducedMotion,
  SegmentedControl,
  useCopyFeedback,
  type WaapiTimeline,
} from 'text-to-design-components';
import { DEMO_TASKS, type DemoTask, type DemoTaskId } from '../content';
import { useLocale } from '../i18n/context';

const HOLD_MS = 3200;
const CHART_BARS = [30, 52, 44, 72, 66, 94];

const DOT_CLASS: Record<string, string> = {
  frame: 'bg-dot-frame',
  component: 'bg-dot-component',
  vector: 'bg-dot-vector',
  text: 'bg-dot-text',
};

type Phase = 'typing' | 'thinking' | 'tool' | 'draw';

function buildDrawTimeline(root: HTMLElement, id: DemoTaskId): WaapiTimeline {
  const one = (sel: string) => root.querySelector<HTMLElement>(sel);
  const many = (sel: string) =>
    Array.from(root.querySelectorAll<HTMLElement>(sel));

  const cursor = one('.ai-cursor');
  const select = one('.demo-select');
  const tl = createTimeline();

  const addCursorAndSelect = (at: number) => {
    if (cursor) {
      tl.add(
        cursor,
        [
          { opacity: 0, transform: 'translate3d(-70px, 40px, 0)' },
          {
            opacity: 1,
            transform: 'translate3d(12px, -6px, 0)',
            offset: 0.42,
            easing: MOTION_EASE.power2Out,
          },
          {
            opacity: 1,
            transform: 'translate3d(88px, 38px, 0)',
            offset: 0.85,
            easing: MOTION_EASE.power2InOut,
          },
          { opacity: 0, transform: 'translate3d(88px, 38px, 0)' },
        ],
        { at: 0.1, duration: Math.max(1.5, at + 0.4) },
      );
    }
    if (select) {
      tl.add(select, [{ opacity: 0 }, { opacity: 1 }], {
        at,
        duration: 0.35,
        easing: MOTION_EASE.out,
      });
    }
  };

  if (id === 'chart') {
    tl.add(
      one('.draw-stage'),
      [
        { opacity: 0, transform: 'translate3d(0, 14px, 0) scale(0.98)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      ],
      { at: 0, duration: 0.48 },
    )
      .add(
        many('.draw-bar'),
        [
          { opacity: 1, transform: 'scaleY(0)' },
          { opacity: 1, transform: 'scaleY(1)' },
        ],
        {
          at: 0.3,
          duration: 0.52,
          stagger: 0.07,
          transformOrigin: '50% 100%',
        },
      )
      .add(many('.draw-curve'), [{ opacity: 0 }, { opacity: 1 }], {
        at: 0.7,
        duration: 0.5,
      })
      .add(
        one('.draw-peak'),
        [
          { opacity: 0, transform: 'translate3d(0, -8px, 0) scale(0.9)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
        ],
        { at: 0.95, duration: 0.4, easing: MOTION_EASE.backOut },
      );
    addCursorAndSelect(1.35);
    return tl;
  }

  if (id === 'code') {
    tl.add(
      one('.draw-stage'),
      [
        { opacity: 0, transform: 'translate3d(0, 12px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ],
      { at: 0, duration: 0.42 },
    )
      .add(
        one('.draw-url'),
        [
          { opacity: 0, transform: 'translate3d(0, 8px, 0)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ],
        { at: 0.28, duration: 0.38 },
      )
      .add(
        many('.draw-code-line'),
        [
          { opacity: 0, transform: 'translate3d(-12px, 0, 0)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ],
        { at: 0.55, duration: 0.32, stagger: 0.08 },
      );
    addCursorAndSelect(1.2);
    return tl;
  }

  tl.add(
    one('.draw-stage'),
    [
      { opacity: 0, transform: 'translate3d(0, 16px, 0) scale(0.97)' },
      { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
    ],
    { at: 0, duration: 0.48 },
  )
    .add(
      many('.draw-block'),
      [
        { opacity: 0, transform: 'translate3d(0, 10px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ],
      { at: 0.26, duration: 0.38, stagger: 0.1 },
    )
    .add(
      one('.draw-cta'),
      [
        { opacity: 0, transform: 'scale(0.92)' },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { at: 0.85, duration: 0.4, easing: MOTION_EASE.backOut },
    );
  addCursorAndSelect(1.25);
  return tl;
}

export default function DemoSection() {
  const { d } = useLocale();
  const [typed, setTyped] = createSignal(0);
  const [phase, setPhase] = createSignal<Phase>('typing');
  const [task, setTask] = createSignal<DemoTask>(DEMO_TASKS[0]);
  const [petOverride, setPetOverride] = createSignal<PetPhase | null>(null);
  const [petTip, setPetTip] = createSignal<string | null>(null);

  const { copy } = useCopyFeedback({
    resetMs: 1500,
    onResult: (ok) => {
      setPetOverride(ok ? 'success' : 'running');
      setPetTip(ok ? d().hero.ctaCopied : d().pet.drawing);
    },
  });

  const demoText = () => d().hero.demo[task().id];
  const heroPetPhase = (): PetPhase => {
    const manual = petOverride();
    if (manual != null) return manual;
    const p = phase();
    if (p === 'thinking' || p === 'tool') return 'running';
    if (p === 'draw') return 'success';
    return 'idle';
  };

  let studio: HTMLDivElement | undefined;
  let canvas: HTMLDivElement | undefined;
  let tl: WaapiTimeline | undefined;
  let petTimer: ReturnType<typeof setTimeout> | undefined;

  async function onPetClick() {
    clearTimeout(petTimer);
    await copy(d().install.prompt);
    petTimer = setTimeout(() => {
      setPetOverride(null);
      setPetTip(null);
    }, 1500);
  }

  function ensureTimeline(): WaapiTimeline | undefined {
    if (!tl && canvas) {
      tl = buildDrawTimeline(canvas, task().id);
    }
    return tl;
  }

  let cancelled = false;
  let runId = 0;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let rotate: ReturnType<typeof setTimeout> | undefined;

  function sleep(ms: number) {
    return new Promise<void>((resolve) => {
      pending = setTimeout(resolve, ms);
    });
  }

  function scheduleRotate(id: number, delay: number) {
    clearTimeout(rotate);
    rotate = setTimeout(() => {
      if (cancelled || id !== runId) return;
      const idx = DEMO_TASKS.findIndex((t) => t.id === task().id);
      selectTask(DEMO_TASKS[(idx + 1) % DEMO_TASKS.length]);
    }, delay);
  }

  async function play(id: number) {
    const alive = () => !cancelled && id === runId;
    const prompt = demoText().prompt;
    clearTimeout(rotate);

    setTyped(0);
    setPhase('typing');
    canvas?.classList.remove('is-drawn');
    ensureTimeline()?.reset();

    await sleep(360);
    if (!alive()) return;

    for (let i = 1; i <= prompt.length && alive(); i++) {
      setTyped(i);
      await sleep(i % 7 === 0 ? 75 : 28);
    }
    if (!alive()) return;

    setPhase('thinking');
    await sleep(480);
    if (!alive()) return;

    setPhase('tool');
    await sleep(640);
    if (!alive()) return;

    setPhase('draw');
    canvas?.classList.add('is-drawn');
    const timeline = ensureTimeline();
    if (!alive()) return;
    if (timeline) {
      timeline.play();
      scheduleRotate(id, timeline.duration() * 1000 + HOLD_MS);
    } else {
      canvas?.classList.add('is-drawn');
      scheduleRotate(id, HOLD_MS);
    }
  }

  function replay() {
    clearTimeout(pending);
    runId += 1;
    void play(runId);
  }

  function selectTask(next: DemoTask) {
    if (next.id === task().id) return;
    setTask(next);
    tl?.cancel();
    tl = undefined;
    replay();
  }

  onSettled(() => {
    let stopFirst: (() => void) | void;

    if (prefersReducedMotion()) {
      setTyped(demoText().prompt.length);
      setPhase('draw');
      canvas?.classList.add('is-drawn');
      ensureTimeline()?.finish();
    } else if (studio) {
      stopFirst = onFirstVisible(studio, () => void play(runId));
    }

    return () => {
      stopFirst?.();
      cancelled = true;
      clearTimeout(pending);
      clearTimeout(rotate);
      clearTimeout(petTimer);
      tl?.cancel();
    };
  });

  return (
    <section id="demo" class="scroll-mt-20 pb-14 sm:pb-24">
      <div class="mx-auto w-full max-w-6xl px-4 sm:px-8">
        <div
          ref={(el) => {
            studio = el;
          }}
          data-reveal="scale"
        >
          <div
            class={[
              'overflow-hidden rounded-2xl border border-line bg-panel shadow-[var(--shadow-panel)] transition-[border-color,box-shadow] duration-200',
              { 'demo-active-ring': phase() === 'tool' || phase() === 'draw' },
            ]}
          >
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-raise/40 px-3 py-2.5 sm:gap-3 sm:px-4">
              <div class="flex items-center gap-1.5">
                <span class="h-2.5 w-2.5 rounded-full bg-coral/75" />
                <span class="h-2.5 w-2.5 rounded-full bg-brand/75" />
                <span class="ml-2 hidden font-mono text-[11px] text-mute sm:inline">
                  {d().hero.studio.file}
                </span>
              </div>

              <SegmentedControl
                value={task().id}
                onChange={(id) => {
                  const next = DEMO_TASKS.find((t) => t.id === id);
                  if (next) selectTask(next);
                }}
                label={d().hero.demoGroup}
                options={DEMO_TASKS.map((t) => ({
                  value: t.id,
                  label: d().hero.demo[t.id].label,
                }))}
                class="order-last flex w-full items-center justify-center gap-1 rounded-lg border border-line bg-panel p-0.5 sm:order-none sm:mx-auto sm:w-auto"
                itemClass="flex-1 rounded-md px-2.5 py-1 font-mono text-[11px] transition-colors sm:flex-initial sm:px-3"
                activeItemClass="font-medium text-primary-content"
                idleItemClass="text-mute hover:text-txt"
                indicatorClass="rounded-md bg-primary shadow-xs"
              />

              <div class="flex items-center gap-2">
                <span class="inline-flex items-center gap-1.5 rounded-full border border-success/25 bg-success/10 px-2.5 py-0.5 font-mono text-[10px] text-success">
                  <span class="relative flex h-1.5 w-1.5">
                    <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-success/70" />
                    <span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
                  </span>
                  {d().hero.connected}
                </span>
                <Button
                  onClick={replay}
                  aria-label={d().hero.replay}
                  class="inline-flex h-7 w-7 items-center justify-center rounded-md text-mute transition hover:bg-raise hover:text-txt"
                >
                  <RotateCw size={13} aria-hidden="true" />
                </Button>
              </div>
            </div>

            <div class="grid lg:grid-cols-[190px_1fr_260px]">
              <aside class="hidden border-r border-line bg-panel/70 p-3.5 lg:block">
                <p class="mono-label flex items-center gap-1.5 text-[10px]">
                  <Layers size={12} aria-hidden="true" />
                  {d().hero.studio.layers}
                </p>
                <ul class="mt-3 space-y-1 font-mono text-[11px]">
                  <For each={demoText().layers}>
                    {(layer, i) => (
                      <li
                        class={
                          'flex items-center gap-2 rounded-md px-2 py-1.5 transition-[opacity,background-color,color] duration-200 ' +
                          (phase() === 'draw'
                            ? i() === 0
                              ? 'bg-info/10 text-txt'
                              : 'text-body opacity-100'
                            : 'text-mute opacity-40')
                        }
                        style={{
                          'padding-left': `${8 + (i() > 0 ? 12 : 0)}px`,
                        }}
                      >
                        <span
                          aria-hidden="true"
                          class={`h-2 w-2 shrink-0 rounded-full ${DOT_CLASS[layer.dot] ?? 'bg-dot-frame'}`}
                        />
                        <span class="truncate">{layer.name}</span>
                      </li>
                    )}
                  </For>
                </ul>
              </aside>

              <div
                ref={(el) => {
                  canvas = el;
                }}
                class="demo-canvas dot-grid-bg relative flex min-h-[320px] min-w-0 items-center justify-center overflow-hidden bg-ink px-4 pt-8 pb-16 sm:min-h-[360px] sm:p-6"
              >
                <div
                  aria-hidden="true"
                  class="ai-cursor draw-item pointer-events-none absolute top-1/2 left-1/2 z-20 flex items-start gap-1"
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 16 16"
                    fill="none"
                    class="-mt-1 text-info drop-shadow"
                  >
                    <path
                      d="M2 1.5L13.5 7.5L8.2 9.1L6.2 14.5L2 1.5Z"
                      fill="currentColor"
                      stroke="white"
                      stroke-width="1.2"
                      stroke-linejoin="round"
                    />
                  </svg>
                  <span class="rounded-full bg-info px-2 py-0.5 font-mono text-[9px] font-medium text-white shadow">
                    {d().hero.studio.aiCursor}
                  </span>
                </div>

                <span
                  aria-hidden="true"
                  class="pointer-events-none absolute bottom-3 left-3.5 font-mono text-[10px] text-mute/80"
                >
                  100% · {task().sizeTag}
                </span>

                <div class="group/pet absolute right-3 bottom-3 z-10 flex flex-col items-end gap-1">
                  <Show when={petTip()}>
                    {(tip) => (
                      <span
                        role="status"
                        class="rounded-md border border-success/25 bg-panel/95 px-2 py-0.5 font-mono text-[10px] whitespace-nowrap text-success shadow-sm"
                      >
                        {tip()}
                      </span>
                    )}
                  </Show>
                  <Button
                    onClick={onPetClick}
                    aria-label={d().pet.aria}
                    class="flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-panel/95 p-1 shadow-[var(--shadow-card)] transition hover:border-txt/35"
                  >
                    <PetLogo phase={heroPetPhase()} idPrefix="demo-pet" />
                  </Button>
                </div>

                <Switch>
                  <Match when={task().id === 'card'}>
                    <div class="relative w-full max-w-[340px]">
                      <div class="draw-item draw-stage rounded-xl border border-line bg-panel p-5 shadow-[var(--shadow-card)]">
                        <div class="draw-item draw-block flex items-center justify-between">
                          <span class="inline-flex items-center gap-1.5 rounded-full border border-success/25 bg-success/10 px-2.5 py-0.5 font-mono text-[10px] text-success">
                            <span class="h-1.5 w-1.5 rounded-full bg-success" />
                            {d().hero.demo.card.badge}
                          </span>
                          <span class="font-mono text-[10px] text-mute">
                            AUTO-LAYOUT
                          </span>
                        </div>

                        <div class="draw-item draw-block mt-3">
                          <p class="text-[15px] font-semibold text-txt">
                            {d().hero.demo.card.title}
                          </p>
                          <p class="mt-0.5 text-xs text-mute">
                            {d().hero.demo.card.subtitle}
                          </p>
                        </div>

                        <div class="draw-item draw-block mt-4 grid grid-cols-2 gap-2">
                          <For each={d().hero.demo.card.metrics}>
                            {(m) => (
                              <div class="rounded-lg border border-line/80 bg-raise/70 px-3 py-2">
                                <p class="font-mono text-[10px] text-mute">
                                  {m.k}
                                </p>
                                <p class="mt-0.5 font-mono text-sm font-semibold text-txt">
                                  {m.v}
                                </p>
                              </div>
                            )}
                          </For>
                        </div>

                        <div class="mt-4 flex items-center justify-between border-t border-line/70 pt-3">
                          <div class="flex -space-x-1.5">
                            <span class="h-5 w-5 rounded-full border border-panel bg-dot-frame/80" />
                            <span class="h-5 w-5 rounded-full border border-panel bg-dot-component/80" />
                            <span class="h-5 w-5 rounded-full border border-panel bg-dot-text/80" />
                          </div>
                          <span class="draw-item draw-cta rounded-md bg-primary px-3 py-1 text-[11px] font-medium text-primary-content">
                            {d().hero.demo.card.button}
                          </span>
                        </div>
                      </div>

                      <div class="draw-item demo-select pointer-events-none absolute -inset-2">
                        <span class="absolute -top-[18px] left-0 rounded bg-info px-1.5 font-mono text-[9px] leading-4 text-white">
                          {task().sizeTag}
                        </span>
                        <span class="absolute -top-1 -left-1 h-1.5 w-1.5 border border-info bg-panel" />
                        <span class="absolute -top-1 -right-1 h-1.5 w-1.5 border border-info bg-panel" />
                        <span class="absolute -bottom-1 -left-1 h-1.5 w-1.5 border border-info bg-panel" />
                        <span class="absolute -right-1 -bottom-1 h-1.5 w-1.5 border border-info bg-panel" />
                      </div>
                    </div>
                  </Match>

                  <Match when={task().id === 'chart'}>
                    <div class="relative w-full max-w-[360px]">
                      <div class="draw-item draw-stage rounded-xl border border-line bg-panel p-5 shadow-[var(--shadow-card)]">
                        <div class="flex items-center justify-between">
                          <span class="text-xs font-medium text-txt">
                            {d().hero.demo.chart.axisTitle}
                          </span>
                          <span class="draw-item draw-peak rounded-full border border-success/25 bg-success/10 px-2 py-0.5 font-mono text-[10px] font-medium text-success">
                            {d().hero.demo.chart.peak}
                          </span>
                        </div>

                        <div class="relative mt-4 flex h-[110px] items-end gap-2.5">
                          <svg
                            viewBox="0 0 280 90"
                            class="draw-item draw-curve pointer-events-none absolute inset-0 h-full w-full"
                            preserveAspectRatio="none"
                          >
                            <path
                              d="M 10 72 Q 65 44, 115 54 T 215 26 T 270 8"
                              fill="none"
                              stroke="var(--color-success)"
                              stroke-width="2"
                              stroke-linecap="round"
                            />
                          </svg>
                          <For each={CHART_BARS}>
                            {(v) => (
                              <div
                                class="draw-item draw-bar flex-1 rounded-t-md bg-info/75"
                                style={{ height: `${v}%` }}
                              />
                            )}
                          </For>
                        </div>

                        <div class="mt-2.5 flex justify-between border-t border-line pt-2 font-mono text-[9px] text-mute">
                          <For each={d().hero.demo.chart.months}>
                            {(m) => <span>{m}</span>}
                          </For>
                        </div>
                      </div>

                      <div class="draw-item demo-select pointer-events-none absolute -inset-2">
                        <span class="absolute -top-[18px] left-0 rounded bg-info px-1.5 font-mono text-[9px] leading-4 text-white">
                          {task().sizeTag}
                        </span>
                        <span class="absolute -top-1 -left-1 h-1.5 w-1.5 border border-info bg-panel" />
                        <span class="absolute -top-1 -right-1 h-1.5 w-1.5 border border-info bg-panel" />
                        <span class="absolute -bottom-1 -left-1 h-1.5 w-1.5 border border-info bg-panel" />
                        <span class="absolute -right-1 -bottom-1 h-1.5 w-1.5 border border-info bg-panel" />
                      </div>
                    </div>
                  </Match>

                  <Match when={task().id === 'code'}>
                    <div class="relative w-full max-w-[370px]">
                      <div class="draw-item draw-stage rounded-xl border border-info/30 bg-panel p-4 shadow-[var(--shadow-card)]">
                        <div class="flex items-center justify-between gap-2">
                          <span class="inline-flex items-center gap-1.5 rounded-full border border-info/25 bg-info/10 px-2.5 py-0.5 font-mono text-[10px] text-info">
                            <Lock size={10} aria-hidden="true" />
                            {d().hero.demo.code.guardLabel}
                          </span>
                          <span class="font-mono text-[10px] text-mute">
                            design-to-code
                          </span>
                        </div>

                        <code class="draw-item draw-url mt-3 block truncate rounded-md border border-line bg-raise px-2.5 py-1.5 font-mono text-[10px] text-code">
                          {d().hero.demo.code.refUrl}
                        </code>

                        <pre class="mt-3 space-y-1 rounded-lg border border-line/80 bg-ink p-3 font-mono text-[10px] leading-relaxed text-body">
                          <For each={d().hero.demo.code.codeLines}>
                            {(line) => (
                              <div class="draw-item draw-code-line truncate">
                                {line}
                              </div>
                            )}
                          </For>
                        </pre>
                      </div>
                    </div>
                  </Match>
                </Switch>
              </div>

              <aside class="flex min-w-0 flex-col justify-between border-t border-line bg-panel/70 p-4 lg:border-t-0 lg:border-l">
                <div>
                  <p class="mono-label text-[10px]">{d().hero.session}</p>
                  <p class="relative mt-2.5 rounded-lg border border-line/70 bg-raise px-3 py-2.5 text-xs leading-relaxed text-body">
                    <span class="sr-only">{demoText().prompt}</span>
                    <span aria-hidden="true" class="invisible">
                      {demoText().prompt}
                    </span>
                    <span
                      aria-hidden="true"
                      class="absolute inset-0 px-3 py-2.5"
                    >
                      <span class={{ 'typing-caret': phase() === 'typing' }}>
                        {demoText().prompt.slice(0, typed())}
                      </span>
                    </span>
                  </p>

                  <p
                    class={[
                      'mt-3 flex items-center gap-1.5 font-mono text-[11px] text-mute transition-opacity duration-300',
                      { 'opacity-0': phase() === 'typing' },
                    ]}
                  >
                    <Show
                      when={phase() === 'thinking'}
                      fallback={
                        <>
                          <Check
                            size={12}
                            class="shrink-0 text-success"
                            aria-hidden="true"
                          />
                          <span class="truncate">{demoText().toolLine}</span>
                        </>
                      }
                    >
                      <Loader
                        size={12}
                        class="shrink-0 animate-spin text-info"
                        aria-hidden="true"
                      />
                      <span>MCP…</span>
                    </Show>
                  </p>
                </div>

                <div class="mt-5 border-t border-line/70 pt-3.5">
                  <p class="mono-label flex items-center gap-1.5 text-[10px]">
                    <SlidersHorizontal size={11} aria-hidden="true" />
                    {d().hero.studio.inspector}
                  </p>
                  <dl class="mt-2.5 grid grid-cols-2 gap-2 font-mono text-[11px]">
                    <div class="rounded-md border border-line/70 bg-raise/60 px-2.5 py-1.5">
                      <dt class="text-[9px] text-mute">W</dt>
                      <dd class="text-txt">{task().props.w}</dd>
                    </div>
                    <div class="rounded-md border border-line/70 bg-raise/60 px-2.5 py-1.5">
                      <dt class="text-[9px] text-mute">H</dt>
                      <dd class="text-txt">{task().props.h}</dd>
                    </div>
                    <div class="rounded-md border border-line/70 bg-raise/60 px-2.5 py-1.5">
                      <dt class="text-[9px] text-mute">LAYOUT</dt>
                      <dd class="truncate text-txt">{task().props.layout}</dd>
                    </div>
                    <div class="rounded-md border border-line/70 bg-raise/60 px-2.5 py-1.5">
                      <dt class="text-[9px] text-mute">RADIUS</dt>
                      <dd class="text-txt">{task().props.radius}</dd>
                    </div>
                  </dl>
                </div>
              </aside>
            </div>
          </div>
        </div>

        <dl class="mt-10 grid gap-6 border-t border-line/70 pt-8 sm:grid-cols-3">
          <For each={d().demoSection.highlights}>
            {(item) => (
              <div>
                <dt class="text-base font-medium text-txt">{item.title}</dt>
                <dd class="mt-1.5 text-sm leading-relaxed text-mute">
                  {item.body}
                </dd>
              </div>
            )}
          </For>
        </dl>
      </div>
    </section>
  );
}
