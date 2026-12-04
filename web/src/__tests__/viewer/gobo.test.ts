import { describe, expect, test } from 'bun:test';
import {
  frameAt,
  GOBO,
  gustEnvelope,
  leavesAt,
  swayAt,
} from '#lib/components/@Viewer/Scene/gobo.ts';
import { onFrame, WINDOWS } from '#lib/components/@Viewer/Scene/layout.ts';
import {
  add,
  CARD_CENTER,
  introPose,
  lerp3,
} from '#lib/components/@Viewer/Scene/shots.ts';
import { WINDOW_HALF } from '#lib/components/@Viewer/Scene/volumetric.ts';

const _unit = (a: number[]) =>
  ((size) => a.map((value) => value / size))(Math.hypot(...a));

const _cross = (a: number[], b: number[]) => [
  a[1]! * b[2]! - a[2]! * b[1]!,
  a[2]! * b[0]! - a[0]! * b[2]!,
  a[0]! * b[1]! - a[1]! * b[0]!,
];

const _AXES = ((back) =>
  ((right) => ({ right, up: _cross(back, right) }))(
    _unit(_cross([0, 1, 0], back))
  ))(_unit(WINDOWS[0]!));

const _VIEWPORTS = [
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1080 },
];

const _dot = (a: number[], b: number[]) =>
  a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;

const _uv = (point: number[]) => [
  0.5 + _dot(point, _AXES.right) / (2 * WINDOW_HALF),
  0.5 - _dot(point, _AXES.up) / (2 * WINDOW_HALF),
];

describe('гобо', () => {
  test('переплёт гаснет к краям области теней — без резкой границы на дальнем столе', () =>
    [
      [0.001, 0.5],
      [0.999, 0.5],
      [GOBO.bars[0]!.at, 0.001],
      [0.5, GOBO.bars[1]!.at > 0.5 ? 0.999 : 0.001],
    ].forEach(
      ({ 0: u, 1: v }) => void expect(frameAt(u!, v!)).toBeGreaterThan(0.99)
    ));

  test('под импостом свет ослаблен до пропускания, между ними — полный', () => {
    expect(frameAt(GOBO.bars[0]!.at, 0.5)).toBeCloseTo(GOBO.bar, 2);
    expect(frameAt(0.5, GOBO.bars[1]!.at)).toBeCloseTo(GOBO.bar, 2);
    expect(frameAt(0.5, 0.45)).toBe(1);
  });

  test('импост резкий: полутень уже самого импоста втрое, не шире 4 см', () =>
    GOBO.bars.forEach((bar) => {
      expect(bar.soft).toBeLessThan(bar.width * 3);
      expect(bar.soft * 2 * WINDOW_HALF).toBeLessThan(4);
    }));

  test('оси окна: свет идёт вдоль третьей оси, середина стола — середина гобо', () => {
    expect(_dot(_AXES.right, WINDOWS[0]!)).toBeCloseTo(0, 9);
    expect(_dot(_AXES.up, WINDOWS[0]!)).toBeCloseTo(0, 9);
    expect(_dot(_AXES.right, _AXES.up)).toBeCloseTo(0, 9);
    expect(_uv([0, 0, 0])).toEqual([0.5, 0.5]);
  });

  test('импост не ложится на визитку — ни в подставке, ни подлетевшую к зрителю', () =>
    _VIEWPORTS
      .flatMap((viewport) =>
        [0, 0.21, 0.42].flatMap((toward) =>
          [-4.5, 0, 4.5].flatMap((right) =>
            [-2.5, 2.5].map((up) =>
              _uv(
                add(
                  lerp3(CARD_CENTER, introPose(viewport).position, toward),
                  onFrame(right, 0, up)
                )
              )
            )
          )
        )
      )
      .forEach(({ 0: u, 1: v }) => void expect(frameAt(u!, v!)).toBe(1)));

  test('листва — пятна, а не сплошная тень', () =>
    ((values) => {
      expect(Math.min(...values)).toBeLessThan(0.05);
      expect(Math.max(...values)).toBeGreaterThan(0.95);
    })(
      Array.from({ length: 400 }, (_, i) =>
        leavesAt((i % 20) / 20, Math.floor(i / 20) / 20)
      )
    ));

  test('порыв: вне его листва стоит, внутри — плавно', () => {
    expect(gustEnvelope(9.9, 10, 4)).toBe(0);
    expect(gustEnvelope(14.1, 10, 4)).toBe(0);
    expect(gustEnvelope(12, 10, 4)).toBeCloseTo(1, 9);
    expect(Math.max(...swayAt(3, 0).map(Math.abs))).toBe(0);
    expect(Math.max(...swayAt(12, 1).map(Math.abs))).toBeLessThanOrEqual(
      GOBO.gust.sway * 1.6 + 1e-12
    );
  });
});
