import * as THREE from 'three';

export interface FishSwimUniforms {
  uTime: { value: number };
}

export interface FishSwimOptions {
  /** Base swim wave frequency in radians/sec (default 8.0). */
  frequency?: number;
  /** Maximum lateral displacement at the tail tip (default 0.22). */
  amplitude?: number;
  /** Longitudinal wave number along Z (default 4.2). */
  waveLength?: number;
  /** Subtle head pivot factor (default 0.14). */
  headPivot?: number;
}

/**
 * Patches a MeshStandardMaterial to animate fish swimming laterally in vertex shader.
 * Expects geometry oriented with nose toward +Z and tail toward -Z, plus a per-instance
 * `aSwimParams` vec2 attribute `(phase, speedScale)`.
 */
export function applyFishSwimShader(
  material: THREE.MeshStandardMaterial,
  uniforms: FishSwimUniforms,
  options: FishSwimOptions = {},
): void {
  const frequency = options.frequency ?? 8.0;
  const amplitude = options.amplitude ?? 0.22;
  const waveLength = options.waveLength ?? 4.2;
  const headPivot = options.headPivot ?? 0.14;

  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  const tag = `fish-swim-${frequency.toFixed(2)}-${amplitude.toFixed(3)}-${waveLength.toFixed(2)}-${headPivot.toFixed(2)}`;

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) {
      prevOnBeforeCompile(shader, renderer);
    }

    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      attribute vec2 aSwimParams;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float swimPhase = uTime * (${frequency.toFixed(3)} * aSwimParams.y) + aSwimParams.x;
      // Nose at +Z (~+0.6), tail at -Z (~-0.7): mask rises smoothly toward the tail
      float tailMask = clamp((0.45 - transformed.z) / 1.15, 0.0, 1.0);
      float bodyMask = mix(${headPivot.toFixed(3)}, 1.0, tailMask * tailMask);
      float wave = sin(swimPhase + transformed.z * ${waveLength.toFixed(3)});
      transformed.x += wave * ${amplitude.toFixed(4)} * bodyMask;`,
    );
  };

  material.needsUpdate = true;
}
