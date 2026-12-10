<script lang="ts">
  import { T, useTask } from '@threlte/core';
  import { onDestroy } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { Color, Group, Matrix4, Mesh, Quaternion, Vector2, Vector3 } from 'three';
  import { color, mix, texture as textureNode, uniform, uv, vec2, vec4 } from 'three/tsl';
  import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
  import { leaf } from '#lib/common/leaf.svelte.ts';
  import { MOMENTS, moments } from '../idle-moments';
  import { flatOnly } from '../layers';
  import type { Placement } from '../layout';
  import {
    createInk,
    createLeafing,
    LEAF,
    type LeafPose,
    leafPivot,
    leafPose,
    leafSlot,
    leafTop,
    packLevel,
    stepInk,
    stepLeafing,
  } from '../leafing';
  import { createSag, createSagUniforms, sagNode, sliceGeometry, stepSag } from '../paper-bend';
  import { lightPaper, paperSurface } from '../paper-surface';
  import { rig, viewer } from '../state.svelte';
  import { createCvTexture } from '../textures';
  import { PAPER, PLATINUM, useGrain } from './materials.svelte';
  import { extrudeFrom, MM, parseSvg, sweepFrom } from './svg';
  import source from './svg/cv.svg?raw';

  interface IResume {
    placement: Placement;
  }

  let { placement }: IResume = $props();

  let root = $state.raw<Group>();
  $effect(() => void (root && flatOnly(root)));

  const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)').current;

  const paths = parseSvg(source);
  const _SHEET = LEAF.thickness / MM;
  const _WIRE: [number, number] = [0.5, LEAF.base / MM / 2];
  const _CLIP: [number, number] = [94, -152];
  const _CLIP_TINT = '#8d8b87';
  const _TOP = LEAF.slots - 1;
  const _SLICE = 1;

  const sheet = sliceGeometry(
    extrudeFrom(paths.sheet!, { depth: _SHEET }).rotateX(-Math.PI / 2),
    2,
    _SLICE
  );

  const _top = (leafSlot(_TOP) + LEAF.thickness) / MM + _WIRE[1];
  const _bottom = _WIRE[1];
  const clip = sweepFrom(paths.clip!, {
    radius: _WIRE,
    segments: 420,
    radial: 16,
    lift: (t, { 0: x, 1: y }) =>
      x < 2.4
        ? _bottom + (_top - _bottom) * Math.min(1, Math.max(0, (y - 0.5) / 5.5))
        : t < 0.465
          ? _top
          : _bottom,
  })
    .applyMatrix4(new Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1))
    .translate(_CLIP[0] * MM, 0, _CLIP[1] * MM);

  const bend = createSagUniforms();
  const bent = sagNode(bend, LEAF.half[1]);
  const flutter = uniform(0);
  const lifted = sagNode(bend, LEAF.half[1], {
    lift: flutter,
    from: MOMENTS.corner.from,
    side: MOMENTS.corner.side,
    half: LEAF.half,
  });

  const page = Object.assign(createCvTexture(), { flipY: false });
  const grain = useGrain(0.04, 17);
  const blank = uniform(0);
  const paperTone = vec4(color(new Color(PAPER.color)), 1);
  const _surface = (base: Node<'vec4'>) =>
    paperSurface(base, uv().mul(MM), vec2(...LEAF.half), grain);
  const _paper = () =>
    Object.assign(new MeshStandardNodeMaterial(), {
      roughness: PAPER.roughness,
      bumpMap: grain,
      bumpScale: PAPER.bumpScale,
      positionNode: bent,
    });
  const topMaterial = Object.assign(_paper(), {
    positionNode: lifted,
    colorNode: _surface(
      mix(
        textureNode(
          page,
          uv()
            .mul(vec2(1 / 210, 1 / 297))
            .add(0.5)
        ),
        paperTone,
        blank
      )
    ),
  });
  const paperMaterial = Object.assign(_paper(), {
    colorNode: _surface(paperTone),
  });
  const wireMaterial = Object.assign(
    new MeshPhysicalNodeMaterial({ ...PLATINUM, color: _CLIP_TINT }),
    {
      positionNode: bent,
    }
  );

  const _lit = <M extends Mesh>(mesh: M): M =>
    Object.assign(mesh, { castShadow: true, receiveShadow: true });
  const pack = Array.from({ length: _TOP }, () => _lit(new Mesh(sheet, paperMaterial)));
  const top = _lit(new Mesh(sheet, topMaterial));
  const wire = _lit(new Mesh(clip, wireMaterial));
  const pivot = new Group().add(top, wire);
  top.position.set(0, 0, -LEAF.half[1]);
  wire.position.set(0, -leafSlot(_TOP), -LEAF.half[1]);

  const leafing = createLeafing();
  const ink = createInk();

  const _lay = (pose: LeafPose, first: boolean) =>
    (({ position, tilt }) => (
      pack.forEach((mesh, slot) => void (mesh.position.y = packLevel(pose, slot))),
      pivot.position.set(...position),
      (pivot.rotation.x = tilt),
      (wire.visible = first),
      (blank.value = first ? ink.value : 1)
    ))(leafPivot(pose));

  const _STAGED = 0.999;
  const _turn = (delta: number, staged: boolean) =>
    stepLeafing(leafing, delta, staged ? leaf.index : 0, reducedMotion, staged ? 1 : LEAF.hurry);
  const _leaf = (delta: number) =>
    ((moved) =>
      ((pose) => (
        _lay(pose, pose.over && leafTop(leafing) === 0), moved && (rig.shadowsDirty = true)
      ))(leafPose(leafing.u)))(_turn(delta, rig.actors.resume > _STAGED));

  const sag = createSag();
  const world = new Vector3();
  const last = new Vector3();
  const motion = new Vector3();
  const turn = new Quaternion();
  const lead = new Vector2();
  const heading = new Vector2();
  let seen = false;

  const _drive = (delta: number, group: Group) => (
    group.updateWorldMatrix(true, false),
    group.getWorldPosition(world),
    group.getWorldQuaternion(turn),
    motion
      .subVectors(world, last)
      .divideScalar(seen ? Math.max(delta, 1e-4) : Number.POSITIVE_INFINITY)
      .applyQuaternion(turn.invert()),
    last.copy(world),
    (seen = true),
    lead.set(motion.x, motion.z),
    stepSag(
      sag,
      delta,
      world.y,
      Math.max(0, world.y),
      heading.copy(lead).normalize(),
      lead.length()
    ),
    (bend.droop.value = sag.droop.value),
    (bend.curl.value = sag.curl.value),
    bend.lead.value.copy(sag.lead),
    (bend.reach.value = Math.abs(sag.lead.x) * LEAF.half[0] + Math.abs(sag.lead.y) * LEAF.half[1]),
    sag.active && (rig.shadowsDirty = true)
  );

  useTask('resume-page', (delta) => {
    lightPaper(rig.lamp.power);
    stepInk(ink, delta, viewer.phase === 'settled' && rig.actors.resume > 0.5);
    _leaf(delta);
    void (root && _drive(delta, root));
    void (
      flutter.value !== moments.corner &&
      ((flutter.value = moments.corner), (rig.shadowsDirty = true))
    );
  });

  _lay(leafPose(0), true);

  onDestroy(() => {
    sheet.dispose();
    clip.dispose();
    page.dispose();
    topMaterial.dispose();
    paperMaterial.dispose();
    wireMaterial.dispose();
  });
</script>

<T.Group name="resume" bind:ref={root} position={placement.position} rotation.y={placement.yaw}>
  {#each pack as mesh, slot (slot)}
    <T is={mesh} />
  {/each}
  <T is={pivot} />
</T.Group>
