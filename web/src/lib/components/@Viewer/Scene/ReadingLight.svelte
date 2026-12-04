<script lang="ts">
  import { T, useTask, useThrelte } from '@threlte/core';
  import { Quaternion, Vector3 } from 'three';
  import type { WebGPURenderer } from 'three/webgpu';
  import type { MixedMood } from './mood';
  import {
    createReadingMask,
    READING,
    ReadingLightNode,
    ReadingSpotLight,
    readingActor,
    readingCone,
    readingPower,
    readingShare,
  } from './reading-light';
  import { rig } from './state.svelte';

  interface IReadingLight {
    mood: MixedMood;
  }

  let { mood }: IReadingLight = $props();

  const { renderer } = useThrelte();
  const mask = createReadingMask();
  const light = Object.assign(new ReadingSpotLight(READING.color, 0, 0, undefined, 0, 2), {
    mask: mask.node(),
  });
  (renderer as unknown as WebGPURenderer).library.addLight(ReadingLightNode, ReadingSpotLight);
  const turn = new Quaternion();
  const normal = new Vector3();
  const offset = new Vector3();

  useTask('reading-light', () =>
    ((stage) =>
      void (
        rig.pose &&
        (turn.set(...stage.quaternion),
        mask.u.origin.value.set(...stage.position),
        mask.u.right.value.set(1, 0, 0).applyQuaternion(turn),
        mask.u.down.value.set(0, 0, 1).applyQuaternion(turn),
        mask.u.half.value.set(stage.face[0] / 2, stage.face[1] / 2),
        mask.u.source.value.set(...rig.pose.position),
        (mask.u.height.value = Math.max(
          1,
          normal
            .set(0, 1, 0)
            .applyQuaternion(turn)
            .dot(offset.set(...rig.pose.position).sub(mask.u.origin.value))
        )),
        light.position.set(...rig.pose.position),
        light.target.position.set(...stage.position),
        light.target.updateMatrixWorld(),
        Object.assign(light, {
          intensity: readingPower(mask.u.height.value, readingShare(rig.actors)) * mood.reading,
          angle: readingCone(stage.face, light.position.distanceTo(light.target.position)),
        }))
      ))(rig.stages[readingActor(rig.actors)])
  );
</script>

<T is={light} oncreate={(spot) => void spot.parent?.add(spot.target)} />
