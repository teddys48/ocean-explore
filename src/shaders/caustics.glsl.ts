import type * as THREE from 'three';

export interface CausticsUniforms {
  uTime: { value: number };
}

export interface CausticsOptions {
  intensity?: number;
  scale?: number;
}

const CAUSTICS_GLSL_FUNCTION = /* glsl */ `
float causticLayer(vec2 p, float t) {
  vec2 uv = p;
  uv.x += sin(uv.y * 1.15 + t * 0.72) * 0.36;
  uv.y += cos(uv.x * 1.05 - t * 0.64) * 0.34;
  float w1 = sin(uv.x * 1.85 + t * 0.9) * cos(uv.y * 1.75 - t * 0.78);
  float w2 = sin((uv.x + uv.y) * 1.35 - t * 0.68);
  float cell = 1.0 - abs(w1 * 0.65 + w2 * 0.35);
  return pow(clamp(cell, 0.0, 1.0), 4.0);
}

float computeUnderwaterCaustics(vec2 worldXZ, float t) {
  float a = causticLayer(worldXZ * 0.22, t);
  float b = causticLayer(worldXZ * 0.34 + vec2(3.7, -2.3), -t * 0.85);
  return clamp((a * 0.62 + b * 0.58) * 1.15, 0.0, 1.0);
}
`;

/**
 * Injects procedural animated underwater caustics into a MeshStandardMaterial.
 * Supports THREE.InstancedMesh, THREE.FogExp2, and composes safely with other
 * onBeforeCompile patches via chained callbacks and customProgramCacheKey.
 */
export function applyUnderwaterCaustics(
  material: THREE.MeshStandardMaterial,
  uniforms: CausticsUniforms,
  options: CausticsOptions = {},
): THREE.MeshStandardMaterial {
  const intensity = options.intensity ?? 0.36;
  const scale = options.scale ?? 1.0;

  const prevCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey
    ? material.customProgramCacheKey.bind(material)
    : undefined;
  const keyTag = `caustics_${intensity.toFixed(3)}_${scale.toFixed(3)}`;

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${keyTag}` : keyTag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) {
      prevCompile(shader, renderer);
    }

    shader.uniforms.uCausticTime = uniforms.uTime;
    shader.uniforms.uCausticIntensity = { value: intensity };
    shader.uniforms.uCausticScale = { value: scale };

    // Vertex shader: pass world-space position & normal (handles USE_INSTANCING).
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      /* glsl */ `
      #include <common>
      varying vec3 vCausticWorldPos;
      varying vec3 vCausticWorldNormal;
      `,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      /* glsl */ `
      #include <worldpos_vertex>
      vec4 causticLocalPos = vec4(transformed, 1.0);
      vec3 causticLocalNormal = objectNormal;
      #ifdef USE_INSTANCING
        causticLocalPos = instanceMatrix * causticLocalPos;
        causticLocalNormal = mat3(instanceMatrix) * causticLocalNormal;
      #endif
      vCausticWorldPos = (modelMatrix * causticLocalPos).xyz;
      vCausticWorldNormal = normalize(mat3(modelMatrix) * causticLocalNormal);
      `,
    );

    // Fragment shader: procedural dual-layer caustics modulated by normal.y & depth.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      /* glsl */ `
      #include <common>
      uniform float uCausticTime;
      uniform float uCausticIntensity;
      uniform float uCausticScale;
      varying vec3 vCausticWorldPos;
      varying vec3 vCausticWorldNormal;
      ${CAUSTICS_GLSL_FUNCTION}
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      /* glsl */ `
      float causticUpMask = smoothstep(0.1, 0.85, vCausticWorldNormal.y);
      float causticDepthMask = smoothstep(-34.0, -6.0, vCausticWorldPos.y);
      float causticMask = causticUpMask * causticDepthMask;
      if (causticMask > 0.001) {
        float cVal = computeUnderwaterCaustics(vCausticWorldPos.xz * uCausticScale, uCausticTime);
        vec3 causticTint = vec3(0.56, 0.94, 1.0);
        gl_FragColor.rgb += causticTint * (cVal * uCausticIntensity * causticMask);
      }
      #include <dithering_fragment>
      `,
    );
  };

  material.needsUpdate = true;
  return material;
}
