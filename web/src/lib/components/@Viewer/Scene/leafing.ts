import { clamp } from '#lib/common/utils.ts';

export var LEAF = {
  seconds: 0.58,
  hurry: 2.4,
  frame: 1 / 30,
  half: [10.5, 14.85] as [number, number],
  thickness: 0.01,
  pitch: 0.012,
  base: 0.06,
  slots: 4,
  out: 31,
  clear: 30,
  turn: 0.54,
  free: 3.4,
  air: [14, 18] as [number, number],
  lift: 1,
  tilt: 0.05,
  clip: {
    x: [9.45, 10.25] as [number, number],
    z: [-15.15, -11.95] as [number, number],
    height: 0.166,
  },
};

export var INK = { in: 0.6, out: 0.2 };

var _smooth = (from: number, to: number, x: number) =>
  ((t) => t * t * (3 - 2 * t))(clamp((x - from) / (to - from)));

var _ease = (t: number) =>
  ((x) => x * x * x * (x * (x * 6 - 15) + 10))(clamp(t));

var _curve = (a: number, b: number, s: number) =>
  3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;

var _bezierEase =
  (x1: number, y1: number, x2: number, y2: number) =>
  (t: number): number =>
    ((x) =>
      x <= 0 || x >= 1
        ? x
        : _curve(
            y1,
            y2,
            Array.from({ length: 22 }).reduce<[number, number]>(
              ({ 0: low, 1: high }) =>
                ((mid) => (_curve(x1, x2, mid) < x ? [mid, high] : [low, mid]))(
                  (low + high) / 2
                ),
              [0, 1]
            )[1]
          ))(clamp(t));

export var inkIn = _bezierEase(0.22, 1, 0.36, 1);
export var inkOut = _bezierEase(0.42, 0, 1, 1);

export var leafSlot = (slot: number) => LEAF.base + slot * LEAF.pitch;

export type LeafPose = {
  slide: number;
  lift: number;
  tilt: number;
  rise: number;
  over: boolean;
};

var _air = (slide: number) =>
  _smooth(LEAF.free, LEAF.air[0], slide) *
  (1 - _smooth(LEAF.air[1], LEAF.out, slide));

var _over = (slide: number): LeafPose =>
  ((air) => ({
    slide,
    lift: LEAF.lift * air,
    tilt: LEAF.tilt * air,
    rise: 0.5 * _smooth(LEAF.clear, LEAF.out, slide),
    over: true,
  }))(_air(slide));

var _under = (slide: number): LeafPose =>
  ((sunk) => ({
    slide,
    lift: -(LEAF.slots - 1) * LEAF.pitch * sunk,
    tilt: 0,
    rise: 0.5 + 0.5 * sunk,
    over: false,
  }))(_smooth(LEAF.out, LEAF.clear, slide));

export var leafPose = (u: number): LeafPose =>
  ((t) =>
    t <= LEAF.turn
      ? _over(LEAF.out * _ease(t / LEAF.turn))
      : _under(LEAF.out * _ease((1 - t) / (1 - LEAF.turn))))(clamp(u));

type XYZ = [number, number, number];

export var leafPivot = (pose: LeafPose): { position: XYZ; tilt: number } => ({
  position: [
    0,
    leafSlot(LEAF.slots - 1) + pose.lift,
    LEAF.half[1] - pose.slide,
  ],
  tilt: pose.tilt,
});

export var leafPoint = (pose: LeafPose, x: number, y: number, z: number): XYZ =>
  (({ position, tilt }, back) => [
    position[0] + x,
    position[1] + y * Math.cos(tilt) - back * Math.sin(tilt),
    position[2] + y * Math.sin(tilt) + back * Math.cos(tilt),
  ])(leafPivot(pose), z - LEAF.half[1]);

export var packLevel = (pose: LeafPose, slot: number) =>
  leafSlot(slot) + pose.rise * LEAF.pitch;

export type Leafing = {
  shown: number;
  from: number;
  to: number;
  u: number;
  dir: number;
};

export var createLeafing = (): Leafing => ({
  shown: 0,
  from: 0,
  to: 0,
  u: 0,
  dir: 0,
});

export var leafTop = (state: Leafing) =>
  state.dir === 0 ? state.shown : state.dir > 0 ? state.from : state.to;

var _rest = (state: Leafing, index: number) =>
  Object.assign(state, { shown: index, from: index, to: index, u: 0, dir: 0 });

var _start = (state: Leafing, goal: number) =>
  ((dir) =>
    Object.assign(state, {
      from: state.shown,
      to: goal,
      dir,
      u: dir > 0 ? 0 : 1,
    }))(Math.sign(goal - state.shown));

var _reverse = (state: Leafing) =>
  Object.assign(state, { from: state.to, to: state.from, dir: -state.dir });

var _advance = (state: Leafing, delta: number, goal: number, pace: number) => (
  (state.u = clamp(
    state.u +
      (state.dir *
        Math.min(delta, LEAF.frame) *
        Math.max(pace, goal === state.to ? 1 : LEAF.hurry)) /
        LEAF.seconds
  )),
  (state.dir > 0 ? state.u >= 1 : state.u <= 0) && _rest(state, state.to)
);

export var stepLeafing = (
  state: Leafing,
  delta: number,
  goal: number,
  still = false,
  pace = 1
): boolean =>
  ((busy) => (
    still
      ? _rest(state, goal)
      : (state.dir === 0 && goal !== state.shown && _start(state, goal),
        state.dir !== 0 &&
          goal === state.from &&
          goal !== state.to &&
          _reverse(state),
        state.dir !== 0 && _advance(state, delta, goal, pace)),
    busy || state.dir !== 0
  ))(state.dir !== 0 || goal !== state.shown);

type Ink = { value: number; from: number; to: number; t: number };

export var createInk = (): Ink => ({ value: 0, from: 0, to: 0, t: 0 });

export var stepInk = (ink: Ink, delta: number, shown: boolean): number =>
  ((to) => (
    to !== ink.to && Object.assign(ink, { from: ink.value, to, t: 0 }),
    (ink.t += delta),
    (ink.value =
      ink.from +
      (ink.to - ink.from) *
        (ink.to > 0 ? inkIn(ink.t / INK.in) : inkOut(ink.t / INK.out)))
  ))(shown ? 1 : 0);
