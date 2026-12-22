import * as THREE from 'three';

export interface SonarPulseUniforms {
  uSonarOrigin: { value: THREE.Vector3 };
  uSonarRadius: { value: number };
  uSonarStrength: { value: number };
}

export function createSonarPulseUniforms(): SonarPulseUniforms {
  return {
    uSonarOrigin: { value: new THREE.Vector3(0, 0, 0) },
    uSonarRadius: { value: 0 },
    uSonarStrength: { value: 0 },
  };
}

/**
 * Injects an HDR cyan 3D Sonar Pulse wavefront ring + subtle topographic contour highlight
 * onto a MeshStandardMaterial or MeshLambertMaterial while preserving FogExp2 and
 * chaining any previous onBeforeCompile hook.
 */
export function applySonarPulse(
  material: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial,
  uniforms: SonarPulseUniforms,
  isRare = false,
): void {
  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  const tag = isRare ? 'sonar-pulse-rare-v1' : 'sonar-pulse-v1';
  const colorVec = isRare ? 'vec3(2.15, 1.55, 0.22)' : 'vec3(0.08, 1.35, 1.95)';

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uSonarOrigin = uniforms.uSonarOrigin;
    shader.uniforms.uSonarRadius = uniforms.uSonarRadius;
    shader.uniforms.uSonarStrength = uniforms.uSonarStrength;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      varying vec3 vSonarWorldPos;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vec4 sonarWp = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        sonarWp = instanceMatrix * sonarWp;
      #endif
      sonarWp = modelMatrix * sonarWp;
      vSonarWorldPos = sonarWp.xyz;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      uniform vec3 uSonarOrigin;
      uniform float uSonarRadius;
      uniform float uSonarStrength;
      varying vec3 vSonarWorldPos;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      if (uSonarStrength > 0.002) {
        float sDist = distance(vSonarWorldPos, uSonarOrigin);
        float delta = abs(sDist - uSonarRadius);
        float ringWidth = 3.2;
        float wavefront = (1.0 - smoothstep(0.0, ringWidth, delta));
        float trail = smoothstep(uSonarRadius - 18.0, uSonarRadius, sDist) * step(sDist, uSonarRadius + 0.5);
        float contour = smoothstep(0.82, 0.98, abs(sin(vSonarWorldPos.y * 0.95)));
        float pulseGlow = (wavefront * 1.45 + trail * contour * 0.35) * uSonarStrength;
        totalEmissiveRadiance += ${colorVec} * pulseGlow;
      }`,
    );
  };

  material.needsUpdate = true;
}
