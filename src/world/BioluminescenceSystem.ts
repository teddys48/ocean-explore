import * as THREE from 'three';

const PLANKTON_COUNT = 760;
const BOX_SIZE = 54;

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * GPU-driven bioluminescent plankton field for the Twilight & Midnight zones.
 * Wraps seamlessly around the camera and flashes briefly when the diver swims past.
 */
export class BioluminescenceSystem {
  public readonly points: THREE.Points;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  private readonly uTime = { value: 0 };
  private readonly uCameraPos = { value: new THREE.Vector3() };
  private readonly uCameraSpeed = { value: 0 };

  constructor(initialCameraPos: THREE.Vector3) {
    const rng = createRng(808844);
    const positions = new Float32Array(PLANKTON_COUNT * 3);
    const seeds = new Float32Array(PLANKTON_COUNT * 2); // phase, sizeScale
    const colors = new Float32Array(PLANKTON_COUNT * 3);

    const palette = [
      new THREE.Color(0x28f2ff), // electric cyan
      new THREE.Color(0x18d4e8), // deep aqua
      new THREE.Color(0x6c8cff), // violet-blue
      new THREE.Color(0x45ffdf), // seafoam bio
    ];

    for (let i = 0; i < PLANKTON_COUNT; i++) {
      const i3 = i * 3;
      positions[i3] = (rng() - 0.5) * BOX_SIZE;
      positions[i3 + 1] = (rng() - 0.5) * BOX_SIZE;
      positions[i3 + 2] = (rng() - 0.5) * BOX_SIZE;

      seeds[i * 2] = rng() * Math.PI * 2;
      seeds[i * 2 + 1] = 0.65 + rng() * 0.95;

      const c = palette[Math.floor(rng() * palette.length)];
      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 2));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.uCameraPos.value.copy(initialCameraPos);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.uTime,
        uCameraPos: this.uCameraPos,
        uCameraSpeed: this.uCameraSpeed,
        uBoxSize: { value: BOX_SIZE },
        ...THREE.UniformsLib.fog,
      },
      vertexColors: true,
      fog: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        #include <common>
        #include <fog_pars_vertex>

        uniform float uTime;
        uniform vec3 uCameraPos;
        uniform float uCameraSpeed;
        uniform float uBoxSize;

        attribute vec2 aSeed;

        varying vec3 vColor;
        varying float vAlpha;
        varying float vIntensity;

        void main() {
          vColor = color;

          // Wrap particle positions seamlessly inside a cube centered on the camera
          vec3 offset = position;
          offset.x += sin(uTime * 0.18 + aSeed.x) * 1.4;
          offset.y += sin(uTime * 0.14 + aSeed.x * 1.7) * 0.9;
          offset.z += cos(uTime * 0.16 + aSeed.x * 0.9) * 1.4;

          vec3 rel = mod(offset - uCameraPos + uBoxSize * 0.5, uBoxSize) - uBoxSize * 0.5;
          vec3 worldPos = uCameraPos + rel;

          // Fade in smoothly from Y = -24 to Y = -40 (Twilight & Midnight zones)
          float depthMask = smoothstep(-24.0, -40.0, worldPos.y);

          // Gentle ambient pulse
          float pulse = 0.55 + 0.45 * sin(uTime * (0.9 + aSeed.y * 0.6) + aSeed.x * 6.2831);

          // Motion-reactive dinoflagellate flash within ~11m of the diver
          float distToCam = length(rel);
          float proximity = smoothstep(12.0, 2.0, distToCam);
          float speedFactor = clamp(uCameraSpeed / 9.0, 0.0, 1.0);
          float wakeFlash = proximity * speedFactor * (1.2 + 0.8 * sin(uTime * 8.0 + aSeed.x * 10.0));

          vIntensity = (0.95 + pulse * 0.65) + wakeFlash * 1.65;
          vAlpha = depthMask * clamp(0.18 + pulse * 0.35 + wakeFlash * 0.55, 0.0, 1.0);

          // Fade near the outer wrap edges so motes don't pop
          float edgeFade = 1.0 - smoothstep(uBoxSize * 0.36, uBoxSize * 0.5, max(max(abs(rel.x), abs(rel.y)), abs(rel.z)));
          vAlpha *= edgeFade;

          vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
          float size = (32.0 * aSeed.y + wakeFlash * 26.0) / max(1.0, -mvPosition.z);
          gl_PointSize = clamp(size, 1.5, 16.0);
          gl_Position = projectionMatrix * mvPosition;

          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <fog_pars_fragment>

        varying vec3 vColor;
        varying float vAlpha;
        varying float vIntensity;

        void main() {
          if (vAlpha <= 0.005) discard;
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;

          float core = smoothstep(0.5, 0.05, d);
          float glow = pow(core, 1.6);
          vec3 finalColor = vColor * vIntensity * (0.75 + glow * 0.85);

          gl_FragColor = vec4(finalColor, glow * vAlpha);
          #include <fog_fragment>
        }
      `,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.name = 'BioluminescencePlankton';
    this.points.frustumCulled = false;
  }

  public setDensityScale(scale: number): void {
    const clamped = Math.max(0.1, Math.min(1, scale));
    const activeCount = Math.max(1, Math.round(PLANKTON_COUNT * clamped));
    this.geometry.setDrawRange(0, activeCount);
  }

  public update(elapsedTime: number, cameraPos: THREE.Vector3, cameraSpeed: number): void {
    this.uTime.value = elapsedTime;
    this.uCameraPos.value.copy(cameraPos);
    this.uCameraSpeed.value = cameraSpeed;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
