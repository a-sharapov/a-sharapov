import type { XYZ } from '#lib/common/types.ts';
import { CARD } from './layout';
import { introPose, type Pose, type Size } from './shots';

export var CARD_SIZE: [width: number, height: number] = [9, 5];
export var CARD_DEPTH = 0.6;
export var CARD_LEAN = -Math.atan(0.392);
export var CARD_SLOT: XYZ = [0, 0.11, 0.7275];

var _MM = 0.1;

export type Point = [x: number, y: number];
export type Quad = [Point, Point, Point, Point];
export type Box = [left: number, top: number, width: number, height: number];

var _lean = ({ 0: x, 1: y, 2: z }: XYZ, angle: number): XYZ => [
  x,
  y * Math.cos(angle) - z * Math.sin(angle),
  y * Math.sin(angle) + z * Math.cos(angle),
];

var _yaw = ({ 0: x, 1: y, 2: z }: XYZ, angle: number): XYZ => [
  x * Math.cos(angle) + z * Math.sin(angle),
  y,
  -x * Math.sin(angle) + z * Math.cos(angle),
];

var _add = (a: XYZ, b: XYZ): XYZ => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
var _sub = (a: XYZ, b: XYZ): XYZ => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
var _dot = (a: XYZ, b: XYZ) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var _cross = (a: XYZ, b: XYZ): XYZ => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
var _unit = (a: XYZ): XYZ =>
  ((length) => [a[0] / length, a[1] / length, a[2] / length])(
    Math.hypot(a[0], a[1], a[2])
  );

export var cardFacePoint = (u: number, v: number): XYZ =>
  _add(
    _add(CARD.position, _yaw(CARD_SLOT, CARD.yaw)),
    _yaw(
      _lean(
        [
          (u - 0.5) * CARD_SIZE[0],
          (1 - v) * CARD_SIZE[1],
          (CARD_DEPTH * _MM) / 2,
        ],
        CARD_LEAN
      ),
      CARD.yaw
    )
  );

export var projectPoint = (pose: Pose, viewport: Size, point: XYZ): Point =>
  ((forward) =>
    ((right) =>
      ((up, offset, half) =>
        ((depth) => [
          (viewport.width / 2) *
            (1 +
              _dot(offset, right) /
                (depth * half * (viewport.width / viewport.height))),
          (viewport.height / 2) * (1 - _dot(offset, up) / (depth * half)),
        ])(_dot(offset, forward)))(
        _cross(right, forward),
        _sub(point, pose.position),
        Math.tan((pose.fov * Math.PI) / 360)
      ))(_unit(_cross(forward, pose.up))))(
    _unit(_sub(pose.target, pose.position))
  );

export var cardFaceQuad = (
  viewport: Size,
  { 0: left, 1: top, 2: width, 3: height }: Box,
  pose: Pose = introPose(viewport)
): Quad =>
  (
    [
      [left, top],
      [left + width, top],
      [left + width, top + height],
      [left, top + height],
    ] as Quad
  ).map(({ 0: u, 1: v }) =>
    projectPoint(pose, viewport, cardFacePoint(u, v))
  ) as Quad;

var _solve = (rows: number[][]): number[] =>
  rows
    .reduce<number[][]>(
      (matrix, _, column) =>
        ((pivot) =>
          ((swapped) =>
            swapped.map((row, i) =>
              i === column
                ? row.map((value) => value / swapped[column]![column]!)
                : row.map(
                    (value, k) =>
                      value -
                      (swapped[column]![k]! * row[column]!) /
                        swapped[column]![column]!
                  )
            ))(
            matrix.map((row, i) =>
              i === column
                ? matrix[pivot]!
                : i === pivot
                  ? matrix[column]!
                  : row
            )
          ))(
          matrix.reduce(
            (best, row, i) =>
              i >= column &&
              Math.abs(row[column]!) > Math.abs(matrix[best]![column]!)
                ? i
                : best,
            column
          )
        ),
      rows
    )
    .map((row) => row.at(-1)!);

export type Homography = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export var homography = (from: Quad, to: Quad): Homography =>
  [
    ..._solve(
      from.flatMap(({ 0: x, 1: y }, i) =>
        (({ 0: u, 1: v }) => [
          [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
          [0, 0, 0, x, y, 1, -v * x, -v * y, v],
        ])(to[i]!)
      )
    ),
    1,
  ] as Homography;

export var applyHomography = (
  { 0: a, 1: b, 2: c, 3: d, 4: e, 5: f, 6: g, 7: h, 8: i }: Homography,
  { 0: x, 1: y }: Point
): Point =>
  ((w) => [(a * x + b * y + c) / w, (d * x + e * y + f) / w])(
    g * x + h * y + i
  );

export var homographyAt = (
  { 0: a, 1: b, 2: c, 3: d, 4: e, 5: f, 6: g, 7: h, 8: i }: Homography,
  { 0: x, 1: y }: Point
): Homography =>
  ((w) => [
    (a - x * g) / w,
    (b - x * h) / w,
    (a * x + b * y + c) / w - x,
    (d - y * g) / w,
    (e - y * h) / w,
    (d * x + e * y + f) / w - y,
    g / w,
    h / w,
    1,
  ])(g * x + h * y + i);

export var cssMatrix = ({
  0: a,
  1: b,
  2: c,
  3: d,
  4: e,
  5: f,
  6: g,
  7: h,
  8: i,
}: Homography): string =>
  `matrix3d(${[a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, i].map((value) => +value.toFixed(8)).join(', ')})`;
