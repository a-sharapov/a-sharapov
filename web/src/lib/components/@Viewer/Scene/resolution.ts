var _WINDOW = 90;

var _SLOW = 1 / 48;

var _GPU_BOUND = 0.6;

export var DPR_STEP = 0.25;

export type FrameSample = { interval: number; cpu: number };

var _median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[values.length >> 1] ?? 0;

export var nextDpr = (dpr: number, samples: FrameSample[], floor: number) =>
  ((interval, cpu) =>
    samples.length >= _WINDOW && interval > _SLOW && cpu < interval * _GPU_BOUND
      ? Math.max(floor, dpr - DPR_STEP)
      : dpr)(
    _median(samples.map(({ interval }) => interval)),
    _median(samples.map(({ cpu }) => cpu))
  );

export var windowFull = (samples: FrameSample[]) => samples.length >= _WINDOW;

export var FALLBACK_FRAME = 1 / 28;

export var FALLBACK_HOLD = 1;

var _FALLBACK_FRAMES = 2;

export var dprBudget = (
  cssWidth: number,
  cssHeight: number,
  maxPixels: number
) => Math.sqrt(maxPixels / Math.max(cssWidth * cssHeight, 1));

export var fitDpr = (
  dpr: number,
  cssWidth: number,
  cssHeight: number,
  maxPixels: number,
  limit: readonly [number, number]
) =>
  ((ceiling) => Math.min(ceiling, Math.max(Math.min(limit[0], ceiling), dpr)))(
    Math.min(limit[1], dprBudget(cssWidth, cssHeight, maxPixels))
  );

export var dprLimit = (
  cssWidth: number,
  cssHeight: number,
  maxPixels: number,
  limit: readonly [number, number]
): [number, number] =>
  ((ceiling) => [Math.min(limit[0], ceiling), ceiling])(
    fitDpr(limit[1], cssWidth, cssHeight, maxPixels, limit)
  );

var dprFloor = (
  cssWidth: number,
  cssHeight: number,
  maxPixels: number,
  limit: readonly [number, number]
) =>
  ((ceiling) => Math.min(limit[0], ceiling))(
    Math.min(limit[1], dprBudget(cssWidth, cssHeight, maxPixels))
  );

var _tail = (intervals: number[], horizon: number) => {
  const items: number[] = [];
  let sum = 0;
  for (
    let index = intervals.length - 1;
    index >= 0 && sum < horizon;
    index -= 1
  ) {
    const value = intervals[index] ?? 0;
    items.push(value);
    sum += value;
  }
  return items;
};

export var trailingSlow = (intervals: number[], frame: number, hold: number) =>
  ((taken) =>
    taken.length >= _FALLBACK_FRAMES &&
    taken.reduce((total, value) => total + value, 0) >= hold &&
    _median(taken) > frame)(_tail(intervals, hold));

export type Adapt = {
  dpr: number;
  samples: FrameSample[];
  pace: number[];
  fallback: boolean;
};

export var adaptFrame = (input: {
  dpr: number;
  interval: number;
  cpu: number;
  width: number;
  height: number;
  maxPixels: number;
  limit: readonly [number, number];
  phase: string;
  still: boolean;
  visible: boolean;
  escape: boolean;
  samples: FrameSample[];
  pace: number[];
}): Adapt => {
  const watching =
    (input.phase === 'moving' || input.phase === 'settled') &&
    !input.still &&
    input.interval < 0.25 &&
    input.visible;
  const samples = watching
    ? input.samples.concat({ interval: input.interval, cpu: input.cpu })
    : input.samples;
  const floor = dprFloor(
    input.width,
    input.height,
    input.maxPixels,
    input.limit
  );
  const fitted = fitDpr(
    input.dpr,
    input.width,
    input.height,
    input.maxPixels,
    input.limit
  );
  const stepped =
    watching && windowFull(samples) ? nextDpr(fitted, samples, floor) : fitted;
  const dpr = fitDpr(
    stepped,
    input.width,
    input.height,
    input.maxPixels,
    input.limit
  );
  const counting =
    input.phase === 'settled' &&
    !input.still &&
    input.visible &&
    dpr <= floor + 1e-3;
  const pace = counting ? input.pace.concat(input.interval).slice(-120) : [];
  return {
    dpr,
    samples: dpr === input.dpr ? samples : [],
    pace,
    fallback:
      input.escape &&
      counting &&
      trailingSlow(pace, FALLBACK_FRAME, FALLBACK_HOLD),
  };
};
