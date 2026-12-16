import { MaterialBlending, UnsignedByteType } from 'three';
import {
  mrt,
  normalView,
  output,
  packNormalToRGB,
  type pass,
  vec4,
  velocity,
} from 'three/tsl';
import {
  BlendMode,
  type Node,
  type NodeMaterial,
  type WebGPURenderer,
} from 'three/webgpu';

export var sceneTargets = (
  scene: ReturnType<typeof pass>,
  ao: boolean,
  motion: boolean
) => {
  scene.setMRT(
    mrt({
      output,
      ...(ao ? { normal: packNormalToRGB(normalView) } : {}),
      ...(motion ? { velocity } : {}),
      cores: vec4(0),
    })
      .setBlendMode('normal', new BlendMode(MaterialBlending))
      .setBlendMode('velocity', new BlendMode(MaterialBlending))
      .setBlendMode('cores', new BlendMode(MaterialBlending))
  );
  void (ao && (scene.getTexture('normal').type = UnsignedByteType));
  scene.getTexture('cores').type = UnsignedByteType;
  return {
    cores: scene.getTextureNode('cores'),
    motion: motion ? scene.getTextureNode('velocity') : null,
  };
};

export var keepSceneNormals = (
  material: NodeMaterial,
  renderer: WebGPURenderer,
  extra: Record<string, Node> = {}
) =>
  ((override) =>
    void Object.defineProperty(material, 'mrtNode', {
      get: () => (renderer.getMRT() ? override : null),
      set: () => {},
      configurable: true,
    }))(mrt({ normal: vec4(0), velocity: vec4(0), ...extra }));
