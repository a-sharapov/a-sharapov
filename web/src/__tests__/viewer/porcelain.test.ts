import { describe, expect, test } from 'bun:test';
import { WINDOWS } from '#lib/components/@Viewer/Scene/layout.ts';
import {
  GLAZE,
  GLAZE_LEVEL,
  glazeLevel,
  PORCELAIN_ZONES,
  type PorcelainZones,
  STUDIO,
} from '#lib/components/@Viewer/Scene/models/porcelain.ts';

var _step = (from: number, to: number, x: number) =>
  ((t) => t * t * (3 - 2 * t))(
    Math.min(1, Math.max(0, (x - from) / (to - from)))
  );

var _zones = (
  { foot, rim, thin, weights, base }: PorcelainZones,
  height: number,
  radius: number
) => ({
  foot:
    (1 - _step(foot.x, foot.y, height)) *
    _step(foot.z, foot.w, radius) *
    (1 - _step(rim.x, rim.y, radius)),
  thin:
    _step(thin.x, thin.y, height * weights.x + radius * weights.y) * weights.z +
    _step(thin.z, thin.w, height) * weights.w +
    base,
});

var _PARTS = {
  cup: (height: number) => ({
    foot: 1 - _step(0.34, 0.42, height),
    thin: _step(0.9, 2.4, height) * 0.55 + _step(5.3, 6.3, height) * 0.45,
  }),
  saucer: (height: number, radius: number) => ({
    foot:
      (1 - _step(0.02, 0.08, height)) *
      _step(2.4, 2.7, radius) *
      (1 - _step(3.0, 3.2, radius)),
    thin: _step(4.3, 5.4, radius) * 0.8 + 0.15,
  }),
  handle: () => ({ foot: 0, thin: 0.7 }),
};

describe('фарфор', () => {
  test('у чашки, блюдца и ручки один материал: зоны из настроек детали совпадают с прежними формулами', () =>
    (Object.keys(_PARTS) as (keyof typeof _PARTS)[]).forEach(
      (part) =>
        void Array.from({ length: 41 }, (_, i) => i * 0.2).forEach(
          (height) =>
            void Array.from({ length: 31 }, (_, j) => j * 0.2).forEach(
              (radius) =>
                void expect(
                  _zones(PORCELAIN_ZONES[part], height, radius)
                ).toEqual(_PARTS[part](height, radius))
            )
        )
    ));

  test('у студии окно на каждый источник дневного света', () =>
    void expect(STUDIO.day.windows.length).toBe(WINDOWS.length));

  test('студия целиком внутри съёмки PMREM (дальняя плоскость 100)', () =>
    void expect(
      Math.max(STUDIO.room * (Math.sqrt(3) / 2), STUDIO.distance)
    ).toBeLessThan(100));

  test('отражатели освещают глазурь ниже горизонта и не уходят под пол студии', () =>
    STUDIO.reflectors.forEach(({ at, height }) => {
      const center = (STUDIO.distance * at[1]) / Math.hypot(...at);
      expect(center).toBeLessThan(0);
      expect(center - height / 2).toBeGreaterThan(-STUDIO.distance);
    }));

  test('глазурь смешивается от дня к ночи без скачка', () => {
    expect(glazeLevel(0)).toBe(GLAZE_LEVEL.day);
    expect(glazeLevel(1)).toBe(GLAZE_LEVEL.night);
    expect(glazeLevel(0.5)).toBeCloseTo(
      (GLAZE_LEVEL.day + GLAZE_LEVEL.night) / 2,
      9
    );
  });

  test('глазурь — диэлектрик: F0 соответствует ior', () =>
    void expect(GLAZE.f0).toBeCloseTo(
      ((GLAZE.ior - 1) / (GLAZE.ior + 1)) ** 2,
      3
    ));
});
