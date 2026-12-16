<script lang="ts">
  import { Canvas } from '@threlte/core';
  import { onMount, untrack } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { innerHeight, innerWidth } from 'svelte/reactivity/window';
  import { NoToneMapping, PCFShadowMap } from 'three';
  import { WebGPURenderer } from 'three/webgpu';
  import { INQUIRY_SENT, SHOTS } from '#lib/common/constants.ts';
  import { setTheme, shell } from '#lib/common/shell.svelte.ts';
  import type { ContactRecord, NavItem, Shot } from '#lib/common/types.ts';
  import { delay, localize } from '#lib/common/utils.ts';
  import type { Dictionary } from '#lib/i18n/context.ts';
  import {
    afterNavigate,
    type BeforeNavigate,
    beforeNavigate,
    goto,
    onNavigate,
  } from '$app/navigation';
  import DeskLabel from './DeskLabel.svelte';
  import { matchLoader } from './loader-match';
  import { deskLinks, isProp } from './Scene/desk-menu';
  import { feedback } from './Scene/feedback';
  import { throttleIdle } from './Scene/idle-fps';
  import { compileAside, pipelines } from './Scene/pipelines';
  import { detectTier, QUALITY } from './Scene/quality';
  import { dprLimit } from './Scene/resolution';
  import Scene from './Scene/Scene.svelte';
  import { THROW } from './Scene/staging';
  import { type Phase, rig, viewer } from './Scene/state.svelte';
  import './Viewer.css';

  interface IViewer {
    t: Dictionary;
    shot: Shot;
    notFound: boolean;
    contacts: ContactRecord[];
    nav: NavItem[];
  }

  let { t: dictionary, shot: pageShot, notFound, contacts, nav }: IViewer = $props();

  let shot = $state(untrack(() => pageShot));

  const t = $derived(localize(dictionary));
  const face = $derived({ tagline: t('profile.tagline') });
  const back = $derived({
    name: t('profile.name'),
    role: t('profile.role'),
    contacts,
  });

  const links = $derived(deskLinks(nav));
  const deskTitle = $derived(
    viewer.desk.actor === 'lamp'
      ? t('chrome.theme')
      : isProp(viewer.desk.actor)
        ? ''
        : (links[viewer.desk.actor]?.title ?? '')
  );

  const quality = QUALITY[detectTier()];
  const density = $derived(
    dprLimit(
      innerWidth.current ?? window.innerWidth,
      innerHeight.current ?? window.innerHeight,
      quality.maxPixels,
      quality.dpr
    )
  );
  const dpr = $derived(density[1] === quality.dpr[1] ? quality.dpr : density);
  onMount(() => {
    const events = [
      'pointermove',
      'pointerdown',
      'keydown',
      'scroll',
      'resize',
      'focus',
      'visibilitychange',
    ];
    const activity = () => void (rig.inputAt = performance.now());
    const controller = new AbortController();
    events.forEach(
      (event) =>
        void window.addEventListener(event, activity, {
          capture: true,
          passive: true,
          signal: controller.signal,
        })
    );
    return () => controller.abort();
  });
  const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)').current;
  const _LEAVE_MS = 260;
  const _TAGLINE_MS = 400;
  const _LOADING: Phase[] = ['boot', 'loaded'];

  let epoch = $state(0);
  let pending = $state<Shot | null>(null);
  let swapping = $state(false);
  let launched = $state(false);
  let leftAt = 0;

  const _source = (navigation: BeforeNavigate): HTMLElement | null =>
    ((target) => (target instanceof Element ? target.closest<HTMLElement>('[data-shot]') : null))(
      (navigation as { event?: Event }).event?.target
    );

  const _predict = (navigation: BeforeNavigate): Shot | null =>
    ((value) => (SHOTS.includes(value as Shot) ? (value as Shot) : null))(
      (
        _source(navigation) ??
        document.querySelector<HTMLElement>(`a[data-shot][href="${navigation.to?.url.pathname}"]`)
      )?.dataset.shot
    );

  const setPhase = (phase: Phase) => void (viewer.phase = phase);

  const createRenderer = (canvas: HTMLCanvasElement) =>
    compileAside(
      throttleIdle(
        new WebGPURenderer({ canvas, antialias: false, depth: false }),
        rig,
        () => viewer.phase === 'settled' && rig.thrown < 0 && rig.glitch < 0
      ),
      (renderObject) =>
        _LOADING.includes(viewer.phase) ||
        pipelines.aside.has((renderObject as { object: object }).object),
      () => void (viewer.phase === 'settled' || (rig.shadowsDirty = true))
    );

  setPhase('boot');

  const _recover = () => void delete document.documentElement.dataset.scene;

  const onLoaded = () =>
    void (setPhase('loaded'),
    _recover(),
    shot === 'intro' && !reducedMotion && matchLoader(),
    delay(_TAGLINE_MS).then(() => (launched = true)));

  const _screen = (current: Shot, missing: boolean) =>
    void (current === 'tablet' && (feedback.recursive = missing), (feedback.live = missing));

  const _throwable = (from: number) =>
    !reducedMotion && viewer.phase === 'settled' && epoch === from;

  const _throw = () =>
    void ((rig.thrown = 0),
    (document.documentElement.dataset.thrown = ''),
    delay(THROW.seconds * THROW.away * 1000).then(() => goto('/')));

  const _sent = (from: number) =>
    void (
      _throwable(from) && delay(THROW.delay * 1000).then(() => void (_throwable(from) && _throw()))
    );

  const onSent = () => _sent(epoch);

  beforeNavigate(
    (navigation) =>
      void (
        !navigation.willUnload &&
        ['moving', 'settled'].includes(viewer.phase) &&
        (setPhase('leaving'),
        (feedback.live = false),
        (swapping = true),
        (pending = _predict(navigation)),
        (leftAt = performance.now()))
      )
  );

  onNavigate(() =>
    swapping
      ? delay(Math.max(0, _LEAVE_MS - (performance.now() - leftAt))).then(() => undefined)
      : undefined
  );

  afterNavigate(
    ({ type }) =>
      void (
        type !== 'enter' &&
        ((swapping = false),
        (pending = null),
        (shot = pageShot),
        _screen(shot, notFound),
        delete document.documentElement.dataset.thrown,
        (epoch += 1))
      )
  );

  $effect(
    () =>
      void _screen(
        untrack(() => shot),
        untrack(() => notFound)
      )
  );

  $effect(() => void document.documentElement.toggleAttribute('data-glitch', viewer.glitch));

  $effect(() => {
    window.addEventListener(INQUIRY_SENT, onSent);
    return () => window.removeEventListener(INQUIRY_SENT, onSent);
  });
</script>

<div class="viewer" data-phase={viewer.phase} aria-hidden="true">
  <Canvas
    {dpr}
    renderMode="always"
    toneMapping={NoToneMapping}
    shadows={PCFShadowMap}
    {createRenderer}
  >
    <Scene
      shot={pending ?? shot}
      ready={!swapping}
      {epoch}
      {face}
      {back}
      {quality}
      {reducedMotion}
      {launched}
      {links}
      onpick={(href) => void goto(href)}
      onlamp={() => setTheme(shell.theme === 'dark' ? 'light' : 'dark')}
      onloaded={onLoaded}
      onmoving={() => setPhase('moving')}
      onsettled={() => setPhase('settled')}
    />
  </Canvas>
  <DeskLabel title={deskTitle} on={viewer.desk.on} x={viewer.desk.x} y={viewer.desk.y} />
</div>
