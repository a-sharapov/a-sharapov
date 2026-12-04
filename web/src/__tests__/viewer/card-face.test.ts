import { describe, expect, test } from 'bun:test';
import { PerspectiveCamera, Vector3 } from 'three';
import {
  applyHomography,
  type Box,
  cardFacePoint,
  cardFaceQuad,
  cssMatrix,
  homography,
  homographyAt,
  type Point,
  projectPoint,
  type Quad,
} from '#lib/components/@Viewer/Scene/card-face.ts';
import { introPose } from '#lib/components/@Viewer/Scene/shots.ts';

var _VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 1366, height: 650 },
];
var _LOGO: Box = [0.17, 0.3, 0.66, 0.23];
var _FROM: Quad = [
  [620, 420],
  [820, 420],
  [820, 489],
  [620, 489],
];

describe('лицо визитки в кадре', () => {
  test('проекция совпадает с камерой three', () =>
    _VIEWPORTS.forEach(
      (viewport) =>
        void ((pose) =>
          ((camera) => (
            camera.position.set(...pose.position),
            camera.up.set(...pose.up),
            camera.lookAt(...pose.target),
            camera.updateMatrixWorld(),
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0.3, 0.6],
            ].forEach(
              ({ 0: u, 1: v }) =>
                void ((point, ndc) => (
                  expect(point[0]).toBeCloseTo(
                    ((ndc.x + 1) / 2) * viewport.width,
                    6
                  ),
                  expect(point[1]).toBeCloseTo(
                    ((1 - ndc.y) / 2) * viewport.height,
                    6
                  )
                ))(
                  projectPoint(pose, viewport, cardFacePoint(u!, v!)),
                  new Vector3(...cardFacePoint(u!, v!)).project(camera)
                )
            )
          ))(
            new PerspectiveCamera(
              pose.fov,
              viewport.width / viewport.height,
              1,
              2000
            )
          ))(introPose(viewport))
    ));

  test('подпись на визитке — в кадре, у центра, слева направо и сверху вниз', () =>
    _VIEWPORTS.forEach(
      (viewport) =>
        void (({ 0: a, 1: b, 2: c, 3: d }) => (
          expect(b[0] - a[0]).toBeGreaterThan(viewport.height * 0.12),
          expect(b[0] - a[0]).toBeLessThan(viewport.width * 0.3),
          expect(d[1] - a[1]).toBeGreaterThan(20),
          expect(c[1] - b[1]).toBeGreaterThan(20),
          expect(Math.abs((a[0] + b[0]) / 2 - viewport.width / 2)).toBeLessThan(
            viewport.width * 0.05
          ),
          expect(a[1]).toBeGreaterThan(viewport.height * 0.25),
          expect(c[1]).toBeLessThan(viewport.height * 0.75)
        ))(cardFaceQuad(viewport, _LOGO))
    ));

  test('гомография переводит углы подписи лоадера в углы подписи на визитке', () =>
    _VIEWPORTS.forEach(
      (viewport) =>
        void ((to) =>
          ((matrix) =>
            _FROM.forEach(
              (corner, i) =>
                void (({ 0: x, 1: y }) => (
                  expect(x).toBeCloseTo(to[i]![0], 6),
                  expect(y).toBeCloseTo(to[i]![1], 6)
                ))(applyHomography(matrix, corner))
            ))(homography(_FROM, to)))(cardFaceQuad(viewport, _LOGO))
    ));

  test('матрица элемента: та же гомография в осях его левого верхнего угла', () =>
    ((matrix, origin) =>
      ((local) =>
        (
          [
            [0, 0],
            [200, 0],
            [120, 69],
            [-40, 110],
          ] as Point[]
        ).forEach(
          (point) =>
            void ((moved, whole) => (
              expect(moved[0] + origin[0]).toBeCloseTo(whole[0], 6),
              expect(moved[1] + origin[1]).toBeCloseTo(whole[1], 6)
            ))(
              applyHomography(local, point),
              applyHomography(matrix, [
                point[0] + origin[0],
                point[1] + origin[1],
              ])
            )
        ))(homographyAt(matrix, origin)))(
      homography(_FROM, cardFaceQuad(_VIEWPORTS[0]!, _LOGO)),
      _FROM[0]
    ));

  test('CSS-матрица — по столбцам, без сдвига по z', () =>
    expect(cssMatrix([1, 2, 3, 4, 5, 6, 0.001, 0.002, 1])).toBe(
      'matrix3d(1, 4, 0, 0.001, 2, 5, 0, 0.002, 0, 0, 1, 0, 3, 6, 0, 1)'
    ));
});
