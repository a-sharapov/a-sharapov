import { describe, expect, test } from 'bun:test';
import { Quaternion, Vector3 } from 'three';
import { PILE_LEVELS } from '#lib/components/@Viewer/Scene/carry.ts';
import {
  DESK,
  deskPivot,
  rockPlane,
} from '#lib/components/@Viewer/Scene/desk-menu.ts';
import { GOBO, gustEnvelope } from '#lib/components/@Viewer/Scene/gobo.ts';
import {
  breathAt,
  cornerWeight,
  createDraft,
  createMoments,
  draftCorner,
  draftRock,
  MOMENTS,
  momentEnvelope,
  stepDraft,
  stepMoments,
} from '#lib/components/@Viewer/Scene/idle-moments.ts';
import {
  PAPER_PLANE,
  PEN_HOLDER,
} from '#lib/components/@Viewer/Scene/layout.ts';
import { LEAF } from '#lib/components/@Viewer/Scene/leafing.ts';
import { createPlaneFold } from '#lib/components/@Viewer/Scene/models/plane-fold.ts';
import {
  PILE_FOOTPRINTS,
  RESTS,
  yawQuaternion,
} from '#lib/components/@Viewer/Scene/staging.ts';

const STEP = 1 / 60;
const RANDOMS = [() => 0, () => 0.5, () => 0.9999, Math.random];
const RECORDING = 12.5 + 12;

const _steps = (values: number[]) =>
  values.slice(1).map((value, i) => Math.abs(value - values[i]!));

const _run = (
  random: () => number,
  seconds: number,
  allowed: (t: number) => boolean = () => true
) =>
  ((state) =>
    Array.from({ length: Math.round(seconds / STEP) }, (_, i) =>
      ((t) => ({
        t,
        level: stepMoments(state, STEP, allowed(t), random).level,
      }))((i + 1) * STEP)
    ))(createMoments(random));

const _starts = (frames: { t: number; level: number }[]) =>
  frames.filter(({ level }, i) => level > 0 && frames[i - 1]?.level === 0);

describe('эпизоды покоя: облако и дыхание лампы', () => {
  test('огибающая: ноль на краях, полка посередине, без скачков', () =>
    ((values) => (
      expect(momentEnvelope(0)).toBe(0),
      expect(momentEnvelope(1)).toBe(0),
      expect(momentEnvelope(-1)).toBe(0),
      expect(momentEnvelope(2)).toBe(0),
      expect(momentEnvelope(0.45)).toBe(1),
      expect(Math.max(...values)).toBe(1),
      expect(Math.min(...values)).toBe(0),
      expect(values[1]!).toBeLessThan(1e-3),
      expect(values.at(-2)!).toBeLessThan(1e-3),
      expect(Math.max(..._steps(values))).toBeLessThan(0.02)
    ))(Array.from({ length: 301 }, (_, i) => momentEnvelope(i / 300))));

  test('первый эпизод — не раньше 50 с при любом random, запись клипов его не видит', () =>
    RANDOMS.forEach(
      (random) =>
        void ((frames) => (
          expect(createMoments(random).at).toBeGreaterThanOrEqual(
            MOMENTS.first[0]
          ),
          expect(MOMENTS.first[0]).toBeGreaterThanOrEqual(50),
          expect(
            frames
              .filter(({ t }) => t < MOMENTS.first[0])
              .every(({ level }) => level === 0)
          ).toBe(true),
          expect(MOMENTS.first[0]).toBeGreaterThan(RECORDING * 2),
          expect(_starts(frames)[0]!.t).toBeGreaterThanOrEqual(MOMENTS.first[0])
        ))(_run(random, 120))
    ));

  test('эпизоды редкие: между ними не меньше минуты, длятся 4–5 с', () =>
    RANDOMS.forEach(
      (random) =>
        void ((frames) =>
          ((starts) => (
            expect(starts.length).toBeGreaterThanOrEqual(6),
            expect(
              Math.min(..._steps(starts.map(({ t }) => t)))
            ).toBeGreaterThanOrEqual(MOMENTS.every[0]),
            expect(
              frames.filter(({ level }) => level > 0).length * STEP
            ).toBeLessThan(starts.length * MOMENTS.seconds[1] + 1),
            expect(Math.max(...frames.map(({ level }) => level))).toBe(1),
            expect(
              Math.max(..._steps(frames.map(({ level }) => level)))
            ).toBeLessThan(0.03)
          ))(_starts(frames)))(_run(random, 900))
    ));

  test('пока нельзя — уровня нет, после запрета эпизод не раньше паузы', () =>
    RANDOMS.forEach(
      (random) =>
        void (expect(
          _run(random, 400, () => false).every(({ level }) => level === 0)
        ).toBe(true),
        ((frames) =>
          ((first) => (
            expect(
              frames
                .filter(({ t }) => t < 200)
                .every(({ level }) => level === 0)
            ).toBe(true),
            expect(first.t).toBeGreaterThanOrEqual(200 + MOMENTS.hold - STEP),
            expect(first.t).toBeLessThan(200 + MOMENTS.after[1] + 1)
          ))(_starts(frames)[0]!))(_run(random, 300, (t) => t >= 200)))
    ));

  test('запрет посреди эпизода гасит его плавно и быстро', () =>
    ((state) =>
      ((levels) => (
        expect(levels[0]!).toBe(1),
        expect(levels.at(-1)).toBe(0),
        expect(Math.max(..._steps(levels))).toBeLessThan(0.12),
        expect(
          levels.findIndex((level) => level === 0) * STEP
        ).toBeLessThanOrEqual(MOMENTS.ease + STEP),
        expect(state.at - state.clock).toBeGreaterThanOrEqual(
          MOMENTS.after[0] - 1
        )
      ))([
        ...Array.from(
          { length: Math.round((state.at + state.seconds * 0.45) / STEP) },
          () => stepMoments(state, STEP, true, () => 0.5).level
        ).slice(-1),
        ...Array.from(
          { length: 60 },
          () => stepMoments(state, STEP, false, () => 0.5).level
        ),
      ]))(createMoments(() => 0.5)));

  test('дыхание лампы — несколько процентов, ровно ноль вне эпизода', () =>
    ((values) => (
      expect(breathAt(0, 12.3)).toBe(0),
      expect(Math.max(...values)).toBeLessThanOrEqual(1),
      expect(Math.min(...values)).toBeGreaterThanOrEqual(
        1 - MOMENTS.breath.ripple - 1e-9
      ),
      expect(MOMENTS.breath.light).toBeLessThanOrEqual(0.1),
      expect(MOMENTS.breath.glow).toBeLessThanOrEqual(0.2),
      expect(MOMENTS.cloud).toBeGreaterThanOrEqual(0.2),
      expect(MOMENTS.cloud).toBeLessThanOrEqual(0.3)
    ))(Array.from({ length: 600 }, (_, i) => breathAt(1, i * STEP))));
});

describe('сквозняк: самолётик и угол резюме', () => {
  const _gust = (seconds: number, calm: (t: number) => boolean = () => true) =>
    ((state) =>
      Array.from({ length: Math.round((seconds + 2) / STEP) }, (_, i) =>
        ((t) =>
          (({ rock, corner }) => ({ t, rock, corner }))(
            stepDraft(state, STEP, gustEnvelope(t, 1, seconds), calm(t))
          ))(i * STEP)
      ))(Object.assign(createDraft(), { gain: 1 }));

  test('вне порыва и без покоя — ровно ноль', () => (
    expect(draftRock(0, 3)).toBe(0),
    expect(draftCorner(0, 3)).toBe(0),
    GOBO.gust.seconds.forEach(
      (seconds) =>
        void ((frames) => (
          expect(
            frames
              .filter(({ t }) => t <= 1 || t >= 1 + seconds)
              .every(({ rock, corner }) => rock === 0 && corner === 0)
          ).toBe(true),
          expect(
            _gust(seconds, () => false)
              .slice(20)
              .every(({ rock, corner }) => rock === 0 && corner === 0)
          ).toBe(true)
        ))(_gust(seconds))
    )
  ));

  test('самолётик качается 2–5 раз, слабее наведения, без скачков', () =>
    GOBO.gust.seconds.forEach(
      (seconds) =>
        void ((rocks) => (
          expect(Math.max(...rocks)).toBeGreaterThan(MOMENTS.rock.angle * 0.6),
          expect(Math.max(...rocks)).toBeLessThanOrEqual(MOMENTS.rock.angle),
          expect(Math.min(...rocks)).toBe(0),
          expect(MOMENTS.rock.angle).toBeLessThanOrEqual(DESK.rock / 2),
          expect(Math.max(..._steps(rocks))).toBeLessThan(0.006),
          ((peaks) => (
            expect(peaks).toBeGreaterThanOrEqual(2),
            expect(peaks).toBeLessThanOrEqual(5)
          ))(
            rocks.filter(
              (rock, i) =>
                rock > MOMENTS.rock.angle * 0.1 &&
                rock > (rocks[i - 1] ?? 0) &&
                rock >= (rocks[i + 1] ?? 0)
            ).length
          )
        ))(_gust(seconds).map(({ rock }) => rock))
    ));

  test('качаясь от сквозняка, самолётик не уходит под стол и к стакану', async () =>
    ((dart) =>
      ((pivot, position, quaternion) => (
        rockPlane(pivot, MOMENTS.rock.angle, position, quaternion),
        ((rocked) => (
          expect(Math.min(...rocked.map(({ y }) => y))).toBeGreaterThan(-1e-6),
          expect(Math.max(...rocked.map(({ y }) => y))).toBeGreaterThan(0.15),
          expect(
            Math.min(
              ...rocked.map(
                ({ x, z }) =>
                  Math.hypot(
                    x - PEN_HOLDER.position[0],
                    z - PEN_HOLDER.position[2]
                  ) - 3.7
              )
            )
          ).toBeGreaterThan(1.18)
        ))(
          dart.map((vertex) =>
            new Vector3(...vertex).applyQuaternion(quaternion).add(position)
          )
        )
      ))(
        deskPivot(dart),
        new Vector3(...PAPER_PLANE.position),
        new Quaternion(...yawQuaternion(PAPER_PLANE.yaw))
      ))(
      createPlaneFold(
        await Bun.file(
          new URL(
            '../../lib/components/@Viewer/Scene/models/svg/paper-plane.svg',
            import.meta.url
          )
        ).text()
      ).pose(0, [29.7, 21])
    ));

  test('угол листа поднимается на миллиметры и ложится без скачков', () =>
    GOBO.gust.seconds.forEach(
      (seconds) =>
        void ((corners) => (
          expect(Math.max(...corners)).toBeGreaterThan(0.2),
          expect(Math.max(...corners)).toBeLessThanOrEqual(MOMENTS.corner.lift),
          expect(Math.min(...corners)).toBe(0),
          expect(Math.max(..._steps(corners))).toBeLessThan(0.03)
        ))(_gust(seconds).map(({ corner }) => corner))
    ));

  test('потеря покоя посреди порыва гасит движение за четверть секунды', () =>
    ((frames) =>
      ((after) => (
        expect(Math.max(...frames.map(({ rock }) => rock))).toBeGreaterThan(0),
        expect(
          after
            .slice(Math.round(MOMENTS.ease / STEP) + 1)
            .every(({ rock, corner }) => rock === 0 && corner === 0)
        ).toBe(true),
        expect(
          Math.max(..._steps(frames.map(({ corner }) => corner)))
        ).toBeLessThan(0.06)
      ))(frames.filter(({ t }) => t >= 3)))(_gust(4, (t) => t < 3)));

  test('лист поднимается только там, где на нём ничего не лежит', () =>
    ((inverse, origin, book) => (
      expect(
        cornerWeight(
          LEAF.half[0] * MOMENTS.corner.side[0],
          LEAF.half[1] * MOMENTS.corner.side[1],
          LEAF.half
        )
      ).toBeCloseTo(1, 9),
      expect(cornerWeight(0, 0, LEAF.half)).toBe(0),
      expect(cornerWeight(LEAF.clip.x[0], LEAF.clip.z[0], LEAF.half)).toBe(0),
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].forEach(
        ({ 0: a, 1: b }) =>
          void ((local) =>
            expect(cornerWeight(local.x, local.z, LEAF.half)).toBe(0))(
            new Vector3(a! * (book.half[0] + 0.5), 0, b! * (book.half[1] + 0.5))
              .applyQuaternion(new Quaternion(...yawQuaternion(book.yaw)))
              .add(new Vector3(book.center[0], 0, book.center[1]))
              .sub(origin)
              .applyQuaternion(inverse)
          )
      ),
      expect(PILE_LEVELS.resume![1] + MOMENTS.corner.lift).toBeLessThan(
        PILE_LEVELS.tablet![0]
      )
    ))(
      new Quaternion(...yawQuaternion(RESTS.resume.yaw)).invert(),
      new Vector3(...RESTS.resume.position),
      PILE_FOOTPRINTS.sketchbook!
    ));
});
