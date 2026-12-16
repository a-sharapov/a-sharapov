import {
  abs,
  Fn,
  float,
  length,
  max,
  positionWorld,
  smoothstep,
  uniform,
  vec2,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import { CARD_SIZE } from '../card-face';
import { smooth } from '../carry';
import { planeFold } from '../flight';
import { LAMP } from '../layout';
import { LEAF } from '../leafing';
import { cardEdge, type Mover, movers } from '../movers';

type F = Node<'float'>;
type V2 = Node<'vec2'>;

export var contactWeight = (height: number, unfold = 0) =>
  (1 - smooth(0, 1.3, height)) * (1 - smooth(0, 0.3, unfold));

export var PLANE_FOOT = {
  nose: [0.15, 3.17] as const,
  width: 2.36,
  length: 5.76,
};

var _local = ({ position, right }: Pick<Mover, 'position' | 'right'>) =>
  ((delta, x) => vec2(delta.dot(x), delta.dot(vec2(x.y.negate(), x.x))))(
    positionWorld.xz.sub(uniform(position).xz),
    uniform(right)
  );

var _edge = (p: V2, width: number, depth: number, radius: number) =>
  length(max(abs(p).sub(vec2(width - radius, depth - radius)), vec2(0))).sub(
    radius
  );

var _shade = (gap: F, spread: number, density: number) =>
  smoothstep(0, spread, gap).oneMinus().mul(density);

var _contact = (gap: F, reach: number) =>
  _shade(gap, 0.46, 0.46).add(_shade(gap, reach, 0.24));

export var deskContact = Fn(() => {
  const cup = length(positionWorld.xz.sub(uniform(movers.cup.position).xz));
  const saucer = _shade(cup.sub(2.78), 0.9, 0.48).add(
    _shade(cup.sub(2.7), 3.65, 0.38)
  );
  const lamp = _contact(
    length(positionWorld.xz.sub(vec2(LAMP.base[0], LAMP.base[2]))).sub(3.16),
    1.85
  );
  const holder = _contact(
    _edge(_local(movers.penHolder), 2.45, 2.45, 0.86),
    1.8
  );
  const card = _shade(
    _edge(
      _local({ position: cardEdge, right: movers.card.right }),
      CARD_SIZE[0] / 2 - 0.08,
      0.045,
      0.045
    ),
    0.92,
    0.38
  ).mul(uniform(0).onRenderUpdate(() => contactWeight(cardEdge.y)));
  const resume = movers['actor-resume'];
  const paper = _contact(_edge(_local(resume), ...LEAF.half, 0.12), 1.4).mul(
    uniform(0).onRenderUpdate(() => contactWeight(resume.position.y))
  );
  const plane = movers['actor-plane'];
  const keel = _local(plane).sub(vec2(...PLANE_FOOT.nose));
  const wing = keel.dot(vec2(-PLANE_FOOT.length, PLANE_FOOT.width).normalize());
  const half = vec2(PLANE_FOOT.width, PLANE_FOOT.length).mul(0.5);
  const bounds = abs(keel.add(half)).sub(half);
  const fold = _contact(max(max(bounds.x, bounds.y), wing), 1.15).mul(
    uniform(0).onRenderUpdate(() =>
      contactWeight(plane.position.y, planeFold.unfold)
    )
  );
  return [saucer, lamp, holder, card, paper, fold].reduce<F>(
    (light, shadow) => light.mul(shadow.oneMinus()),
    float(1)
  );
});
