import { clamp, lerp } from '#lib/common/utils.ts';

type Span = [from: number, to: number];

export var MOMENTS = {
  first: [50, 80] as Span,
  every: [60, 90] as Span,
  after: [8, 25] as Span,
  seconds: [4, 5] as Span,
  rise: 0.3,
  fall: 0.42,
  hold: 2,
  ease: 0.25,
  cloud: 0.26,
  breath: { light: 0.1, glow: 0.2, ripple: 0.25, rate: 0.9 },
  rock: { angle: 0.09, rate: 0.85 },
  corner: {
    lift: 0.45,
    from: 0.8,
    side: [-1, 1] as Span,
    flutter: 0.4,
    rate: 2.3,
  },
};

var _ease = (x: number) => ((k) => k * k * (3 - 2 * k))(clamp(x));

var _pick = ({ 0: from, 1: to }: Span, random: () => number) =>
  lerp(from, to, random());

export var momentEnvelope = (x: number) =>
  x <= 0 || x >= 1
    ? 0
    : _ease(x / MOMENTS.rise) *
      (1 - _ease((x - 1 + MOMENTS.fall) / MOMENTS.fall));

export type Moments = {
  clock: number;
  at: number;
  seconds: number;
  gain: number;
  level: number;
};

export var createMoments = (random: () => number = Math.random): Moments => ({
  clock: 0,
  at: _pick(MOMENTS.first, random),
  seconds: _pick(MOMENTS.seconds, random),
  gain: 0,
  level: 0,
});

var _plan = (state: Moments, wait: Span, random: () => number) =>
  Object.assign(state, {
    at: state.clock + _pick(wait, random),
    seconds: _pick(MOMENTS.seconds, random),
  });

export var stepMoments = (
  state: Moments,
  delta: number,
  allowed: boolean,
  random: () => number = Math.random
): Moments =>
  ((clock) =>
    ((running) => (
      (state.clock = clock),
      (state.gain = clamp(
        state.gain + (allowed ? delta : -delta) / MOMENTS.ease
      )),
      (state.level = running
        ? momentEnvelope((clock - state.at) / state.seconds) * _ease(state.gain)
        : 0),
      running
        ? allowed || state.gain > 0 || _plan(state, MOMENTS.after, random)
        : clock >= state.at + state.seconds
          ? _plan(state, MOMENTS.every, random)
          : allowed ||
            state.at - clock >= MOMENTS.hold ||
            _plan(state, MOMENTS.after, random),
      state
    ))(clock >= state.at && clock < state.at + state.seconds))(
    state.clock + delta
  );

export var breathAt = (level: number, clock: number) =>
  level *
  (1 -
    MOMENTS.breath.ripple *
      (0.5 + 0.5 * Math.sin(2 * Math.PI * MOMENTS.breath.rate * clock)));

export var draftRock = (draft: number, age: number) =>
  MOMENTS.rock.angle * draft * Math.sin(Math.PI * MOMENTS.rock.rate * age) ** 2;

export var draftCorner = (draft: number, age: number) =>
  MOMENTS.corner.lift *
  draft *
  (1 -
    MOMENTS.corner.flutter *
      (0.5 + 0.5 * Math.sin(2 * Math.PI * MOMENTS.corner.rate * age)));

export type Draft = { age: number; gain: number; rock: number; corner: number };

export var createDraft = (): Draft => ({ age: 0, gain: 0, rock: 0, corner: 0 });

export var stepDraft = (
  state: Draft,
  delta: number,
  draft: number,
  calm: boolean
): Draft =>
  ((age, gain) =>
    Object.assign(state, {
      age,
      gain,
      rock: draftRock(draft, age) * _ease(gain),
      corner: draftCorner(draft, age) * _ease(gain),
    }))(
    draft > 0 ? state.age + delta : 0,
    clamp(state.gain + (calm ? delta : -delta) / MOMENTS.ease)
  );

export var cornerWeight = (x: number, z: number, half: Span) =>
  ((along) =>
    Math.max(0, (along - MOMENTS.corner.from) / (1 - MOMENTS.corner.from)) **
    2)(
    ((x / half[0]) * MOMENTS.corner.side[0] +
      (z / half[1]) * MOMENTS.corner.side[1]) /
      2
  );

export var moments = { cloud: 0, breath: 0, rock: 0, corner: 0 };
