import { describe, expect, test } from 'bun:test';
import {
  HalfFloatType,
  PerspectiveCamera,
  Scene,
  UnsignedByteType,
} from 'three';
import { pass } from 'three/tsl';
import { sceneTargets } from '#lib/components/@Viewer/Scene/mrt.ts';

describe('scene textures', () => {
  for (const ao of [true, false]) {
    for (const velocity of [true, false]) {
      test(`allocates only the outputs used by AO=${ao} and velocity=${velocity}`, () => {
        const scene = pass(new Scene(), new PerspectiveCamera());
        const { motion } = sceneTargets(scene, ao, velocity);
        const textures = scene.renderTarget.textures;
        expect(motion !== null).toBe(velocity);
        expect(textures.map(({ name }) => name)).toEqual([
          'output',
          ...(ao ? ['normal'] : []),
          'cores',
          ...(velocity ? ['velocity'] : []),
        ]);
        expect(textures.find(({ name }) => name === 'cores')?.type).toBe(
          UnsignedByteType
        );
        expect(scene.getMRT()?.has('normal')).toBe(ao);
        expect(scene.getMRT()?.has('velocity')).toBe(velocity);
        expect(motion?.value.type).toBe(velocity ? HalfFloatType : undefined);
        scene.dispose();
      });
    }
  }
});
