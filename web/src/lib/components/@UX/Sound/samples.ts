import { ASSETS } from '#lib/common/constants.ts';
import { dB } from './cues';
import type { Cue } from './voices';

export type SampleName =
  | 'paper-lift'
  | 'paper-pat'
  | 'book-lift'
  | 'book-pat'
  | 'strap'
  | 'cover-open'
  | 'cover-close'
  | 'lamp-click'
  | 'pen'
  | 'pencil'
  | 'stylus'
  | 'clink'
  | 'plane-launch'
  | 'plane-pat'
  | 'card-flick'
  | 'card-slide'
  | 'card-tap'
  | 'tablet-pat'
  | 'crinkle'
  | 'room'
  | 'clock';

export type Clip = { buffer: AudioBuffer; offset: number; trim?: number };

export type Bank = Map<SampleName, Clip[]>;

export type SampleCue = {
  sample: SampleName;
  level: number;
  rate?: number;
  cutoff?: number;
};

export var SAMPLE_BASE = `${ASSETS}/sounds`;

export var SAMPLE_FILES: Record<SampleName, string[]> = {
  'paper-lift': ['paper-lift-1', 'paper-lift-2'],
  'paper-pat': ['paper-pat'],
  'book-lift': ['book-lift-1', 'book-lift-2'],
  'book-pat': ['book-pat-1', 'book-pat-2', 'book-pat-3'],
  strap: ['strap'],
  'cover-open': ['cover-open'],
  'cover-close': ['cover-close'],
  'lamp-click': ['lamp-click-1', 'lamp-click-2'],
  pen: ['pen-1', 'pen-2'],
  pencil: ['pencil-1', 'pencil-2'],
  stylus: ['stylus'],
  clink: ['clink-1', 'clink-2', 'clink-3'],
  'plane-launch': ['plane-launch-1', 'plane-launch-2'],
  'plane-pat': ['plane-pat-1', 'plane-pat-2'],
  'card-flick': ['card-flick'],
  'card-slide': ['card-slide-1', 'card-slide-2'],
  'card-tap': ['card-tap'],
  'tablet-pat': ['tablet-pat-1', 'tablet-pat-2'],
  crinkle: ['crinkle'],
  room: ['room'],
  clock: ['clock'],
};

export var SAMPLE_CUES: Partial<Record<Cue, SampleCue>> = {
  paperLift: { sample: 'paper-lift', level: dB(-32.5) },
  bookLift: { sample: 'book-lift', level: dB(-29.5), rate: 0.96 },
  tabletLift: {
    sample: 'book-lift',
    level: dB(-31.5),
    rate: 0.81,
    cutoff: 2500,
  },
  paperPat: { sample: 'paper-pat', level: dB(-24), rate: 1.07 },
  bookPat: { sample: 'book-pat', level: dB(-21.5), rate: 0.94, cutoff: 4500 },
  tabletPat: { sample: 'tablet-pat', level: dB(-21) },
  planePat: { sample: 'plane-pat', level: dB(-29) },
  planeLaunch: { sample: 'plane-launch', level: dB(-34), cutoff: 6200 },
  strap: { sample: 'strap', level: dB(-34), rate: 1.12 },
  coverOpen: { sample: 'cover-open', level: dB(-30) },
  coverClose: { sample: 'cover-close', level: dB(-32.5) },
  click: { sample: 'lamp-click', level: dB(-23), cutoff: 6800 },
  flick: { sample: 'card-flick', level: dB(-30.5) },
  slide: { sample: 'card-slide', level: dB(-32.5) },
  tap: { sample: 'card-tap', level: dB(-31.5), cutoff: 6500 },
  penTock: { sample: 'pen', level: dB(-30.5) },
  pencilTock: { sample: 'pencil', level: dB(-31.5) },
  stylusTock: { sample: 'stylus', level: dB(-35.5) },
  clink: { sample: 'clink', level: dB(-30.5), rate: 0.96, cutoff: 4800 },
};

var _TRIM: Record<string, number> = {
  'paper-lift-1': -2.5,
  'paper-lift-2': 1.5,
  'book-lift-1': -2.5,
  'book-lift-2': 2.5,
  'book-pat-1': -0.5,
  'book-pat-3': -1.5,
  'tablet-pat-2': -3.5,
  'plane-launch-1': -5.5,
  'plane-launch-2': 2.5,
  'pen-2': 1,
  'pencil-2': 1.8,
  'clink-2': -1,
  'lamp-click-2': -1.5,
};

export var ROOM_LOOP = { start: 0.5, length: 18 };

export var CLOCK_LOOP = { start: 0.5, length: 7.99954 };

var _LOOPS: SampleName[] = ['room', 'clock'];

export var JITTER = { rate: 0.048, gain: 1.5 };

export var leadOffset = (data: Float32Array, sampleRate: number) =>
  ((peak) =>
    ((threshold) =>
      ((index) => Math.max(0, (index < 0 ? 0 : index) / sampleRate - 0.002))(
        data.findIndex((value) => Math.abs(value) > threshold)
      ))(peak * dB(-40)))(
    data.reduce((max, value) => Math.max(max, Math.abs(value)), 0)
  );

export var pickClip = (clips: Clip[], random: number, previous?: Clip) =>
  ((skip) =>
    ((length) =>
      ((index) => clips[skip >= 0 && index >= skip ? index + 1 : index]!)(
        Math.min(length - 1, Math.floor(random * length))
      ))(clips.length - Number(skip >= 0)))(
    previous && clips.length > 1 ? clips.indexOf(previous) : -1
  );

export var jitter = (random: number, spread: number) =>
  1 + (random - 0.5) * spread;

export var jitterGain = (random: number) => dB((random - 0.5) * JITTER.gain);

var _clip = (buffer: AudioBuffer, name: SampleName, file: string): Clip => ({
  buffer,
  trim: dB(_TRIM[file] ?? 0),
  offset: _LOOPS.includes(name)
    ? 0
    : leadOffset(buffer.getChannelData(0), buffer.sampleRate),
});

var _load = (ctx: BaseAudioContext, file: string, base: string) =>
  fetch(`${base}/${file}.mp3`)
    .then((response) =>
      response.ok
        ? response.arrayBuffer()
        : Promise.reject(new Error(`${file}: ${response.status}`))
    )
    .then((data) => ctx.decodeAudioData(data));

export var loadBank = (
  ctx: BaseAudioContext,
  bank: Bank,
  base = SAMPLE_BASE,
  ready?: (name: SampleName, clip: Clip) => void
): Promise<Bank> =>
  Promise.all(
    (Object.entries(SAMPLE_FILES) as Array<[SampleName, string[]]>).flatMap(
      ({ 0: name, 1: files }) =>
        files.map((file) =>
          _load(ctx, file, base).then(
            (buffer) =>
              ((clip) =>
                void (bank.set(name, [...(bank.get(name) ?? []), clip]),
                ready?.(name, clip)))(_clip(buffer, name, file)),
            () => undefined
          )
        )
    )
  ).then(() => bank);
