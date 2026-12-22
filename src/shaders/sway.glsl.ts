import type * as THREE from 'three';

export interface SwayUniforms {
  uTime: { value: number };
}

export interface SwayOptions {
  amplitude?: number;
  frequency?: number;
  maxHeight?: number;
}

/**
 * Injects GPU vertex sway animation into a MeshStandardMaterial.
 * Anchors roots at local y <= 0 and derives per-instance phase from
 * instanceMatrix[3].xz when USE_INSTANCING is defined.
 * Composes safely with other onBeforeCompile patches via chained callbacks
 * and customProgramCacheKey.
 */
export function applyUnderwaterSway(
  material: THREE.MeshStandardMaterial,
  uniforms: SwayUniforms,
  options: SwayOptions = {},
): THREE.MeshStandardMaterial {
  const amplitude = options.amplitude ?? 0.22;
  const frequency = options.frequency ?? 1.25;
  const maxHeight = options.maxHeight ?? 2.0;

  const prevCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey
    ? material.customProgramCacheKey.bind(material)
    : undefined;
  const keyTag = `sway_${amplitude.toFixed(3)}_${frequency.toFixed(3)}_${maxHeight.toFixed(3)}`;

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${keyTag}` : keyTag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) {
      prevCompile(shader, renderer);
    }

    shader.uniforms.uSwayTime = uniforms.uTime;
    shader.uniforms.uSwayAmplitude = { value: amplitude };
    shader.uniforms.uSwayFrequency = { value: frequency };
    shader.uniforms.uSwayMaxHeight = { value: maxHeight };

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      /* glsl */ `
      #include <common>
      uniform float uSwayTime;
      uniform float uSwayAmplitude;
      uniform float uSwayFrequency;
      uniform float uSwayMaxHeight;
      `,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `
      #include <begin_vertex>
      float swayMask = smoothstep(0.0, uSwayMaxHeight, position.y);
      float swayPhase = 0.0;
      #ifdef USE_INSTANCING
        swayPhase = instanceMatrix[3].x * 0.23 + instanceMatrix[3].z * 0.19;
      #endif
      float tSway = uSwayTime * uSwayFrequency + swayPhase;
      transformed.x += sin(tSway + position.y * 0.65) * uSwayAmplitude * swayMask;
      transformed.z += cos(tSway * 0.82 + position.y * 0.5) * (uSwayAmplitude * 0.7) * swayMask;
      `,
    );
  };

  material.needsUpdate = true;
  return material;
}
