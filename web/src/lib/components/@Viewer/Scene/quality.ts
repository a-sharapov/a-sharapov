import { type Device, probeDevice, weakDevice } from '#lib/common/graphics.ts';
import { isClient } from '#lib/common/utils.ts';

export type Tier = 'high' | 'low';

export type Quality = {
  tier: Tier;
  dpr: [min: number, max: number];
  maxPixels: number;
  ao: boolean;
  aoHalfResolution: boolean;
  dof: boolean;
  beams: boolean;
  bloom: boolean;
  traa: boolean;
  motion: boolean;
  shadowMap: number;
  extraShadows: boolean;
  reflection: number;
  steamSteps: number;
};

var _CORES = 4;
var _PIXELS = 1280 * 720;

export var QUALITY: Record<Tier, Quality> = {
  high: {
    tier: 'high',
    dpr: [1, 1.75],
    maxPixels: Number.POSITIVE_INFINITY,
    ao: true,
    aoHalfResolution: false,
    dof: true,
    beams: true,
    bloom: true,
    traa: true,
    motion: true,
    shadowMap: 2048,
    extraShadows: true,
    reflection: 0.5,
    steamSteps: 28,
  },
  low: {
    tier: 'low',
    dpr: [0.5, 1],
    maxPixels: _PIXELS,
    ao: false,
    aoHalfResolution: true,
    dof: false,
    beams: false,
    bloom: false,
    traa: false,
    motion: false,
    shadowMap: 512,
    extraShadows: false,
    reflection: 0.2,
    steamSteps: 8,
  },
};

export var forcedTier = (flag: string | null): Tier | null =>
  flag === 'weak' ? 'low' : flag === 'strong' ? 'high' : null;

export var tierOf = (device: Device, coarse: boolean): Tier =>
  coarse || device.cores <= _CORES || weakDevice(device) ? 'low' : 'high';

export var detectTier = (): Tier =>
  !isClient
    ? 'high'
    : (forcedTier(
        import.meta.env.DEV
          ? new URLSearchParams(location.search).get('gpu')
          : null
      ) ?? tierOf(probeDevice(), matchMedia('(pointer: coarse)').matches));
