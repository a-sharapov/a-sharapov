import { describe, expect, test } from 'bun:test';
import { paperBeats } from '#lib/components/@UX/Sound/mixer.ts';
import type { Cue } from '#lib/components/@UX/Sound/voices.ts';
import {
  carriedCues,
  coverRustle,
} from '#lib/components/@Viewer/Sound/choreography.ts';
import {
  createVideoSound,
  scoreVideo,
} from '#lib/components/@Viewer/Sound/video-sound.ts';
import { legOf, VIDEO } from '#lib/components/@Viewer/Video/video.ts';

var _score = (key: string, fps: number) => {
  const leg = legOf(key);
  const clip = VIDEO.clips.light[key]!;
  const hits: Cue[] = [];
  const samples = Array.from(
    { length: Math.ceil(clip.seconds * fps) },
    (_, i) =>
      scoreVideo(
        leg,
        clip,
        'dark',
        i / fps,
        (i + 1) / fps,
        (cue, placement) => {
          expect(Math.abs(placement.pan)).toBeLessThanOrEqual(1);
          expect(placement.gain).toBeGreaterThan(0);
          hits.push(cue);
        }
      )
  );
  const air = Math.max(...samples.map((s) => s.whoosh.gain));
  const paper = Math.max(...samples.map((s) => s.rustle.activity));
  return { hits, air, paper };
};

describe('бумажные жесты', () => {
  test('перелистывание уходит в противоположный край', () => {
    const next = paperBeats('next', false, 0);
    const prev = paperBeats('prev', false, 0);
    expect(next[0]!.pan).toBeGreaterThan(0);
    expect(next.at(-1)!.pan).toBeLessThan(0);
    expect(prev[0]!.pan).toBeLessThan(0);
    expect(prev.at(-1)!.pan).toBeGreaterThan(0);
  });

  test('при уменьшении движения остаётся одно касание', () => {
    expect(paperBeats('assemble', true, 0).map((b) => b.cue)).toEqual(['tap']);
    expect(paperBeats('separate', true, 0.1)).toHaveLength(0);
  });

  test('после загрузки остаются только актуальные звуки с паузами между ними', () => {
    expect(paperBeats('assemble', false, 0.19)[0]!.at).toBeCloseTo(0.015, 4);
    for (const gesture of ['assemble', 'separate', 'next', 'prev'] as const) {
      expect(paperBeats(gesture, false, 0.6)).toHaveLength(0);
      for (let i = 0; i < 50; i++) {
        const steps = paperBeats(gesture, false, i / 100);
        expect(
          steps.every(
            (s, k) => s.at >= 0 && (!k || s.at - steps[k - 1]!.at > 0.029)
          )
        ).toBe(true);
      }
    }
  });
});

describe('звуки предметов', () => {
  test('сначала скетчбук ложится, затем резинка соскальзывает и раскрывается обложка', () => {
    const result = _score('intro-sketchbook', 60);
    expect(result.hits).toEqual([
      'bookLift',
      'clink',
      'bookPat',
      'strap',
      'coverOpen',
      'pencilTock',
    ]);
    expect(result.paper).toBeGreaterThan(0);
    expect(result.air).toBe(0);
    expect(_score('sketchbook-intro', 60).hits).toEqual([
      'coverClose',
      'strap',
      'bookLift',
      'clink',
      'bookPat',
    ]);
  });
  test('при смене инструментов один звон стакана', () => {
    for (const key of [
      'resume-sketchbook',
      'sketchbook-resume',
      'tablet-sketchbook',
      'tablet-resume',
    ]) {
      expect(_score(key, 60).hits.filter((c) => c === 'clink')).toHaveLength(1);
    }
  });
  test('мгновенная смена даёт одно тихое касание без шума движения', () => {
    const hits: Cue[] = [];
    carriedCues('sketchbook', 0, 1, (cue) => void hits.push(cue));
    carriedCues('sketchbook', 1, 0, (cue) => void hits.push(cue));
    expect(hits).toEqual(['bookPat']);
    expect(coverRustle(1, 0, 1 / 60)).toBe(0);
    expect(coverRustle(0.65, 0.82, 0)).toBe(0);
  });
  test('визитка вынимается и возвращается в подставку', () => {
    expect(_score('card-out', 30).hits).toEqual(['slide', 'flick']);
    expect(_score('card-in', 30).hits).toEqual(['flick', 'tap']);
  });
  test('только один запуск и одна посадка, в том числе после отправки формы', () => {
    for (const key of [
      'intro-portrait',
      'portrait-intro',
      'portrait-sketchbook',
      'toss',
    ]) {
      const { hits, air, paper } = _score(key, 60);
      expect(hits.filter((c) => c.startsWith('plane'))).toEqual([
        'planeLaunch',
        'planePat',
      ]);
      expect(air).toBeGreaterThan(0);
      expect(paper).toBeGreaterThan(0);
    }
  });
  test('в броске самолётик появляется справа, пересекает стол и стихает слева', () => {
    const clip = VIDEO.clips.light.toss!;
    const air = (time: number) =>
      scoreVideo(
        legOf('toss'),
        clip,
        'light',
        time - 0.02,
        time,
        () => undefined
      ).whoosh;
    expect(air(4).gain).toBe(0);
    expect(air(6).pan).toBeGreaterThan(0.7);
    expect(air(7).pan).toBeCloseTo(0, 0);
    expect(air(8.5).pan).toBeLessThan(-0.7);
    expect(air(8.5).gain).toBeLessThan(air(4.5).gain);
    expect(air(9.55).gain).toBe(0);
  });

  test('на всех клипах состав событий сохраняется от 15 до 120 кадров/с', () => {
    for (const key of Object.keys(VIDEO.clips.light)) {
      const low = _score(key, 15);
      expect(low.hits.length).toBeGreaterThan(0);
      expect(low.hits.sort()).toEqual(_score(key, 120).hits.sort());
      expect(low.paper).toBeLessThanOrEqual(1);
      expect(low.air).toBeLessThan(0.1);
    }
  });
});

describe('синхронизация видео', () => {
  test('светильник получает положение без непрерывного опроса видео', () => {
    const power: number[] = [];
    const gain: number[] = [];
    const audio = {
      active: false,
      play: () => undefined,
      frame: ({ lamp }: { lamp: { power: number; gain: number } }) =>
        void (power.push(lamp.power), gain.push(lamp.gain)),
    };
    const track = createVideoSound('light', audio);
    track.swap('intro', null, null, 'dark');
    expect(power).toEqual([]);
    audio.active = true;
    track.sync();
    track.tick(null);
    track.swap('sketchbook', null, null, 'light');
    track.tick(null);
    track.swap('intro', legOf('sketchbook-intro'), null, 'light');
    track.sync();
    expect(power).toEqual([1, 0]);
    expect(gain).toEqual([1, 0.65]);
  });

  const rig = () => {
    const cues: Cue[] = [];
    const audio = {
      active: true,
      play: (cue: Cue) => void cues.push(cue),
      frame: () => undefined,
    };
    const track = createVideoSound('light', audio);
    const leg = legOf('intro-sketchbook');
    const clip = VIDEO.clips.light[leg.name]!;
    track.swap(leg.to, leg, clip, 'light');
    const tick = (currentTime: number, playbackRate = 1) =>
      track.tick({
        currentTime,
        playbackRate,
        readyState: 4,
        paused: false,
      } as HTMLVideoElement);
    return { cues, audio, track, leg, clip, tick };
  };
  test('смена темы посреди перехода не повторяет подъём и не запускает движение с начала', () => {
    const { cues, track, leg, clip, tick } = rig();
    for (let i = 0; i < 15; i++) tick(i / 30);
    track.swap(leg.to, leg, clip, 'dark');
    for (let i = 10; i < 24; i++) tick(i / 30);
    expect(cues).toEqual(['bookLift', 'click']);
  });
  test('перемотка, ускорение и пауза звука не оставляют очередь ударов', () => {
    const { cues, tick, audio } = rig();
    tick(0.6);
    for (let i = 19; i < 45; i++) tick(i / 30, 4);
    audio.active = false;
    for (let i = 45; i < 75; i++) tick(i / 30);
    audio.active = true;
    tick(2.5);
    expect(cues).toHaveLength(0);
  });
});
