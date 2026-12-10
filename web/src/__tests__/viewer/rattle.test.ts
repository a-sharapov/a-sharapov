import { describe, expect, test } from 'bun:test';
import { Quaternion, Vector3 } from 'three';
import { TOOLS, type Tool } from '#lib/components/@Viewer/Scene/staging.ts';
import {
  RATTLE,
  rattleAt,
  rattlePose,
  toolPose,
} from '#lib/components/@Viewer/Scene/tools.ts';

const _TOOLS = Object.keys(TOOLS) as Tool[];
const _HOME = { resume: 0, sketchbook: 0, tablet: 0, plane: 0 };
const _STEP = 1 / 240;
const _AGES = Array.from(
  { length: Math.ceil(RATTLE.seconds / _STEP) + 1 },
  (_, i) => i * _STEP
);

const _segment = (tool: Tool, age: number) =>
  ((pose) =>
    ((axis) =>
      Array.from({ length: 33 }, (_, i) =>
        pose.position
          .clone()
          .addScaledVector(axis, (TOOLS[tool].length * i) / 32)
      ))(new Vector3(0, 1, 0).applyQuaternion(pose.quaternion)))(
    rattlePose(
      tool,
      age,
      toolPose(tool, _HOME, {
        position: new Vector3(),
        quaternion: new Quaternion(),
      })
    )
  );

const _gap = (a: Vector3[], b: Vector3[]) =>
  Math.min(...a.flatMap((p) => b.map((q) => p.distanceTo(q))));

describe('звяканье инструментов в стакане', () => {
  test('в покое и после срока — ровно ноль', () =>
    _TOOLS.forEach(
      (tool) =>
        void [-1, 0, RATTLE.seconds, RATTLE.seconds + 1].forEach(
          (age) =>
            void expect(rattleAt(tool, age)).toEqual({ swing: 0, hop: 0 })
        )
    ));

  test('наклон только внутрь стакана и в пределах размаха, без скачков', () =>
    _TOOLS.forEach(
      (tool) =>
        void ((frames) => {
          frames.forEach(({ swing, hop }) => {
            expect(swing).toBeGreaterThanOrEqual(0);
            expect(swing).toBeLessThanOrEqual(RATTLE.swing);
            expect(hop).toBeGreaterThanOrEqual(0);
            expect(hop).toBeLessThanOrEqual(RATTLE.hop);
          });
          frames
            .slice(1)
            .forEach(
              (frame, i) =>
                void expect(
                  Math.abs(frame.swing - frames[i]!.swing)
                ).toBeLessThan(0.012)
            );
          expect(Math.max(...frames.map(({ swing }) => swing))).toBeGreaterThan(
            RATTLE.swing * 0.5
          );
        })(_AGES.map((age) => rattleAt(tool, age)))
    ));

  test('инструменты не задевают друг друга', () =>
    _AGES.forEach(
      (age) =>
        void _TOOLS.forEach(
          (tool, i) =>
            void _TOOLS
              .slice(i + 1)
              .forEach(
                (other) =>
                  void expect(
                    _gap(_segment(tool, age), _segment(other, age))
                  ).toBeGreaterThan(TOOLS[tool].radius + TOOLS[other].radius)
              )
        )
    ));
});
