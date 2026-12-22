import * as THREE from 'three';

export interface JellyfishUniforms {
  uTime: { value: number };
}

/**
 * Custom ShaderMaterial for bioluminescent jellyfish bells.
 * Supports InstancedMesh (instanceColor), per-instance `aPulseParams` (phase, speed),
 * and Three.js FogExp2.
 */
export function createJellyfishBellMaterial(uniforms: JellyfishUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      ...THREE.UniformsLib.fog,
    },
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>

      uniform float uTime;
      attribute vec2 aPulseParams;

      varying vec3 vColor;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vHeight;
      varying float vPulse;

      void main() {
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.25, 0.85, 1.0);
        #endif

        float phase = uTime * aPulseParams.y + aPulseParams.x;
        // Asymmetric contraction pulse (snappy squeeze, relaxed glide)
        float rawPulse = sin(phase);
        float pulse = rawPulse * 0.65 + sin(phase * 2.0 - 0.6) * 0.22;
        vPulse = 0.5 + 0.5 * rawPulse;

        // Bell apex is near y = +0.55, lower rim near y = -0.25
        float h = clamp((0.55 - position.y) / 0.8, 0.0, 1.0);
        vHeight = h;

        vec3 pos = position;
        // Radial contraction strongest at lower rim, apex stays anchored
        float radialScale = 1.0 + pulse * 0.22 * (h * h);
        pos.x *= radialScale;
        pos.z *= radialScale;
        // Slight vertical stretch during contraction
        pos.y -= pulse * 0.09 * h;

        vec4 mvPosition = vec4(pos, 1.0);
        vec3 transformedNormal = normal;
        transformedNormal.xz *= 1.0 / max(0.35, radialScale);

        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
          transformedNormal = mat3(instanceMatrix) * transformedNormal;
        #endif

        mvPosition = modelViewMatrix * mvPosition;
        vNormalView = normalize(normalMatrix * transformedNormal);
        vViewDir = normalize(-mvPosition.xyz);

        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>

      varying vec3 vColor;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vHeight;
      varying float vPulse;

      void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewDir);
        float ndotv = abs(dot(n, v));
        float fresnel = pow(1.0 - ndotv, 2.2);

        // Glowing rim edge + soft pulsing inner dome core (HDR > 1.0 for selective bloom)
        float rimGlow = smoothstep(0.65, 1.0, vHeight) * 1.15;
        float coreGlow = (1.0 - vHeight) * (0.45 + 0.55 * vPulse);
        float intensity = 0.35 + fresnel * 1.75 + rimGlow * (0.65 + 0.45 * vPulse) + coreGlow;

        vec3 finalColor = vColor * intensity * 1.55;
        float alpha = clamp(0.18 + fresnel * 0.74 + rimGlow * 0.32 + coreGlow * 0.18, 0.0, 0.95);

        gl_FragColor = vec4(finalColor, alpha);
        #include <fog_fragment>
      }
    `,
  });
}

/**
 * Custom ShaderMaterial for trailing bioluminescent jellyfish tentacles.
 */
export function createJellyfishTentacleMaterial(uniforms: JellyfishUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      ...THREE.UniformsLib.fog,
    },
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>

      uniform float uTime;
      attribute vec2 aPulseParams;

      varying vec3 vColor;
      varying float vTipFade;
      varying float vPulse;

      void main() {
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.35, 0.88, 1.0);
        #endif

        // Tentacles hang downward from y = -0.15 to y = -2.35
        float t = clamp((-0.15 - position.y) / 2.2, 0.0, 1.0);
        vTipFade = t;

        float phase = uTime * aPulseParams.y + aPulseParams.x - t * 2.1 - 0.55;
        vPulse = 0.5 + 0.5 * sin(phase);

        vec3 pos = position;
        float swayAmp = t * t * 0.38;
        pos.x += sin(phase + position.z * 3.0) * swayAmp;
        pos.z += cos(phase * 0.85 + position.x * 3.0) * swayAmp;

        vec4 mvPosition = vec4(pos, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif

        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>

      varying vec3 vColor;
      varying float vTipFade;
      varying float vPulse;

      void main() {
        float fade = pow(1.0 - vTipFade, 1.35);
        float shimmer = 0.55 + 0.55 * vPulse;
        vec3 finalColor = vColor * shimmer * (0.65 + 0.55 * (1.0 - vTipFade));
        float alpha = fade * (0.42 + 0.25 * vPulse);

        gl_FragColor = vec4(finalColor, alpha);
        #include <fog_fragment>
      }
    `,
  });
}
