import { SpotLight, Vector2, Vector3 } from 'three';
import { Fn, length, min, positionWorld, smoothstep, uniform } from 'three/tsl';
import { type Node, type NodeBuilder, SpotLightNode } from 'three/webgpu';
import { clamp } from '#lib/common/utils.ts';
import type { Actor } from './state.svelte';

export var READING = {
  level: 2.43,
  color: '#fbfff8',
  shares: { resume: 1, sketchbook: 0.91, plane: 0.785, tablet: 0 } as Record<
    Actor,
    number
  >,
  onset: 0.6,
  margin: 0.4,
  soft: 3,
  cone: 1.08,
  reach: 1.3,
  vignette: 0.5,
};

export var readingActor = (actors: Record<Actor, number>): Actor =>
  (Object.keys(actors) as Actor[]).reduce((best, actor) =>
    actors[actor] > actors[best] ? actor : best
  );

export var readingOnset = (presented: number): number =>
  ((t) => t * t * (3 - 2 * t))(
    clamp((presented - READING.onset) / (1 - READING.onset))
  );

export var readingShare = (actors: Record<Actor, number>): number =>
  ((actor) => READING.shares[actor] * readingOnset(actors[actor]))(
    readingActor(actors)
  );

export var readingPower = (height: number, share: number): number =>
  READING.level * share * height * height;

export var readingCone = (
  face: [width: number, height: number],
  reach: number
): number =>
  Math.min(
    1.2,
    Math.atan(
      (Math.hypot(face[0] / 2, face[1] / 2) + READING.margin + READING.soft) /
        Math.max(1, reach)
    ) * READING.cone
  );

export var createReadingMask = () => {
  const u = {
    origin: uniform(new Vector3()),
    right: uniform(new Vector3(1, 0, 0)),
    down: uniform(new Vector3(0, 0, 1)),
    half: uniform(new Vector2(10.5, 14.85)),
    source: uniform(new Vector3(0, 60, 0)),
    height: uniform(60),
  };
  const _edge = (axis: Node<'vec3'>, half: Node<'float'>): Node<'float'> =>
    smoothstep(
      half.add(READING.margin),
      half.add(READING.margin + READING.soft),
      positionWorld.sub(u.origin).dot(axis).abs()
    ).oneMinus();
  const node = Fn(() =>
    ((range: Node<'float'>) =>
      _edge(u.right, u.half.x)
        .mul(_edge(u.down, u.half.y))
        .mul(range.mul(range).mul(range)))(
      min(length(positionWorld.sub(u.source)).div(u.height), READING.reach)
    )
  );
  return { u, node };
};

export class ReadingSpotLight extends SpotLight {
  mask: Node<'float'> | null = null;
}

type Direct = { lightColor: Node<'vec3'>; lightDirection: Node<'vec3'> };

export class ReadingLightNode extends SpotLightNode {
  setupDirect(builder: NodeBuilder): Direct {
    return ((direct: Direct, mask: Node<'float'> | null) =>
      mask === null
        ? direct
        : { ...direct, lightColor: direct.lightColor.mul(mask) })(
      super.setupDirect(builder) as Direct,
      (this.light as ReadingSpotLight).mask
    );
  }
}
