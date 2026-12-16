import type { Theme } from '#lib/common/types.ts';
import { clamp, lerp } from '#lib/common/utils.ts';
import {
  crossed,
  type Placement,
  planeVoice,
} from '#lib/components/@UX/Sound/cues.ts';
import sound, { type SoundFrame } from '#lib/components/@UX/Sound/engine.ts';
import type { Cue } from '#lib/components/@UX/Sound/voices.ts';
import { carryEase, PLANE_FOLD, REVEAL_AT, THROW } from '../Scene/timing';
import type { Clip, Leg, Spot } from '../Video/video';
import { CARRIED, cardCues, carriedCues, coverRustle } from './choreography';

type Play = (cue: Cue, placement: Placement) => void;

type Knot = [seconds: number, speed: number, pan: number, gain: number];

var _BACK: Knot[] = [
  [0, 0, -0.04, 1.35],
  [0.22, 44, 0.15, 1.35],
  [0.36, 39, 0.22, 1.35],
  [0.65, 35, -0.05, 1.35],
  [1.42, 40, -0.8, 1],
  [1.73, 41, -0.8, 1.25],
  [1.94, 24, -0.64, 1.35],
];

var _AROUND: Knot[] = [
  [0, 0, 0, 1.22],
  [0.22, 38, 0.16, 1.1],
  [0.68, 26, -0.24, 1.09],
  [1.08, 24, -0.39, 1],
  [1.66, 27, -0.8, 0.89],
  [2.78, 36, -0.8, 0.76],
  [3.184, 20, -0.8, 0.81],
];

var _TOSS: Knot[] = [
  [0, 0, 0, 1.35],
  [0.2, 36, 0.15, 1.35],
  [0.47, 28, 0.36, 1.35],
  [1.03, 23, 0, 1.35],
  [1.18, 31, 0.8, 1.08],
  [1.92, 27, 0.78, 1.24],
  [2.77, 28, 0, 1.24],
  [3.98, 26, -0.8, 0.96],
  [4.52, 24, -0.8, 1.15],
  [5.152, 18, -0.64, 1.35],
];

var _pass = (knots: Knot[], time: number) => {
  const end = knots.findIndex((knot) => time <= knot[0]);
  const index = end === -1 ? knots.length - 1 : Math.max(1, end);
  const a = knots[index - 1]!;
  const b = knots[index]!;
  const t = clamp((time - a[0]) / (b[0] - a[0]));
  return {
    speed: lerp(a[1], b[1], t),
    pan: lerp(a[2], b[2], t),
    gain: lerp(a[3], b[3], t),
  };
};

var _rise = (t: number, a: number, b: number) =>
  ((x) => x * x * (3 - 2 * x))(clamp((t - a) / (b - a)));

var _flight = (leg: Leg, clip: Clip, time: number) => {
  const toss = leg.name === 'toss';
  if (!toss && leg.to === 'portrait')
    return {
      launch: 0.02,
      touch: 1.82,
      speed:
        32 * _rise(time, 0, 0.19) * (1 - _rise(time, 0.19, 0.79)) +
        18 * _rise(time, 0.84, 1.4) * (1 - _rise(time, 1.42, 1.86)),
      pan: (leg.from === 'intro' ? -0.42 : -0.78) * (1 - _rise(time, 0, 1.7)),
      gain: leg.from === 'intro' ? 1.35 : 0.89 + 0.46 * _rise(time, 0, 1),
      fold: (t: number) => _rise(t, 0.78, 1.54),
    };
  if (leg.from !== 'portrait') return null;
  const around = leg.to !== 'intro';
  const start = toss ? (clip.thrown ?? THROW.delay) : 0;
  const launch = toss
    ? start + THROW.fold * THROW.seconds
    : around
      ? PLANE_FOLD.around
      : PLANE_FOLD.back;
  const route = toss ? _TOSS : around ? _AROUND : _BACK;
  return {
    launch,
    touch: launch + route.at(-1)![0],
    ..._pass(route, time - launch),
    fold: (t: number) => 1 - _rise(t, start, launch),
  };
};

var _progress = (clip: Clip, time: number) =>
  carryEase((time * REVEAL_AT) / (clip.reveal ?? clip.seconds));

var _flip = (time: number, seconds: number) =>
  1 - (1 - clamp(time / (seconds * 0.8))) ** 2.45;

var _lamp = (theme: Theme, spot: Spot) => ({
  pan: spot === 'intro' ? 0.15 : 0.38,
  power: theme === 'dark' ? 1 : 0,
  gain: spot === 'intro' ? 1 : 0.65,
});

export var scoreVideo = (
  leg: Leg,
  clip: Clip,
  theme: Theme,
  previous: number,
  time: number,
  play: Play
): SoundFrame => {
  const delta = time - previous;
  const from = _progress(clip, previous);
  const to = _progress(clip, time);
  const rustle = { activity: 0, pan: 0 };
  const flight = _flight(leg, clip, time);
  const pan = flight?.pan ?? 0;
  const inAir = flight && time >= flight.launch && time < flight.touch;
  const whoosh = { ...planeVoice(inAir ? flight.speed : 0), pan };
  whoosh.gain *= flight?.gain ?? 1;
  void (leg.from === 'card' || leg.to === 'card'
    ? ((flip) =>
        cardCues(flip(previous), flip(time), (cue, gain) =>
          play(cue, { pan: 0, gain: gain * 1.28 })
        ))((at: number) =>
        leg.from === 'card'
          ? 1 - _flip(at, clip.seconds)
          : _flip(at, clip.seconds)
      )
    : leg.name !== 'toss' &&
      from !== to &&
      CARRIED.forEach((name) => {
        if (leg.from !== name && leg.to !== name) return;
        const leaving = leg.from === name;
        const a = leaving ? 1 - from : from;
        const b = leaving ? 1 - to : to;
        carriedCues(
          name,
          a,
          b,
          (cue, gain, tool) =>
            play(cue, {
              pan: tool ? (cue === 'clink' ? -0.61 : -0.42) : -0.32 * (1 - b),
              gain: gain * (leaving ? 0.9 : 0.8),
            }),
          CARRIED.some((other) => other !== name && other === leg.from)
        );
        void (
          name === 'sketchbook' && (rustle.activity = coverRustle(a, b, delta))
        );
      }));
  void (
    flight &&
    (crossed(previous, time, flight.launch) === 1 &&
      play('planeLaunch', { pan, gain: flight.gain }),
    crossed(previous, time, flight.touch) === 1 &&
      play('planePat', { pan, gain: flight.gain }),
    ((fold) =>
      void (
        fold > rustle.activity && Object.assign(rustle, { activity: fold, pan })
      ))(
      clamp(
        Math.abs(flight.fold(time) - flight.fold(previous)) /
          (Math.max(0.001, delta) * 1.2)
      )
    ))
  );
  return { delta, whoosh, rustle, lamp: _lamp(theme, leg.to) };
};

export var createVideoSound = (
  theme: Theme,
  audio: Pick<typeof sound, 'active' | 'play' | 'frame'> = sound
) => {
  const state = {
    theme,
    spot: 'intro' as Spot,
    position: 0,
    leg: null as Leg | null,
    clip: null as Clip | null,
    quiet: false,
  };
  const swap = (spot: Spot, leg: Leg | null, clip: Clip | null, next: Theme) =>
    void (state.leg !== leg && (state.position = 0),
    state.theme !== next && audio.play('click', _lamp(next, spot)),
    Object.assign(state, { leg, clip, spot, theme: next, quiet: false }),
    sync());
  const idle = () =>
    void (
      !state.quiet &&
      ((state.quiet = true),
      audio.frame({
        whoosh: { ...planeVoice(0), pan: 0 },
        lamp: _lamp(state.theme, state.spot),
        delta: 0,
        rustle: { activity: 0, pan: 0 },
      }))
    );
  const sync = () =>
    void (!state.leg && audio.active && ((state.quiet = false), idle()));
  const tick = (video: HTMLVideoElement | null) => {
    const { leg, clip, position } = state;
    const time = video?.currentTime ?? position;
    const delta = time - position;
    void (leg && video && (state.position = Math.max(position, time)));
    void (!audio.active
      ? (state.quiet = false)
      : !leg ||
          !clip ||
          !video ||
          video.paused ||
          video.readyState < 3 ||
          video.seeking ||
          delta > 0.2 ||
          video.playbackRate > 1.5
        ? idle()
        : delta > 0 &&
          ((state.quiet = false),
          audio.frame(
            scoreVideo(leg, clip, state.theme, position, time, audio.play)
          )));
  };
  return { swap, tick, sync };
};
