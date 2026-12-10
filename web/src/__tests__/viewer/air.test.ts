import { afterAll, describe, expect, test } from 'bun:test';
import { Vector3 } from 'three';
import { WINDOWS } from '#lib/components/@Viewer/Scene/layout.ts';
import {
  MOVER_NAMES,
  movers,
  resetMovers,
} from '#lib/components/@Viewer/Scene/movers.ts';
import { AXIS_LEVELS } from '#lib/components/@Viewer/Scene/Steam/axis.ts';
import {
  createSteamDrift,
  driftReach,
  driftResting,
  levelHeight,
  settleDrift,
  stepDrift,
} from '#lib/components/@Viewer/Scene/Steam/drift.ts';
import {
  CURSOR,
  createWind,
  DRAFT,
  DRAFT_DIRECTION,
  WIND,
} from '#lib/components/@Viewer/Scene/wind.ts';

type Wind = ReturnType<typeof createWind>;

var _DT = 1 / 60;
var _EYE = new Vector3(0, 22, 38);

var _still = () =>
  MOVER_NAMES.forEach(
    (name) =>
      void ((movers[name].seen = true),
      (movers[name].speed = 0),
      movers[name].velocity.set(0, 0, 0),
      movers[name].position.set(0, -100, 0))
  );

var _trail = (wind: Wind) =>
  wind.puffs.filter((puff) => puff.source === 'cursor' && puff.age < WIND.life)
    .length;

var _swipe = (wind: Wind, seconds: number, speed: number, from = 0, dt = _DT) =>
  Array.from({ length: Math.round(seconds / dt) }).forEach((_, i) => {
    wind.sweep(new Vector3(-15 + speed * i * dt, 8, 0), _EYE, (from + i) * dt);
    wind.step(dt, from + i);
  });

var _rest = (wind: Wind, seconds: number, from: number, dt = _DT) =>
  Array.from({ length: Math.round(seconds / dt) }).forEach(
    (_, i) => void wind.step(dt, from + i)
  );

var _along = (share: number) => _EYE.clone().lerp(new Vector3(0, 8, 0), share);

afterAll(resetMovers);

describe('курсор двигает воздух', () => {
  test('курсор стоит — затяжек нет и пылинки на месте', () => {
    _still();
    const wind = createWind();
    Array.from({ length: 90 }).forEach((_, i) => {
      wind.sweep(new Vector3(3, 8, 0), _EYE, i * _DT);
      wind.step(_DT, i);
    });
    expect(_trail(wind)).toBe(0);
    expect(wind.state.active).toBe(0);
    expect(wind.gustAt(new Vector3(3, 8, 0), new Vector3()).length()).toBe(0);
  });

  test('медленное движение воздух не трогает', () => {
    _still();
    const wind = createWind();
    _swipe(wind, 2, CURSOR.slow * 0.9);
    expect(_trail(wind)).toBe(0);
  });

  test('взмах толкает пылинки под курсором вдоль хода — деликатно, и они возвращаются', () => {
    _still();
    const wind = createWind();
    _swipe(wind, 0.5, 60);
    _rest(wind, 0.5, 30);
    const shift = wind.gustAt(_along(1), new Vector3());
    expect(shift.x).toBeGreaterThan(0.15);
    expect(shift.length()).toBeLessThan(1.2);
    expect(Math.abs(shift.x) / shift.length()).toBeGreaterThan(0.8);
    expect(
      wind.gustAt(new Vector3(0, 8, 25), new Vector3()).length()
    ).toBeLessThan(shift.length() * 0.05);
    _rest(wind, WIND.life + 0.1, 60);
    expect(wind.state.active).toBe(0);
    expect(wind.gustAt(_along(1), new Vector3()).length()).toBe(0);
  });

  test('под лучом взгляда отзываются пылинки на любой глубине — на экране одинаково', () => {
    _still();
    const wind = createWind();
    _swipe(wind, 0.5, 60);
    _rest(wind, 0.5, 30);
    const at = wind.gustAt(_along(1), new Vector3()).length();
    [0.5, 0.8, 1.3, 1.7].forEach(
      (share) =>
        void expect(
          wind.gustAt(_along(share), new Vector3()).length() / share
        ).toBeCloseTo(at, 5)
    );
  });

  test('пар под курсором тоже чувствует взмах', () => {
    _still();
    const wind = createWind();
    _swipe(wind, 0.5, 60);
    const air = wind.airAt(_along(1), new Vector3(), 'cup');
    expect(air.x).toBeGreaterThan(1);
    expect(air.length()).toBeLessThan(CURSOR.fast * WIND.air * CURSOR.gain);
  });

  test('скачок и пауза начинают штрих заново — без затяжек', () => {
    _still();
    const wind = createWind();
    wind.sweep(new Vector3(-10, 8, 0), _EYE, 0);
    wind.step(_DT, 0);
    wind.sweep(new Vector3(-10 + CURSOR.leap + 1, 8, 0), _EYE, _DT);
    wind.step(_DT, 1);
    expect(_trail(wind)).toBe(0);
    wind.sweep(new Vector3(0, 8, 0), _EYE, 1);
    wind.step(_DT, 2);
    wind.sweep(new Vector3(6, 8, 0), _EYE, 1 + CURSOR.pause + 0.05);
    wind.step(_DT, 3);
    expect(_trail(wind)).toBe(0);
  });

  test('при reduced motion курсор и сквозняк воздух не двигают', () => {
    _still();
    const wind = createWind();
    wind.state.motion = 0;
    _swipe(wind, 0.5, 60);
    expect(_trail(wind)).toBe(0);
    Array.from({ length: 60 }).forEach(
      (_, i) => void wind.step(_DT, 100 + i, 1)
    );
    expect(wind.state.draft).toBe(0);
    expect(wind.breeze.length()).toBe(0);
  });

  test('след курсора ограничен и не вытесняет шлейф самолётика', () => {
    const run = (swipe: boolean) => {
      _still();
      const wind = createWind();
      const plane = movers['actor-plane'];
      Array.from({ length: 150 }).forEach((_, i) => {
        plane.velocity.set(40, 0, 0);
        plane.speed = 40;
        plane.position.set(-30 + 40 * i * _DT, 10, 0);
        void (
          swipe &&
          wind.sweep(
            new Vector3(Math.sin(i * 0.05) * 18, 8, Math.cos(i * 0.05) * 6),
            _EYE,
            i * _DT
          )
        );
        wind.step(_DT, i);
      });
      return {
        cursor: _trail(wind),
        plane: wind.puffs.filter(
          (puff) => puff.source === 'actor-plane' && puff.age < WIND.life
        ).length,
      };
    };
    const alone = run(false);
    const both = run(true);
    expect(both.cursor).toBeGreaterThan(10);
    expect(both.cursor).toBeLessThanOrEqual(CURSOR.puffs);
    expect(both.plane).toBe(alone.plane);
  });

  test('пылинки под курсором движутся без рывков — и на 60, и на 30 кадрах', () => {
    const worst = (dt: number) => {
      _still();
      const wind = createWind();
      const probes = [
        new Vector3(0, 8, 0),
        new Vector3(6, 8, 3),
        new Vector3(-8, 8, -2),
        _along(1.5),
      ];
      const last = probes.map(() => new Vector3());
      const step = probes.map(() => new Vector3());
      const jerk = { max: 0 };
      Array.from({ length: Math.round(4 / dt) }).forEach((_, i) => {
        const t = i * dt;
        void (
          t < 2.4 &&
          wind.sweep(
            new Vector3(
              Math.sin(t * 2.6) * 14,
              8 + Math.sin(t * 1.9) * 2,
              Math.cos(t * 3.1) * 5
            ),
            _EYE,
            t
          )
        );
        wind.step(dt, i);
        probes.forEach(
          (probe, k) =>
            void ((shift) =>
              ((change) => (
                i > 2 &&
                  (jerk.max = Math.max(
                    jerk.max,
                    change.clone().sub(step[k]!).length() * (_DT / dt) ** 2
                  )),
                last[k]!.copy(shift),
                step[k]!.copy(change)
              ))(shift.clone().sub(last[k]!)))(
              wind.gustAt(probe, new Vector3())
            )
        );
      });
      return jerk.max;
    };
    expect(worst(1 / 60)).toBeLessThan(0.12);
    expect(worst(1 / 30)).toBeLessThan(0.12);
  });
});

describe('сквозняк', () => {
  test('дует от ключевого окна, вдоль стола', () => {
    const { 0: x, 2: z } = WINDOWS[0]!;
    expect(DRAFT_DIRECTION.y).toBe(0);
    expect(DRAFT_DIRECTION.length()).toBeCloseTo(1, 9);
    expect(DRAFT_DIRECTION.dot(new Vector3(-x, 0, -z).normalize())).toBeCloseTo(
      1,
      9
    );
  });

  test('без сквозняка сдвиг ровно нулевой', () => {
    _still();
    const wind = createWind();
    _rest(wind, 2, 0);
    expect(wind.state.draft).toBe(0);
    expect(wind.breeze.x).toBe(0);
    expect(wind.breeze.y).toBe(0);
    expect(wind.breeze.z).toBe(0);
    expect(wind.draftAt(new Vector3()).length()).toBe(0);
  });

  test('порыв сносит пылинки плавно, на несколько сантиметров, и они возвращаются ровно в ноль', () => {
    _still();
    const wind = createWind();
    const seconds = 4;
    const track = { last: 0, step: 0, jerk: 0, peak: 0 };
    Array.from({ length: Math.round(seconds / _DT) }).forEach((_, i) => {
      wind.step(_DT, i, Math.sin((Math.PI * i * _DT) / seconds) ** 2);
      const shift = wind.breeze.dot(DRAFT_DIRECTION);
      const change = shift - track.last;
      track.jerk = Math.max(track.jerk, Math.abs(change - track.step));
      track.peak = Math.max(track.peak, shift);
      track.last = shift;
      track.step = change;
    });
    expect(track.peak).toBeGreaterThan(2);
    expect(track.peak).toBeLessThan(6);
    expect(track.jerk).toBeLessThan(0.002);
    expect(wind.breeze.clone().cross(DRAFT_DIRECTION).length()).toBeLessThan(
      1e-9
    );
    _rest(wind, DRAFT.settle * 12, 1000);
    expect(wind.breeze.length()).toBe(0);
    expect(wind.state.draft).toBe(0);
  });

  test('струйку пара сносит в сторону в пределах цилиндра, потом она выпрямляется', () => {
    _still();
    const wind = createWind();
    const drift = createSteamDrift();
    const flow = new Vector3();
    const seconds = 4;
    const lean = { peak: 0 };
    Array.from({ length: Math.round(seconds / _DT) }).forEach((_, i) => {
      wind.step(_DT, i, Math.sin((Math.PI * i * _DT) / seconds) ** 2);
      wind.draftAt(flow);
      stepDrift(drift, _DT, () => [flow.x, flow.z]);
      settleDrift(drift, 1, 0);
      const top = (AXIS_LEVELS - 1) * 3;
      lean.peak = Math.max(
        lean.peak,
        drift.local[top]! * DRAFT_DIRECTION.x +
          drift.local[top + 1]! * DRAFT_DIRECTION.z
      );
      Array.from({ length: AXIS_LEVELS }, (_, level) =>
        Math.hypot(drift.local[level * 3]!, drift.local[level * 3 + 1]!)
      ).forEach(
        (offset, level) =>
          void expect(offset).toBeLessThanOrEqual(
            driftReach(levelHeight(level)) + 1e-6
          )
      );
    });
    expect(lean.peak).toBeGreaterThan(1.2);
    Array.from({ length: 60 * 8 }).forEach((_, i) => {
      wind.step(_DT, 1000 + i, 0);
      wind.draftAt(flow);
      stepDrift(drift, _DT, () => [flow.x, flow.z]);
    });
    expect(driftResting(drift)).toBe(true);
  });
});
