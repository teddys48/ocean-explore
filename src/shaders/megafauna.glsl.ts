import * as THREE from 'three';

export interface MegafaunaUniforms {
  uTime: { value: number };
  uAnglerLightDim: { value: number };
}

/**
 * Giant Oceanic Manta Ray wing undulation shader.
 * Smooth traveling wave across abs(position.x) with chordwise phase lag along position.z,
 * anchored along the centerline (x = 0).
 */
export function applyMantaSwimShader(
  material: THREE.MeshStandardMaterial,
  uniforms: MegafaunaUniforms,
): void {
  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  const tag = 'manta-swim-v1';

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uAnglerLightDim = uniforms.uAnglerLightDim;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      attribute float aCruiserPhase;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float mantaSpan = abs(transformed.x);
      float wingMask = smoothstep(0.18, 2.2, mantaSpan);
      float mantaPhase = uTime * 1.45 + aCruiserPhase - mantaSpan * 0.65 + transformed.z * 0.42;
      transformed.y += sin(mantaPhase) * 0.62 * wingMask * wingMask;
      // Gentle trailing whip tail wave
      float tailMask = clamp((-1.2 - transformed.z) / 2.2, 0.0, 1.0);
      transformed.y += sin(uTime * 1.45 + aCruiserPhase + transformed.z * 1.3) * 0.16 * tailMask;`,
    );
  };

  material.needsUpdate = true;
}

/**
 * Green Sea Turtle flipper stroke shader.
 * Rhythmic swimming sweep masked to the front pectoral flippers while keeping the carapace rigid.
 */
export function applyTurtleSwimShader(
  material: THREE.MeshStandardMaterial,
  uniforms: MegafaunaUniforms,
): void {
  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  const tag = 'turtle-swim-v1';

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uAnglerLightDim = uniforms.uAnglerLightDim;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      attribute float aCruiserPhase;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float frontFlipper = smoothstep(0.42, 1.15, abs(transformed.x)) * smoothstep(-0.3, 0.65, transformed.z);
      float stroke = sin(uTime * 1.9 + aCruiserPhase - abs(transformed.x) * 0.45);
      transformed.y += stroke * 0.34 * frontFlipper;
      transformed.z += cos(uTime * 1.9 + aCruiserPhase) * 0.11 * frontFlipper;`,
    );
  };

  material.needsUpdate = true;
}

/**
 * Grey Reef Shark S-curve swim shader.
 * Low-frequency lateral traveling sine wave along position.z (steady head, powerful tail sweep).
 */
export function applySharkSwimShader(
  material: THREE.MeshStandardMaterial,
  uniforms: MegafaunaUniforms,
): void {
  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  const tag = 'shark-swim-v1';

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uAnglerLightDim = uniforms.uAnglerLightDim;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      attribute float aCruiserPhase;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float sTail = clamp((1.0 - transformed.z) / 3.4, 0.0, 1.0);
      float sMask = mix(0.03, 1.0, sTail * sTail);
      float sWave = sin(uTime * 3.1 + aCruiserPhase + transformed.z * 1.35);
      transformed.x += sWave * 0.42 * sMask;`,
    );
  };

  material.needsUpdate = true;
}

/**
 * Firefly Squid jet pulse & HDR blinking cyan photophores (> 1.5) shader.
 */
export function applySquidBiolumShader(
  material: THREE.MeshStandardMaterial,
  uniforms: MegafaunaUniforms,
): void {
  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  const tag = 'squid-biolum-v1';

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uAnglerLightDim = uniforms.uAnglerLightDim;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      attribute float aCruiserPhase;
      varying vec3 vSquidLocal;
      varying float vSquidPhase;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vSquidLocal = transformed;
      vSquidPhase = aCruiserPhase;
      float jetPulse = sin(uTime * 2.8 + aCruiserPhase) * 0.5 + 0.5;
      float mantleMask = smoothstep(-0.15, 0.4, transformed.z);
      float radial = mix(1.0, 0.88 + 0.22 * jetPulse, mantleMask);
      transformed.xy *= radial;
      // Trailing tentacle sway
      float armMask = clamp((-0.1 - transformed.z) / 0.8, 0.0, 1.0);
      transformed.x += sin(uTime * 3.4 + aCruiserPhase + transformed.z * 5.0) * 0.08 * armMask;
      transformed.y += cos(uTime * 2.6 + aCruiserPhase + transformed.z * 4.2) * 0.07 * armMask;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      varying vec3 vSquidLocal;
      varying float vSquidPhase;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float blink = 0.55 + 0.45 * sin(uTime * 4.2 + vSquidPhase * 3.0 + vSquidLocal.z * 8.0);
      float spotGrid = sin(vSquidLocal.z * 26.0) * sin(vSquidLocal.x * 28.0 + vSquidLocal.y * 22.0);
      float photophore = smoothstep(0.62, 0.92, spotGrid);
      float tipGlow = smoothstep(-0.45, -0.78, vSquidLocal.z);
      float glowMask = max(photophore * blink, tipGlow * (0.7 + 0.3 * blink));
      totalEmissiveRadiance += vec3(0.18, 1.35, 1.95) * glowMask * 1.15;`,
    );
  };

  material.needsUpdate = true;
}

/**
 * Humpback Anglerfish shader with subtle tail/fin sway and high-HDR esca lure (> 2.2)
 * masked by a vertex attribute `aEscaMask` (0 = body, 1 = glowing lure bulb).
 */
export function applyAnglerfishShader(
  material: THREE.MeshStandardMaterial,
  uniforms: MegafaunaUniforms,
): void {
  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  const tag = 'anglerfish-esca-v1';

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uAnglerLightDim = uniforms.uAnglerLightDim;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      attribute float aCruiserPhase;
      attribute float aEscaMask;
      varying float vEscaMask;
      varying float vAnglerPhase;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vEscaMask = aEscaMask;
      vAnglerPhase = aCruiserPhase;
      // Gentle lure bob
      if (aEscaMask > 0.5) {
        transformed.x += sin(uTime * 1.9 + aCruiserPhase) * 0.05;
        transformed.y += cos(uTime * 2.4 + aCruiserPhase) * 0.04;
      } else {
        float tailMask = clamp((-0.25 - transformed.z) / 0.95, 0.0, 1.0);
        transformed.x += sin(uTime * 2.2 + aCruiserPhase + transformed.z * 2.5) * 0.14 * tailMask;
      }`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      uniform float uAnglerLightDim;
      varying float vEscaMask;
      varying float vAnglerPhase;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float lurePulse = 0.85 + 0.15 * sin(uTime * 3.1 + vAnglerPhase * 2.0);
      totalEmissiveRadiance += vec3(1.55, 2.55, 2.25) * vEscaMask * lurePulse * uAnglerLightDim;`,
    );
  };

  material.needsUpdate = true;
}

/**
 * Giant Siphonophore custom ShaderMaterial.
 * Translucent, additive, double-sided ribbon with traveling cyan/magenta HDR bioluminescent pulses.
 */
export function createSiphonophoreMaterial(uniforms: MegafaunaUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      fogColor: { value: new THREE.Color(0x01040a) },
      fogDensity: { value: 0.025 },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      uniform float uTime;
      attribute float aCruiserPhase;
      varying vec2 vUv;
      varying float vPhase;

      void main() {
        vUv = uv;
        vPhase = aCruiserPhase;
        vec3 transformed = position;

        // Slow sinuous ribbon undulation in abyssal current
        float s = uv.x;
        transformed.x += sin(uTime * 0.85 + aCruiserPhase + s * 6.5) * (0.28 + s * 0.45);
        transformed.y += cos(uTime * 0.65 + aCruiserPhase * 1.3 + s * 5.2) * (0.18 + s * 0.25);

        vec4 mvPosition = vec4(transformed, 1.0);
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
      uniform float uTime;
      varying vec2 vUv;
      varying float vPhase;

      void main() {
        // Core bright spine fading softly to ribbon edges
        float across = abs(vUv.y - 0.5) * 2.0;
        float core = pow(max(0.0, 1.0 - across), 2.2);

        // Taper at head and tail ends
        float endFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

        // Traveling HDR cyan & magenta bioluminescent pulses
        float wave1 = sin(vUv.x * 16.0 - uTime * 2.6 + vPhase) * 0.5 + 0.5;
        float wave2 = sin(vUv.x * 9.0 - uTime * 1.7 + vPhase * 2.1 + 1.8) * 0.5 + 0.5;
        vec3 cyan = vec3(0.25, 1.55, 2.25);
        vec3 magenta = vec3(1.85, 0.35, 1.65);
        vec3 col = mix(cyan, magenta, wave2 * 0.72) * (0.45 + 1.25 * pow(wave1, 2.4));

        // Segmented zooid beads along length
        float beads = 0.72 + 0.28 * sin(vUv.x * 65.0);
        float alpha = core * endFade * beads * (0.55 + 0.45 * wave1);

        gl_FragColor = vec4(col * core * endFade * beads, alpha);
        #include <fog_fragment>
      }
    `,
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Humpback Whale low-frequency vertical pitch wave shader.
 */
export function applyWhaleSwimShader(
  material: THREE.MeshStandardMaterial,
  uniforms: MegafaunaUniforms,
): void {
  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  const tag = 'whale-swim-v3';

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      attribute float aCruiserPhase;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      // Gentle vertical body/tail swim wave (keeps torso clean without shearing)
      float whaleTail = clamp((0.5 - transformed.z) / 8.75, 0.0, 1.0);
      float whaleWave = sin(uTime * 0.92 + aCruiserPhase + transformed.z * 0.24);
      transformed.y += whaleWave * 0.78 * whaleTail * whaleTail;
      // Subtle pectoral fin-tip glide only on outer tips (never bends the main torso)
      float pecTip = smoothstep(1.65, 2.65, abs(transformed.x));
      float pecZone = smoothstep(-2.0, 0.5, transformed.z) * (1.0 - smoothstep(2.5, 4.5, transformed.z));
      transformed.y += sin(uTime * 0.92 + aCruiserPhase - 0.75) * 0.22 * pecTip * pecZone;`,
    );
  };

  material.needsUpdate = true;
}

/**
 * Giant Oarfish sinusoidal ribbon undulation shader.
 */
export function applyOarfishSwimShader(
  material: THREE.MeshStandardMaterial,
  uniforms: MegafaunaUniforms,
): void {
  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  const tag = 'oarfish-swim-v1';

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      attribute float aCruiserPhase;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float oarMask = clamp((4.5 - transformed.z) / 9.5, 0.0, 1.0);
      float oarWave = sin(uTime * 2.1 + aCruiserPhase + transformed.z * 0.85);
      transformed.x += oarWave * 0.52 * mix(0.15, 1.0, oarMask);`,
    );
  };

  material.needsUpdate = true;
}

/**
 * Giant Squid mantle jet pulse + sweeping tentacle wave + faint HDR bioluminescent shimmer.
 */
export function applyGiantSquidShader(
  material: THREE.MeshStandardMaterial,
  uniforms: MegafaunaUniforms,
): void {
  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  const tag = 'giant-squid-v1';

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      attribute float aCruiserPhase;
      varying float vGsPhase;
      varying vec3 vGsLocal;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vGsPhase = aCruiserPhase;
      vGsLocal = transformed;
      float tentacleMask = clamp((-0.2 - transformed.z) / 4.8, 0.0, 1.0);
      transformed.x += sin(uTime * 2.2 + aCruiserPhase + transformed.z * 1.1) * 0.42 * tentacleMask;
      transformed.y += cos(uTime * 1.8 + aCruiserPhase + transformed.z * 0.9) * 0.34 * tentacleMask;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      varying float vGsPhase;
      varying vec3 vGsLocal;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float shimmer = 0.5 + 0.5 * sin(uTime * 2.4 + vGsPhase + vGsLocal.z * 1.8);
      totalEmissiveRadiance += vec3(0.45, 0.14, 0.92) * shimmer * 0.85;`,
    );
  };

  material.needsUpdate = true;
}

/**
 * Dumbo Octopus flapping ear-fin vertex animation shader.
 */
export function applyDumboOctopusShader(
  material: THREE.MeshStandardMaterial,
  uniforms: MegafaunaUniforms,
): void {
  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  const tag = 'dumbo-octopus-v1';

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      attribute float aCruiserPhase;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float earMask = smoothstep(0.32, 0.85, abs(transformed.x)) * smoothstep(-0.2, 0.3, transformed.y);
      transformed.y += sin(uTime * 2.8 + aCruiserPhase) * 0.24 * earMask;`,
    );
  };

  material.needsUpdate = true;
}

/**
 * Scalloped Hammerhead Shark S-curve GPU swim shader.
 * Keeps the T-shaped cephalofoil head steady while sweeping the tail side-to-side.
 */
export function applyHammerheadSwimShader(
  material: THREE.MeshStandardMaterial,
  uniforms: MegafaunaUniforms,
): void {
  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  const tag = 'hammerhead-swim-v1';

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      attribute float aCruiserPhase;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float hTail = clamp((1.35 - transformed.z) / 3.8, 0.0, 1.0);
      float hMask = mix(0.02, 1.0, hTail * hTail);
      float hWave = sin(uTime * 2.85 + aCruiserPhase + transformed.z * 1.15);
      transformed.x += hWave * 0.48 * hMask;`,
    );
  };

  material.needsUpdate = true;
}

/**
 * Ocean Sunfish (Mola mola) tall dorsal/anal fin sculling vertex shader.
 */
export function applySunfishSwimShader(
  material: THREE.MeshStandardMaterial,
  uniforms: MegafaunaUniforms,
): void {
  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  const tag = 'sunfish-swim-v1';

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      attribute float aCruiserPhase;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float finMask = smoothstep(0.65, 2.0, abs(transformed.y));
      float scull = sin(uTime * 1.65 + aCruiserPhase + transformed.z * 0.9);
      transformed.x += scull * 0.42 * finMask;
      // Gentle body roll
      transformed.x += sin(uTime * 0.75 + aCruiserPhase) * 0.06 * transformed.y;`,
    );
  };

  material.needsUpdate = true;
}

/**
 * Vampire Squid ear-fin flap + undulating cloak + defensive HDR cyan photophore flare.
 */
export function applyVampireSquidShader(
  material: THREE.MeshStandardMaterial,
  uniforms: MegafaunaUniforms,
): void {
  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  const tag = 'vampire-squid-v1';

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return base ? `${base}|${tag}` : tag;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      attribute float aCruiserPhase;
      attribute float aFlare;
      varying float vVsFlare;
      varying float vVsPhase;
      varying vec3 vVsLocal;`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vVsFlare = aFlare;
      vVsPhase = aCruiserPhase;
      vVsLocal = transformed;
      // Ear-like fins flap gently
      float earMask = smoothstep(0.45, 1.05, abs(transformed.x)) * smoothstep(0.05, 0.55, transformed.z);
      transformed.y += sin(uTime * 2.5 + aCruiserPhase) * 0.22 * earMask;
      // Webbed cloak breathing undulation
      float cloakMask = clamp((0.1 - transformed.z) / 1.4, 0.0, 1.0);
      float breathe = 1.0 + sin(uTime * 1.6 + aCruiserPhase + transformed.z * 2.0) * 0.14 * cloakMask;
      transformed.xy *= mix(1.0, breathe, cloakMask);`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;
      varying float vVsFlare;
      varying float vVsPhase;
      varying vec3 vVsLocal;`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float tipMask = smoothstep(-0.35, -1.15, vVsLocal.z);
      float basePulse = 0.28 + 0.18 * sin(uTime * 3.0 + vVsPhase);
      float flareGlow = basePulse + vVsFlare * 2.6;
      totalEmissiveRadiance += vec3(0.18, 1.45, 2.25) * tipMask * flareGlow;`,
    );
  };

  material.needsUpdate = true;
}
