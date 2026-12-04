import { describe, expect, test } from 'bun:test';
import {
  CHROME_FLIP,
  type ChromePart,
  flipAt,
} from '#lib/components/@UX/ThemeSwitcher/chrome-tint.ts';
import {
  THEME_CUE,
  themeCue,
} from '#lib/components/@Viewer/Scene/theme-cue.ts';

const DAY = { ambient: 0, power: 0 };
const NIGHT = { ambient: 1, power: 1 };
const PARTS: ChromePart[] = ['header', 'footer'];
const SHOTS = ['intro', 'resume', 'sketchbook', 'portrait', 'tablet'];

const _pairs = SHOTS.flatMap((shot) => PARTS.map((part) => ({ shot, part })));

const _midway = (ambient: number): void =>
  void (expect(ambient).toBeGreaterThan(0.15),
  expect(ambient).toBeLessThan(0.85));

describe('цвет шапки и подвала при смене темы', () => {
  test('в 3D меняется, пока окна гаснут или разгораются', () =>
    _pairs.forEach(
      ({ shot, part }) =>
        void (_midway(
          themeCue(DAY, true, flipAt('3d', 'dark', shot, part) / 1000).ambient
        ),
        _midway(
          themeCue(NIGHT, false, flipAt('3d', 'light', shot, part) / 1000)
            .ambient
        ))
    ));

  test('к ночи раньше, чем к дню: утром свет окон приходит с задержкой', () =>
    SHOTS.forEach(
      (shot) =>
        void expect(flipAt('3d', 'dark', shot, 'header')).toBeLessThan(
          flipAt('3d', 'light', shot, 'header')
        )
    ));

  test('страницы без своего замера идут по общему расписанию', () =>
    ['resume', 'sketchbook', 'portrait', ''].forEach(
      (shot) =>
        void PARTS.forEach(
          (part) =>
            void expect(flipAt('3d', 'dark', shot, part)).toBe(
              CHROME_FLIP['3d'].dark.page[part]
            )
        )
    ));

  test('в видео — внутри растворения клипа другой темы (500 мс)', () =>
    (['dark', 'light'] as const).forEach(
      (theme) =>
        void PARTS.forEach(
          (part) =>
            void (expect(flipAt('video', theme, 'intro', part)).toBeGreaterThan(
              100
            ),
            expect(flipAt('video', theme, 'intro', part)).toBeLessThan(400))
        )
    ));

  test('ожидание растворения ограничено и длиннее постановки', () =>
    expect(CHROME_FLIP.wait).toBeGreaterThan(
      (THEME_CUE.dawnDelay + THEME_CUE.dawn) * 1000
    ));
});
