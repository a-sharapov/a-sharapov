import {
  clamp,
  float,
  fwidth,
  length,
  max,
  smoothstep,
  step,
  vec2,
  vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import { litPaper } from './paper-surface';

export var CREASE = {
  ink: [0.036, 0.018] as [day: number, night: number],
  width: [0.02, 0.09] as [core: number, soft: number],
  tone: [0.008, 0.0028] as [day: number, night: number],
};

type F = Node<'float'>;
type V2 = Node<'vec2'>;

type CreaseLine = { from: V2; to: V2 };

var _mark = (distance: F, pixel: F) =>
  smoothstep(
    float(CREASE.width[0]),
    max(float(CREASE.width[1]), pixel.mul(1.5)),
    distance
  ).oneMinus();

var _away = (point: V2, line: CreaseLine): F =>
  ((along: V2, offset: V2) =>
    length(
      offset.sub(
        along.mul(
          clamp(offset.dot(along).div(max(along.dot(along), 1e-4)), 0, 1)
        )
      )
    ))(line.to.sub(line.from), point.sub(line.from));

var _beyond = (point: V2, line: CreaseLine): F =>
  ((along: V2, offset: V2) =>
    step(0, along.x.mul(offset.y).sub(along.y.mul(offset.x))))(
    line.to.sub(line.from),
    point.sub(line.from)
  );

export var creaseSurface = (base: Node<'vec4'>, at: V2, lines: CreaseLine[]) =>
  ((point: V2, pixel: F) =>
    ((mark: F, facet: F) =>
      vec4(
        base.rgb
          .mul(mark.mul(litPaper(CREASE.ink)).oneMinus())
          .mul(facet.mod(2).mul(2).sub(1).mul(litPaper(CREASE.tone)).add(1)),
        base.a
      ))(
      lines.reduce<F>(
        (strongest, line) => max(strongest, _mark(_away(point, line), pixel)),
        _mark(point.y, pixel)
      ),
      lines.reduce<F>(
        (count, line) => count.add(_beyond(point, line)),
        step(0, at.y)
      )
    ))(vec2(at.x, at.y.abs()), max(fwidth(at.x), fwidth(at.y)));
