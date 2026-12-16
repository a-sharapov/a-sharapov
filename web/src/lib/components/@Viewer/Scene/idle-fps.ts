import type { WebGPURenderer } from 'three/webgpu';

export var IDLE_FPS = 30;
export var QUIET = { fps: 20, after: 10_000 };

var _SLACK = 2;

type Loop = Parameters<WebGPURenderer['setAnimationLoop']>[0];
type Frame = NonNullable<Loop>;

export var createCadence = () => ({
  still: false,
  stationary: false,
  quiet: false,
  inputAt: 0,
});

type Cadence = ReturnType<typeof createCadence>;

export var throttled = (
  callback: Frame,
  state: Cadence,
  settled: () => boolean
): Frame => {
  let drawn = Number.NEGATIVE_INFINITY;
  let since: number | null = null;

  return (...args: Parameters<Frame>) => {
    const now = args[0];
    const resting = settled() && state.stationary;
    since = resting ? Math.max(since ?? now, state.inputAt) : null;
    const quiet = since !== null && now - since >= QUIET.after;
    const interval = 1000 / (quiet ? QUIET.fps : IDLE_FPS);
    const wake = state.quiet && !quiet;
    state.quiet = quiet;
    void (
      (!resting ||
        (!state.still && !quiet) ||
        wake ||
        now - drawn >= interval - _SLACK) &&
      ((drawn = now), callback(...args))
    );
  };
};

export var throttleIdle = (
  renderer: WebGPURenderer,
  state: Cadence,
  settled: () => boolean
) =>
  ((loop) =>
    Object.assign(renderer, {
      setAnimationLoop: (callback: Loop) =>
        loop(callback && throttled(callback, state, settled)),
    }))(renderer.setAnimationLoop.bind(renderer));
