import type { Mood, Placement } from './cues';
import type { createMixer, Gesture, SoundFrame } from './mixer';
import type { Cue } from './voices';

export type { SoundFrame } from './mixer';

type Engine = ReturnType<typeof createMixer>;

var _GESTURES = ['pointerdown', 'keydown'] as const;

export var defineSoundService = () => {
  const state = {
    engine: null as Engine | null,
    context: null as AudioContext | null,
    on: false,
    armed: false,
    mood: 'day' as Mood,
    pause: 0,
    attempt: 0,
    pending: null as { gesture: Gesture; pan: number; at: number } | null,
    log: [] as Array<[time: number, cue: string]>,
  };

  const resumed = new Set<() => void>();
  const _audible = () => state.on && !state.armed && !document.hidden;
  const _running = () =>
    _audible() && state.engine?.ctx.state === 'running' ? state.engine : null;

  const _disarm = () =>
    void ((state.armed = false),
    _GESTURES.forEach(
      (type) => void window.removeEventListener(type, _onGesture, true)
    ));

  const _suspend = () => {
    state.attempt += 1;
    state.pending = null;
    window.clearTimeout(state.pause);
    state.engine?.pause();
    state.engine?.fade(false);
    state.pause = window.setTimeout(
      () =>
        void (
          !_audible() &&
          state.context?.state === 'running' &&
          state.context.suspend().catch(() => undefined)
        ),
      220
    );
  };

  const _paper = (engine: Engine, gesture: Gesture, pan: number, elapsed = 0) =>
    engine.paper(
      gesture,
      pan,
      matchMedia('(prefers-reduced-motion: reduce)').matches,
      elapsed
    );

  const _flush = (engine: Engine) => {
    const pending = state.pending;
    state.pending = null;
    void (
      pending &&
      _paper(
        engine,
        pending.gesture,
        pending.pan,
        (performance.now() - pending.at) / 1000
      )
    );
  };

  const _resume = async (confirm: boolean) => {
    const attempt = ++state.attempt;
    window.clearTimeout(state.pause);
    const ctx = (state.context ??= new AudioContext({
      latencyHint: 'interactive',
    }));
    const { 0: mixer } = await Promise.all([import('./mixer'), ctx.resume()]);
    if (attempt !== state.attempt || !_audible()) return;
    const engine = (state.engine ??= mixer.createMixer(ctx, state.mood));
    engine.fade(true);
    _flush(engine);
    resumed.forEach((sync) => void sync());
    void (confirm && engine.play('switch', { pan: 0.22, gain: 1 }, 0.045));
  };

  const _visibility = () =>
    void (
      state.on &&
      !state.armed &&
      state.context &&
      (document.hidden ? _suspend() : _resume(false).catch(_fail))
    );

  const disable = () =>
    void (state.on && !state.armed && state.context && _suspend(),
    (state.on = false),
    _disarm());

  const _fail = () => {
    disable();
    const ctx = state.context;
    state.context = null;
    state.engine = null;
    void ctx?.close().catch(() => undefined);
    failure?.();
  };

  let failure: (() => void) | undefined;

  const enable = (confirm = true) => (
    _disarm(), (state.on = true), _resume(confirm).catch(_fail)
  );

  const _onGesture = (event: Event) =>
    void (
      state.on &&
      !document.hidden &&
      !(
        event.target instanceof Element && event.target.closest('button.sound')
      ) &&
      enable(false)
    );

  const arm = () =>
    void (
      !state.armed &&
      !state.on &&
      ((state.on = true),
      (state.armed = true),
      _GESTURES.forEach(
        (type) => void window.addEventListener(type, _onGesture, true)
      ))
    );

  const watch = (onFailure: () => void) => {
    failure = onFailure;
    document.addEventListener('visibilitychange', _visibility);
    return () =>
      void (disable(),
      (failure = undefined),
      document.removeEventListener('visibilitychange', _visibility));
  };

  const play = (cue: Cue, placement: Placement, after = 0) =>
    ((engine) =>
      void (
        engine &&
        (engine.play(cue, placement, after),
        import.meta.env.DEV &&
          state.log.push([Math.round(performance.now() + after * 1000), cue]))
      ))(_running());

  const paper = (gesture: Gesture, pan = 0) =>
    ((engine) =>
      void (engine
        ? _paper(engine, gesture, pan)
        : _audible() &&
          state.context &&
          (state.pending = { gesture, pan, at: performance.now() })))(
      _running()
    );

  const mood = (next: Mood) =>
    void ((state.mood = next), state.engine?.mood(next));

  return {
    enable,
    disable,
    arm,
    watch,
    onResume: (sync: () => void) => (
      resumed.add(sync), () => void resumed.delete(sync)
    ),
    play,
    paper,
    cancel: () => void ((state.pending = null), state.engine?.cancel()),
    stop: () => void ((state.pending = null), state.engine?.stop()),
    frame: (frame: SoundFrame) => _running()?.frame(frame),
    mood,
    get active() {
      return Boolean(_running());
    },
    get state() {
      return state;
    },
  };
};

var sound = defineSoundService();

void (
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  Object.assign(window, { __asSound: sound })
);

export default sound;
