import { dB, type Lamp, type Mood, type Placement, planeVoice } from './cues';
import { loadBank } from './samples';
import {
  type Cue,
  createAmbience,
  createNoise,
  createRustle,
  createWhoosh,
  playCue,
  type Voice,
  type WhooshState,
} from './voices';

export type SoundFrame = {
  delta: number;
  whoosh: WhooshState;
  rustle: { activity: number; pan: number };
  lamp: Lamp;
};

export type Gesture = 'assemble' | 'separate' | 'next' | 'prev';

type Beat = {
  cue: Cue;
  at: number;
  pan: number;
  gain: number;
  rate: number;
};

var _PAPER: Record<Gesture, Beat[]> = {
  assemble: [
    { cue: 'slide', at: 0, pan: -0.07, gain: 0.83, rate: 1.18 },
    { cue: 'tap', at: 0.115, pan: 0.055, gain: 0.51, rate: 1.15 },
    { cue: 'tap', at: 0.205, pan: -0.045, gain: 0.68, rate: 0.95 },
    { cue: 'paperPat', at: 0.33, pan: 0, gain: 0.42, rate: 0.89 },
  ],
  separate: [
    { cue: 'tap', at: 0, pan: 0, gain: 0.62, rate: 0.87 },
    { cue: 'slide', at: 0.06, pan: -0.075, gain: 0.85, rate: 0.94 },
    { cue: 'flick', at: 0.15, pan: 0.075, gain: 0.54, rate: 1.15 },
  ],
  next: [
    { cue: 'paperLift', at: 0, pan: 0.23, gain: 0.91, rate: 1.09 },
    { cue: 'flick', at: 0.135, pan: -0.06, gain: 0.52, rate: 0.92 },
    { cue: 'paperPat', at: 0.39, pan: -0.28, gain: 0.32, rate: 1.12 },
  ],
  prev: [
    { cue: 'paperLift', at: 0, pan: -0.26, gain: 0.91, rate: 0.94 },
    { cue: 'flick', at: 0.19, pan: 0.07, gain: 0.48, rate: 0.84 },
    { cue: 'paperPat', at: 0.43, pan: 0.23, gain: 0.34, rate: 1.05 },
  ],
};

var _LEVEL = dB(5);
var _LOOKAHEAD = 0.008;
var _TAP: Beat[] = [{ cue: 'tap', pan: 0, gain: 0.6, rate: 1, at: 0 }];

export var paperBeats = (gesture: Gesture, reduced: boolean, elapsed: number) =>
  (reduced ? _TAP : _PAPER[gesture]).flatMap((beat, i, steps) => {
    const next = steps[i + 1];
    const grace = Math.min(0.06, next ? (next.at - beat.at) / 2 : 0.06);
    return beat.at + grace < elapsed
      ? []
      : [{ ...beat, at: Math.max(0, beat.at - elapsed) }];
  });

var _master = (ctx: AudioContext) => {
  const master = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  master.gain.value = 0;
  limiter.threshold.value = -12;
  limiter.knee.value = 6;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  master.connect(limiter).connect(ctx.destination);
  return master;
};

var _REFLECTIONS = [
  [4.1, 10.4, 17.9, 29.8],
  [6.8, 8.7, 21.3, 26.4],
];

var _desk = (ctx: AudioContext, master: GainNode, noise: AudioBuffer) => {
  const dry = ctx.createBiquadFilter();
  dry.type = 'highshelf';
  dry.frequency.value = 4600;
  dry.gain.value = -1.6;
  dry.connect(master);
  const ir = ctx.createBuffer(
    2,
    Math.round(ctx.sampleRate * 0.11),
    ctx.sampleRate
  );
  const texture = noise.getChannelData(0);
  _REFLECTIONS.forEach((times, side) => {
    const data = ir.getChannelData(side);
    times.forEach(
      (ms, i) =>
        void (data[Math.round((ctx.sampleRate * ms) / 1000)] =
          0.16 * (-0.68) ** i)
    );
    for (let i = Math.floor(0.012 * ctx.sampleRate); i < ir.length; i++) {
      data[i] =
        data[i]! +
        texture[ir.length * side + i]! *
          0.029 *
          Math.exp(-i / (0.023 * ctx.sampleRate));
    }
  });
  const bounce = ctx.createConvolver();
  bounce.normalize = false;
  bounce.buffer = ir;
  const wood = ctx.createBiquadFilter();
  wood.type = 'lowpass';
  wood.frequency.value = 3500;
  wood.channelCountMode = 'explicit';
  wood.channelCount = 1;
  dry.connect(wood).connect(bounce).connect(master);
  return dry;
};

export var createMixer = (ctx: AudioContext, mood: Mood) => {
  const master = _master(ctx);
  const noise = createNoise(ctx);
  const voice: Voice = {
    ctx,
    out: _desk(ctx, master, noise.white),
    noise,
    bank: new Map(),
    recent: new Map(),
  };
  const channel = () =>
    ((bus) => (bus.connect(voice.out), bus))(ctx.createGain());
  const shots = { ...voice, out: channel() };
  const ambience = createAmbience(
    { ...voice, out: master },
    mood,
    ctx.currentTime
  );
  const whoosh = createWhoosh(voice, ctx.currentTime);
  const rustle = createRustle(voice, ctx.currentTime);
  const state = {
    paper: null as GainNode | null,
    moving: false,
    folding: false,
  };
  const cancel = () =>
    void (state.paper?.gain.setTargetAtTime(0, ctx.currentTime, 0.009),
    (state.paper = null));
  const paper = (
    gesture: Gesture,
    pan: number,
    reduced: boolean,
    elapsed: number
  ) => {
    cancel();
    const out = ctx.createGain();
    state.paper = out;
    out.connect(shots.out);
    const at = ctx.currentTime + _LOOKAHEAD;
    const sheet = { ...voice, out };
    paperBeats(gesture, reduced, elapsed).forEach(
      (beat) =>
        void playCue(sheet, beat.cue, at + beat.at, {
          pan: Math.min(0.85, Math.max(-0.85, pan + beat.pan)),
          gain: beat.gain,
          rate: beat.rate,
        })
    );
  };
  const motion = (
    delta: number,
    air: WhooshState,
    sheet: SoundFrame['rustle']
  ) => {
    const at = ctx.currentTime;
    void ((air.gain > 0 || state.moving) && whoosh.update(air, at));
    void (
      (sheet.activity > 0 || state.folding) &&
      rustle.update(
        sheet.activity,
        sheet.pan,
        Math.min(delta, 0.1),
        at + _LOOKAHEAD
      )
    );
    state.moving = air.gain > 0;
    state.folding = sheet.activity > 0;
  };
  const frame = ({ delta, whoosh: air, rustle: sheet, lamp }: SoundFrame) =>
    void (motion(delta, air, sheet), ambience.lamp(lamp, ctx.currentTime));
  const pause = () =>
    void (cancel(),
    shots.out.gain.setTargetAtTime(0, ctx.currentTime, 0.012),
    (shots.out = channel()),
    motion(0, { ...planeVoice(0), pan: 0 }, { activity: 0, pan: 0 }));
  const stop = () =>
    void (pause(),
    ambience.lamp({ power: 0, gain: 0, pan: 0 }, ctx.currentTime));
  void loadBank(
    ctx,
    voice.bank,
    undefined,
    (name, clip) =>
      void (
        (name === 'room' || name === 'clock') &&
        ambience[name](clip, ctx.currentTime)
      )
  );
  return {
    ctx,
    voice,
    master,
    frame,
    pause,
    stop,
    paper,
    cancel,
    fade: (on: boolean) =>
      void master.gain.setTargetAtTime(
        on ? _LEVEL : 0,
        ctx.currentTime,
        on ? 0.035 : 0.018
      ),
    mood: (next: Mood) => void ambience.mood(next, ctx.currentTime),
    play: (cue: Cue, placement: Placement, after: number) =>
      void playCue(shots, cue, ctx.currentTime + _LOOKAHEAD + after, placement),
  };
};
