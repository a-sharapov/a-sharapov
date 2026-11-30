import { describe, expect, test } from 'bun:test';
import {
  adaptFrame,
  DPR_STEP,
  dprLimit,
  FALLBACK_FRAME,
  FALLBACK_HOLD,
  type FrameSample,
  fitDpr,
  nextDpr,
} from '#lib/components/@Viewer/Scene/resolution.ts';

const _window = (sample: FrameSample) =>
  Array.from({ length: 90 }, () => sample);

const _gpuBound = _window({ interval: 1 / 30, cpu: 0.004 });

describe('adaptive pixel density', () => {
  test('a GPU-bound window lowers the density one step', () =>
    expect(nextDpr(1.75, _gpuBound, 1)).toBe(1.75 - DPR_STEP));

  test('a CPU-bound or fast window keeps the density', () => {
    expect(nextDpr(1.75, _window({ interval: 1 / 30, cpu: 0.03 }), 1)).toBe(
      1.75
    );
    expect(nextDpr(1.75, _window({ interval: 1 / 60, cpu: 0.004 }), 1)).toBe(
      1.75
    );
  });

  test('the density never drops below the floor of the quality tier', () => {
    expect(nextDpr(1.1, _gpuBound, 1)).toBe(1);
    expect(nextDpr(2.4, _gpuBound, 2.4)).toBe(2.4);
  });
});

const _PIXELS = 1280 * 720;

const _frame = (
  extra: Partial<Parameters<typeof adaptFrame>[0]> = {}
): Parameters<typeof adaptFrame>[0] => ({
  dpr: 1,
  interval: 1 / 60,
  cpu: 0.004,
  width: 1440,
  height: 900,
  maxPixels: Number.POSITIVE_INFINITY,
  limit: [1, 1.75],
  phase: 'settled',
  still: false,
  visible: true,
  escape: false,
  samples: [],
  pace: [],
  ...extra,
});

describe('pixel cap', () => {
  test('a high tier keeps its density range', () => {
    expect(dprLimit(1440, 900, Number.POSITIVE_INFINITY, [1, 1.75])).toEqual([
      1, 1.75,
    ]);
    expect(fitDpr(1.5, 1440, 900, Number.POSITIVE_INFINITY, [1, 1.75])).toBe(
      1.5
    );
  });

  test('a low tier fits inside 1280×720 and never starts above 1', () => {
    const capped = fitDpr(2, 1440, 900, _PIXELS, [0.5, 1]);
    expect(capped).toBeLessThan(1);
    expect(capped * 1440 * capped * 900).toBeLessThanOrEqual(_PIXELS + 1);
    expect(dprLimit(1280, 720, _PIXELS, [0.5, 1])).toEqual([0.5, 1]);
  });

  test('a very large window may go below the nominal floor', () => {
    const capped = fitDpr(1, 3840, 2160, _PIXELS, [0.5, 1]);
    expect(capped).toBeLessThan(0.5);
    expect(capped * 3840 * capped * 2160).toBeLessThanOrEqual(_PIXELS + 1);
  });
});

describe('video escape', () => {
  test('slow settled frames at the floor leave the low tier', () => {
    const pace = Array.from({ length: 30 }, () => 0.05);
    expect(
      adaptFrame(
        _frame({
          dpr: 0.5,
          interval: 0.05,
          maxPixels: _PIXELS,
          limit: [0.5, 1],
          width: 1280,
          height: 720,
          escape: true,
          pace,
        })
      ).fallback
    ).toBe(true);
  });

  test('a steady 30 fps and a still frame stay in 3D', () => {
    const pace = Array.from({ length: 40 }, () => 1 / 30);
    expect(1 / 30).toBeLessThan(FALLBACK_FRAME);
    expect(
      adaptFrame(
        _frame({
          dpr: 0.5,
          interval: 1 / 30,
          maxPixels: _PIXELS,
          limit: [0.5, 1],
          width: 1280,
          height: 720,
          escape: true,
          pace,
        })
      ).fallback
    ).toBe(false);
    expect(
      adaptFrame(
        _frame({
          still: true,
          escape: true,
          interval: 0.05,
          dpr: 0.5,
          maxPixels: _PIXELS,
          limit: [0.5, 1],
          pace: [0.05, 0.05],
        })
      ).fallback
    ).toBe(false);
  });

  test('the high tier does not escape and one hitch is not enough', () => {
    const slow = Array.from({ length: 40 }, () => 0.05);
    expect(
      adaptFrame(
        _frame({
          dpr: 1,
          interval: 0.05,
          escape: false,
          pace: slow,
        })
      ).fallback
    ).toBe(false);
    expect(
      adaptFrame(
        _frame({
          dpr: 0.5,
          interval: 2,
          maxPixels: _PIXELS,
          limit: [0.5, 1],
          width: 1280,
          height: 720,
          escape: true,
          pace: [],
        })
      ).fallback
    ).toBe(false);
    expect(FALLBACK_HOLD).toBe(1);
  });

  test('an oversized buffer is cut before the slow-frame window fills', () => {
    expect(
      adaptFrame(
        _frame({
          dpr: 1,
          maxPixels: _PIXELS,
          limit: [0.5, 1],
          phase: 'boot',
          samples: _gpuBound,
        })
      ).dpr
    ).toBeLessThan(1);
  });
});
