import type { Texture } from 'three';
import {
  float,
  min,
  mix,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import { clamp } from '#lib/common/utils.ts';

type Lit = [day: number, night: number];

export var PAPER_SURFACE = {
  fibre: { tile: 12.8, depth: [0.14, 0.05] as Lit },
  cloud: { tile: 57, depth: [0.09, 0.03] as Lit },
  edge: [0.16, 0.06] as Lit,
  reach: 1.6,
};

var _day = uniform(1);

export var lightPaper = (lamp: number) => void (_day.value = 1 - clamp(lamp));

export var litPaper = ({ 0: day, 1: night }: Lit): Node<'float'> =>
  mix(float(night), float(day), _day);

type PaperBound = 'all' | 'left' | 'right';

var _inset = (at: Node<'vec2'>, half: Node<'vec2'>, bound: PaperBound) =>
  min(
    bound === 'left'
      ? half.x.add(at.x)
      : bound === 'right'
        ? half.x.sub(at.x)
        : half.x.sub(at.x.abs()),
    half.y.sub(at.y.abs())
  );

var _tone = (grain: Texture, at: Node<'vec2'>) =>
  texture(grain, at.div(PAPER_SURFACE.fibre.tile))
    .r.sub(0.5)
    .mul(litPaper(PAPER_SURFACE.fibre.depth))
    .add(
      texture(grain, at.div(PAPER_SURFACE.cloud.tile).add(vec2(0.37, 0.61)))
        .r.sub(0.5)
        .mul(litPaper(PAPER_SURFACE.cloud.depth))
    )
    .add(1);

var _shade = (inset: Node<'float'>) =>
  ((edge: Node<'float'>) =>
    edge.mul(edge).mul(litPaper(PAPER_SURFACE.edge)).oneMinus())(
    smoothstep(0, PAPER_SURFACE.reach, inset).oneMinus()
  );

export var paperSurface = (
  base: Node<'vec4'>,
  at: Node<'vec2'>,
  half: Node<'vec2'>,
  grain: Texture,
  bound: PaperBound = 'all'
) =>
  vec4(
    base.rgb.mul(_tone(grain, at)).mul(_shade(_inset(at, half, bound))),
    base.a
  );
