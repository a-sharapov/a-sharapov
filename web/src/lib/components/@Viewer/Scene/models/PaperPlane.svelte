<script lang="ts">
  import { T, useTask } from '@threlte/core';
  import { onDestroy } from 'svelte';
  import { Color, Mesh, Vector2 } from 'three';
  import { color, uniform, uv, vec2, vec4 } from 'three/tsl';
  import { MeshStandardNodeMaterial } from 'three/webgpu';
  import { planeFold } from '../flight';
  import { FLAT_LAYER } from '../layers';
  import type { Placement } from '../layout';
  import { creaseSurface } from '../paper-creases';
  import { lightPaper, paperSurface } from '../paper-surface';
  import { rig } from '../state.svelte';
  import { PAPER, useGrain } from './materials.svelte';
  import { createPaperGeometry, createPlaneFold, UV_LENGTH } from './plane-fold';
  import source from './svg/paper-plane.svg?raw';

  interface IPaperPlane {
    placement: Placement;
  }

  let { placement }: IPaperPlane = $props();

  const fold = createPlaneFold(source);
  const paper = createPaperGeometry(fold, planeFold.unfold, rig.stages.plane.face);
  const grain = useGrain(3);

  const _FLAT = 0.999;
  const half = uniform(new Vector2(14.85, 10.5));
  const lines = fold.creases([29.7, 21]).map(() => ({
    from: uniform(new Vector2()),
    to: uniform(new Vector2(1, 1)),
  }));
  const at = uv().mul(half.x.mul(2 / UV_LENGTH));
  const material = Object.assign(new MeshStandardNodeMaterial(), {
    roughness: PAPER.roughness,
    bumpMap: grain,
    bumpScale: PAPER.bumpScale,
    colorNode: creaseSurface(
      paperSurface(vec4(color(new Color(PAPER.color)), 1), at.sub(vec2(half.x, 0)), half, grain),
      at,
      lines
    ),
  });
  const mesh = Object.assign(new Mesh(paper.geometry, material), {
    castShadow: true,
    receiveShadow: true,
  });

  const _size = (width: number, height: number) => (
    half.value.set(Math.max(width, height) / 2, Math.min(width, height) / 2),
    fold
      .creases([width, height])
      .forEach(
        ({ 0: from, 1: to }, i) =>
          void (lines[i]!.from.value.set(...from), lines[i]!.to.value.set(...to))
      )
  );

  let last = { unfold: -1, width: 0, height: 0 };
  useTask(
    'paper-plane',
    () => {
      const unfold = planeFold.unfold;
      lightPaper(rig.lamp.power);
      const { 0: width, 1: height } = rig.stages.plane.face;
      void ((width !== last.width || height !== last.height) && _size(width, height));
      void (
        (unfold !== last.unfold || width !== last.width || height !== last.height) &&
        (paper.update(unfold, [width, height]),
        mesh.layers.set(unfold >= _FLAT ? FLAT_LAYER : 0),
        (rig.shadowsDirty = true),
        (last = { unfold, width, height }))
      );
    },
    { after: 'actor-plane' }
  );

  onDestroy(() => (paper.geometry.dispose(), material.dispose()));
</script>

<T.Group name="paperPlane" position={placement.position} rotation.y={placement.yaw}>
  <T is={mesh} />
</T.Group>
