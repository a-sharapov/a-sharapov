import { describe, expect, test } from 'bun:test';
import { Quaternion, Vector3 } from 'three';
import { roomGap } from '#lib/components/@Viewer/Scene/carry.ts';
import { INTRO_AZIMUTH } from '#lib/components/@Viewer/Scene/layout.ts';
import {
  createInk,
  createLeafing,
  INK,
  inkIn,
  inkOut,
  LEAF,
  type Leafing,
  leafPoint,
  leafPose,
  leafSlot,
  leafTop,
  packLevel,
  stepInk,
  stepLeafing,
} from '#lib/components/@Viewer/Scene/leafing.ts';
import {
  FACES,
  TABLE_STAGE,
  TOOLS,
  type ToolJitter,
} from '#lib/components/@Viewer/Scene/staging.ts';
import type { Actor } from '#lib/components/@Viewer/Scene/state.svelte.ts';
import { toolPose } from '#lib/components/@Viewer/Scene/tools.ts';

const _STAGED: Record<Actor, number> = {
  resume: 1,
  sketchbook: 0,
  tablet: 0,
  plane: 0,
};
const _FRAME = 1 / 60;
const _PHASES = Array.from({ length: 601 }, (_, i) => i / 600);
const _ACROSS = Array.from({ length: 9 }, (_, i) => (i / 4 - 1) * LEAF.half[0]);
const _ALONG = Array.from(
  { length: 25 },
  (_, i) => (i / 12 - 1) * LEAF.half[1]
);
const _RIM = [
  ..._ALONG.flatMap((z): [number, number][] => [
    [-LEAF.half[0], z],
    [0, z],
    [LEAF.half[0], z],
  ]),
  ..._ACROSS.flatMap((x): [number, number][] => [
    [x, -LEAF.half[1]],
    [x, LEAF.half[1]],
  ]),
];
const _YAW = new Quaternion().setFromAxisAngle(
  new Vector3(0, 1, 0),
  INTRO_AZIMUTH
);

const _world = (local: [number, number, number]) =>
  new Vector3(...local).applyQuaternion(_YAW).add(new Vector3(...TABLE_STAGE));

const _local = (world: Vector3) =>
  world
    .clone()
    .sub(new Vector3(...TABLE_STAGE))
    .applyQuaternion(_YAW.clone().invert());

const _run = (state: Leafing, goal: number, limit = 600) =>
  Array.from({ length: limit }).reduce<number>(
    (frames) =>
      state.dir !== 0 || state.shown !== goal
        ? (stepLeafing(state, _FRAME, goal), frames + 1)
        : frames,
    0
  );

const _SPREAD = [
  [1, 1, 1],
  [-1, 0, -1],
  [0.35, 0, 1],
  [-0.35, 1, -1],
  [1, 0, -1],
  [-1, 1, 1],
] as const;

const _penJitter = (k: number): ToolJitter =>
  ((jitter, spread) => ({
    turn: spread[0] * jitter.turn,
    depth: jitter.depth[spread[1]],
    roll: spread[2] * jitter.roll,
  }))(TOOLS.pen.jitter, _SPREAD[k]!);

describe('перелистывание резюме', () => {
  test('в покое верхний лист лежит ровно на лице, без сдвига и наклона', () =>
    void ((pose) => {
      expect(pose.slide).toBe(0);
      expect(pose.lift).toBe(0);
      expect(pose.tilt).toBe(0);
      expect(pose.rise).toBe(0);
      expect(pose.over).toBe(true);
      expect(leafPoint(pose, 0, LEAF.thickness, 0)).toEqual([
        FACES.resume.center[0],
        FACES.resume.center[1],
        FACES.resume.center[2],
      ]);
      expect(LEAF.half).toEqual([
        FACES.resume.size![0] / 2,
        FACES.resume.size![1] / 2,
      ]);
    })(leafPose(0)));

  test('конец цикла — та же пачка: лист внизу, остальные выше на шаг', () =>
    void ((pose) => {
      expect(pose.slide).toBe(0);
      expect(pose.tilt).toBe(0);
      expect(leafPoint(pose, 0, 0, 0)[1]).toBeCloseTo(leafSlot(0), 9);
      Array.from({ length: LEAF.slots - 1 }, (_, slot) =>
        expect(packLevel(pose, slot)).toBeCloseTo(leafSlot(slot + 1), 9)
      );
    })(leafPose(1)));

  test('движение без скачков, в том числе на развороте', () =>
    _PHASES.slice(1).forEach(
      (u, i) =>
        void ((before, after) => {
          expect(Math.abs(after.slide - before.slide)).toBeLessThan(0.25);
          expect(Math.abs(after.lift - before.lift)).toBeLessThan(0.03);
          expect(Math.abs(after.tilt - before.tilt)).toBeLessThan(0.0015);
          expect(Math.abs(after.rise - before.rise)).toBeLessThan(0.05);
        })(leafPose(_PHASES[i]!), leafPose(u))
    ));

  test('лист не проходит сквозь пачку и стол', () =>
    _PHASES.forEach(
      (u) =>
        void ((pose) =>
          _ALONG.forEach(
            (z) =>
              void ((bottom, top) => {
                expect(bottom[1]).toBeGreaterThanOrEqual(-1e-9);
                void (
                  Math.abs(bottom[2]) <= LEAF.half[1] &&
                  (pose.over
                    ? expect(bottom[1]).toBeGreaterThan(
                        packLevel(pose, LEAF.slots - 2) + LEAF.thickness
                      )
                    : expect(top[1]).toBeLessThan(packLevel(pose, 0)))
                );
              })(
                leafPoint(pose, 0, 0, z),
                leafPoint(pose, 0, LEAF.thickness, z)
              )
          ))(leafPose(u))
    ));

  test('скрепка выходит из-под пачки прямо: подъём и наклон — после неё', () =>
    _PHASES.forEach(
      (u) =>
        void ((pose) =>
          void (
            pose.over &&
            pose.slide <= LEAF.clip.z[1] + LEAF.half[1] &&
            (expect(pose.lift).toBe(0),
            expect(pose.tilt).toBe(0),
            expect(pose.rise).toBe(0))
          ))(leafPose(u))
    ));

  test('скрепка на обратной стороне цикла скрыта за кадром', () =>
    _PHASES.forEach(
      (u) =>
        void ((pose) =>
          void (
            !pose.over && expect(pose.slide).toBeLessThanOrEqual(LEAF.out)
          ))(leafPose(u))
    ));

  test('лист не задевает лампу и соседей раскладки резюме', () =>
    expect(
      Math.min(
        ..._PHASES
          .filter((_, i) => i % 3 === 0)
          .flatMap((u) =>
            ((pose) =>
              _RIM.map(({ 0: x, 1: z }) =>
                ((point) =>
                  Math.min(
                    roomGap(point, 'card', _STAGED),
                    roomGap(point, 'cup', _STAGED)
                  ))(_world(leafPoint(pose, x, LEAF.thickness / 2, z)))
              ))(leafPose(u))
          )
      )
    ).toBeGreaterThan(0.3));

  test('ручка лежит в стороне от пути листа при любой укладке', () =>
    _SPREAD.forEach(
      (_, k) =>
        void ((pose) =>
          ((axis) =>
            Array.from({ length: 25 }, (_, i) =>
              _local(
                pose.position
                  .clone()
                  .addScaledVector(axis, (TOOLS.pen.length * i) / 24)
              )
            ).forEach(
              (point) =>
                void expect(Math.abs(point.x)).toBeGreaterThan(
                  LEAF.half[0] + TOOLS.pen.radius
                )
            ))(new Vector3(0, 1, 0).applyQuaternion(pose.quaternion)))(
          toolPose(
            'pen',
            _STAGED,
            { position: new Vector3(), quaternion: new Quaternion() },
            _penJitter(k)
          )
        )
    ));

  test('лист вперёд и назад — 0.45–0.6 с', () =>
    void ((state) => {
      expect(_run(state, 1) * _FRAME).toBeGreaterThanOrEqual(0.45);
      expect(state).toMatchObject({ shown: 1, u: 0, dir: 0 });
      expect(_run(state, 0) * _FRAME).toBeLessThanOrEqual(0.6 + _FRAME);
      expect(state).toMatchObject({ shown: 0, u: 0, dir: 0 });
    })(createLeafing()));

  test('вперёд сверху уезжает прежний лист, назад — приезжает новый', () =>
    void ((state) => {
      stepLeafing(state, _FRAME, 1);
      expect(leafTop(state)).toBe(0);
      expect(state.dir).toBe(1);
      _run(state, 1);
      expect(leafTop(state)).toBe(1);
      stepLeafing(state, _FRAME, 0);
      expect(state.u).toBeGreaterThan(0.9);
      expect(leafTop(state)).toBe(0);
    })(createLeafing()));

  test('разворот посреди пути возвращает лист тем же путём', () =>
    void ((state) => {
      Array.from({ length: 12 }).forEach(
        () => void stepLeafing(state, _FRAME, 1)
      );
      ((u) => {
        stepLeafing(state, _FRAME, 0);
        expect(state.dir).toBe(-1);
        expect(state.u).toBeLessThan(u);
        expect(leafTop(state)).toBe(0);
      })(state.u);
      _run(state, 0);
      expect(state).toMatchObject({ shown: 0, u: 0, dir: 0 });
    })(createLeafing()));

  test('несколько листов сразу — один цикл, уход со страницы — быстрее', () =>
    void ((state, hurried) => {
      expect(_run(state, 4) * _FRAME).toBeLessThanOrEqual(0.6 + _FRAME);
      expect(state.shown).toBe(4);
      hurried.shown = 4;
      expect(
        Array.from({ length: 600 }).reduce<number>(
          (frames) =>
            hurried.dir !== 0 || hurried.shown !== 0
              ? (stepLeafing(hurried, _FRAME, 0, false, LEAF.hurry), frames + 1)
              : frames,
          0
        ) * _FRAME
      ).toBeLessThan(0.3);
    })(createLeafing(), createLeafing()));

  test('без движения (reduced motion) лист меняется сразу', () =>
    void ((state) => {
      expect(stepLeafing(state, _FRAME, 3, true)).toBe(true);
      expect(state).toMatchObject({ shown: 3, u: 0, dir: 0 });
      expect(stepLeafing(state, _FRAME, 3, true)).toBe(false);
    })(createLeafing()));

  test('длинный кадр не проскакивает цикл', () =>
    void ((state) => {
      stepLeafing(state, 0.4, 1);
      expect(state.dir).toBe(1);
      expect(state.u).toBeLessThan(0.1);
    })(createLeafing()));
});

describe('вёрстка первого листа', () => {
  test('кривые проявления — как у текста страницы', () => {
    expect(inkIn(0)).toBe(0);
    expect(inkIn(1)).toBe(1);
    expect(inkIn(0.5)).toBeGreaterThan(0.9);
    expect(inkOut(0.5)).toBeLessThan(0.35);
    Array.from({ length: 50 }, (_, i) => i / 50).forEach((t) => {
      expect(inkIn(t + 0.02)).toBeGreaterThanOrEqual(inkIn(t));
      expect(inkOut(t + 0.02)).toBeGreaterThanOrEqual(inkOut(t));
    });
  });

  test('растворяется вместе с текстом и возвращается за время его ухода', () =>
    void ((ink) => {
      expect(stepInk(ink, 0.1, false)).toBe(0);
      Array.from({ length: Math.ceil(INK.in / _FRAME) + 1 }).forEach(
        () => void stepInk(ink, _FRAME, true)
      );
      expect(ink.value).toBe(1);
      Array.from({ length: Math.ceil(INK.out / _FRAME) + 1 }).forEach(
        () => void stepInk(ink, _FRAME, false)
      );
      expect(ink.value).toBe(0);
    })(createInk()));
});
