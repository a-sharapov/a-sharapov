<script lang="ts">
  import { T } from '@threlte/core';
  import { onDestroy } from 'svelte';
  import { materialColor } from 'three/tsl';
  import { MeshStandardNodeMaterial } from 'three/webgpu';
  import { FLAT_LAYER } from '../layers';
  import type { MixedMood } from '../mood';
  import { deskContact } from './desk-contact';

  interface IDesk {
    mood: MixedMood;
  }

  let { mood }: IDesk = $props();

  const material = new MeshStandardNodeMaterial({
    roughness: 1,
    envMapIntensity: 0.6,
  });
  material.colorNode = materialColor.rgb.mul(deskContact());
  $effect(() => void material.color.copy(mood.colors.desk));
  onDestroy(() => material.dispose());
</script>

<T.Mesh
  {material}
  rotation.x={-Math.PI / 2}
  renderOrder={1}
  receiveShadow
  oncreate={(mesh) => void mesh.layers.set(FLAT_LAYER)}
>
  <T.CircleGeometry args={[900, 64]} />
</T.Mesh>
