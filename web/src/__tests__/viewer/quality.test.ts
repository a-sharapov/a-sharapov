import { describe, expect, test } from 'bun:test';
import type { Device } from '#lib/common/graphics.ts';
import {
  forcedTier,
  QUALITY,
  tierOf,
} from '#lib/components/@Viewer/Scene/quality.ts';
import { dprLimit } from '#lib/components/@Viewer/Scene/resolution.ts';

const _device = (renderer: string, extra: Partial<Device> = {}): Device => ({
  renderer,
  caveat: false,
  cores: 8,
  memory: 8,
  ...extra,
});

const _INTEGRATED =
  'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)';
const _DISCRETE =
  'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)';
const _MODERN =
  'ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)';

describe('tierOf', () => {
  test('integrated and software graphics stay on the low tier', () => {
    expect(tierOf(_device(_INTEGRATED, { cores: 16, memory: 16 }), false)).toBe(
      'low'
    );
    expect(
      tierOf(_device('llvmpipe (LLVM 17.0.6, 256 bits)', { cores: 16 }), false)
    ).toBe('low');
  });

  test('a discrete card with spare cores stays on the high tier', () => {
    expect(tierOf(_device(_DISCRETE), false)).toBe('high');
  });

  test('four cores or a coarse pointer drop even a discrete card', () => {
    expect(tierOf(_device(_DISCRETE, { cores: 4 }), false)).toBe('low');
    expect(tierOf(_device(_DISCRETE, { cores: 16 }), true)).toBe('low');
  });

  test('modern graphics follow memory and core count', () => {
    expect(tierOf(_device(_MODERN), false)).toBe('high');
    expect(tierOf(_device(_MODERN, { memory: 4 }), false)).toBe('low');
    expect(
      tierOf(_device('WebKit WebGL', { cores: 16, memory: 16 }), false)
    ).toBe('high');
  });
});

describe('forcedTier', () => {
  test('dev flags pick a tier and anything else is left alone', () => {
    expect(forcedTier('weak')).toBe('low');
    expect(forcedTier('strong')).toBe('high');
    expect(forcedTier(null)).toBeNull();
    expect(forcedTier('nope')).toBeNull();
  });
});

describe('QUALITY', () => {
  test('the high tier keeps the full pass list', () => {
    expect(QUALITY.high.ao).toBe(true);
    expect(QUALITY.high.dof).toBe(true);
    expect(QUALITY.high.beams).toBe(true);
    expect(QUALITY.high.bloom).toBe(true);
    expect(QUALITY.high.traa).toBe(true);
    expect(QUALITY.high.motion).toBe(true);
    expect(QUALITY.high.extraShadows).toBe(true);
    expect(QUALITY.high.shadowMap).toBe(2048);
    expect(QUALITY.high.reflection).toBe(0.5);
    expect(QUALITY.high.steamSteps).toBe(28);
    expect(QUALITY.high.dpr).toEqual([1, 1.75]);
  });

  test('the high tier caps large buffers while retaining native 4K footage', () => {
    const { maxPixels, dpr } = QUALITY.high;
    expect(dprLimit(1440, 900, maxPixels, dpr)).toEqual([1, 1.75]);
    expect(dprLimit(2560, 1600, maxPixels, dpr)).toEqual([1, 1.5]);
    expect(dprLimit(3840, 2400, maxPixels, dpr)).toEqual([1, 1]);
    expect(dprLimit(1600, 850, maxPixels, [2.4, 2.4])).toEqual([2.4, 2.4]);
    expect(dprLimit(5120, 2880, maxPixels, dpr)[1]).toBeLessThan(1);
  });

  test('the low tier drops pixel-heavy passes before they compile', () => {
    expect(QUALITY.low.ao).toBe(false);
    expect(QUALITY.low.dof).toBe(false);
    expect(QUALITY.low.beams).toBe(false);
    expect(QUALITY.low.bloom).toBe(false);
    expect(QUALITY.low.traa).toBe(false);
    expect(QUALITY.low.motion).toBe(false);
    expect(QUALITY.low.extraShadows).toBe(false);
    expect(QUALITY.low.shadowMap).toBe(512);
    expect(QUALITY.low.reflection).toBe(0.2);
    expect(QUALITY.low.steamSteps).toBe(8);
    expect(QUALITY.low.maxPixels).toBe(1280 * 720);
    expect(QUALITY.low.dpr).toEqual([0.5, 1]);
  });
});
