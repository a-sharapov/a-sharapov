import { describe, expect, test } from 'bun:test';
import {
  READING,
  readingActor,
  readingCone,
  readingOnset,
  readingPower,
  readingShare,
} from '#lib/components/@Viewer/Scene/reading-light.ts';
import {
  FACES,
  SKETCH_TIMELINE,
} from '#lib/components/@Viewer/Scene/staging.ts';

const NONE = { resume: 0, sketchbook: 0, tablet: 0, plane: 0 };
const HEIGHTS = [36, 61, 85];

describe('свет для чтения', () => {
  test('освещённость листа не зависит от высоты камеры', () =>
    HEIGHTS.forEach(
      (height) =>
        void expect(readingPower(height, 1) / height ** 2).toBeCloseTo(
          READING.level,
          9
        )
    ));

  test('конус шире лица: угол листа с полем и спадом внутри конуса', () =>
    (['resume', 'sketchbook'] as const)
      .flatMap((actor) =>
        HEIGHTS.map((height) => ({ size: FACES[actor].size!, height }))
      )
      .forEach(
        ({ size, height }) =>
          void expect(readingCone(size, height)).toBeGreaterThan(
            Math.atan(
              (Math.hypot(size[0] / 2, size[1] / 2) +
                READING.margin +
                READING.soft) /
                height
            )
          )
      ));

  test('светит поданному предмету, экрану планшета — нет', () => {
    expect(readingActor({ ...NONE, sketchbook: 0.4, resume: 0.7 })).toBe(
      'resume'
    );
    expect(readingShare({ ...NONE, tablet: 1 })).toBe(0);
    expect(readingShare(NONE)).toBe(0);
    expect(readingShare({ ...NONE, plane: 1 })).toBe(READING.shares.plane);
  });

  test('свет приходит, когда предмет лёг: закрытая обложка скетчбука не бликует', () => {
    expect(readingOnset(SKETCH_TIMELINE.open[0])).toBe(0);
    expect(readingShare({ ...NONE, sketchbook: SKETCH_TIMELINE.open[0] })).toBe(
      0
    );
    expect(readingOnset(0.8)).toBeCloseTo(0.5, 9);
    expect(readingOnset(1)).toBe(1);
    [0.6, 0.7, 0.8, 0.9].forEach(
      (at) =>
        void expect(readingOnset(at + 0.1)).toBeGreaterThan(readingOnset(at))
    );
  });

  test('доли листов подгоняют один тон, а не меняют свет в разы', () =>
    (['resume', 'sketchbook', 'plane'] as const).forEach((actor) => {
      expect(READING.shares[actor]).toBeGreaterThan(0.7);
      expect(READING.shares[actor]).toBeLessThanOrEqual(1);
    }));

  test('поправка на расстояние ограничена, виньетка листа ослаблена, но не снята', () => {
    expect(READING.reach).toBeGreaterThan(1.15);
    expect(READING.reach).toBeLessThan(1.5);
    expect(READING.vignette).toBeGreaterThan(0);
    expect(READING.vignette).toBeLessThan(1);
  });
});
