import * as THREE from 'three';

const SURFACE_SIZE = 520;
const GOD_RAY_COUNT = 22;

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class WaterSurface {
  public readonly group: THREE.Group;

  private readonly surfaceGeo: THREE.PlaneGeometry;
  private readonly surfaceMat: THREE.ShaderMaterial;
  private readonly surfaceMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  private readonly rayGeo: THREE.PlaneGeometry;
  private readonly rayMat: THREE.ShaderMaterial;
  private readonly rayMesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  private godRaysEnabled = true;

  private readonly surfaceUniforms: {
    uTime: { value: number };
    uFogColor: { value: THREE.Color };
    uFogDensity: { value: number };
    uDepthMeters: { value: number };
    uWorldOffset: { value: THREE.Vector2 };
  };

  private readonly rayUniforms: {
    uTime: { value: number };
    uDepthFade: { value: number };
    uFogColor: { value: THREE.Color };
  };

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'WaterSurfaceAndRays';

    this.surfaceUniforms = {
      uTime: { value: 0 },
      uFogColor: { value: new THREE.Color('#168fb8') },
      uFogDensity: { value: 0.011 },
      uDepthMeters: { value: 12 },
      uWorldOffset: { value: new THREE.Vector2(0, 0) },
    };

    // Underside water surface at Y = 0, rotated to face -Y (downward toward camera).
    this.surfaceGeo = new THREE.PlaneGeometry(SURFACE_SIZE, SURFACE_SIZE, 1, 1);
    this.surfaceGeo.rotateX(Math.PI / 2);

    this.surfaceMat = new THREE.ShaderMaterial({
      uniforms: this.surfaceUniforms,
      side: THREE.FrontSide,
      transparent: false,
      depthWrite: true,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uDepthMeters;
        uniform vec2 uWorldOffset;
        varying vec3 vWorldPos;

        float wavePattern(vec2 p, float t) {
          float w1 = sin(p.x * 0.14 + t * 0.85) * cos(p.y * 0.12 - t * 0.65);
          float w2 = sin((p.x * 0.21 - p.y * 0.17) + t * 1.15);
          float w3 = cos((p.x * 0.33 + p.y * 0.28) - t * 0.92);
          return (w1 * 0.45 + w2 * 0.35 + w3 * 0.2) * 0.5 + 0.5;
        }

        void main() {
          vec3 toFrag = vWorldPos - cameraPosition;
          float dist = length(toFrag);
          vec3 viewDir = normalize(toFrag);

          // Snell's window: bright sunlit circle looking nearly straight up.
          float upDot = clamp(viewDir.y, 0.0, 1.0);
          float snell = smoothstep(0.46, 0.82, upDot);

          float ripple = wavePattern(vWorldPos.xz + uWorldOffset, uTime);
          vec3 deepBlue = vec3(0.03, 0.22, 0.38);
          vec3 midTurquoise = vec3(0.10, 0.56, 0.72);
          vec3 sunlitCore = vec3(0.76, 0.97, 1.0);

          vec3 waterCol = mix(deepBlue, midTurquoise, ripple * 0.6 + upDot * 0.4);
          waterCol = mix(waterCol, sunlitCore, snell * (0.68 + ripple * 0.25));

          // Fade surface brightness as diver descends deep into Twilight/Midnight.
          float depthFade = 1.0 - smoothstep(22.0, 82.0, uDepthMeters);
          waterCol *= mix(0.12, 1.0, depthFade);

          // Exponential distance fog matching active AtmosphereSystem FogExp2.
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
          vec3 finalCol = mix(waterCol, uFogColor, clamp(fogFactor, 0.0, 1.0));
          gl_FragColor = vec4(finalCol, 1.0);
        }
      `,
    });

    this.surfaceMesh = new THREE.Mesh(this.surfaceGeo, this.surfaceMat);
    this.surfaceMesh.name = 'UndersideWaterSurface';
    this.surfaceMesh.position.y = 0;
    this.group.add(this.surfaceMesh);

    // Volumetric god rays (single InstancedMesh draw call).
    this.rayUniforms = {
      uTime: { value: 0 },
      uDepthFade: { value: 1.0 },
      uFogColor: { value: new THREE.Color('#168fb8') },
    };

    this.rayGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
    const phases = new Float32Array(GOD_RAY_COUNT);

    this.rayMat = new THREE.ShaderMaterial({
      uniforms: this.rayUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute float aPhase;
        varying vec2 vUv;
        varying float vPhase;
        varying float vViewFade;
        varying float vDistFade;

        void main() {
          vUv = uv;
          vPhase = aPhase;

          vec4 localPos = vec4(position, 1.0);
          vec3 localNormal = normal;
          #ifdef USE_INSTANCING
            localPos = instanceMatrix * localPos;
            localNormal = mat3(instanceMatrix) * localNormal;
          #endif

          vec4 worldPos = modelMatrix * localPos;
          vec3 worldNormal = normalize(mat3(modelMatrix) * localNormal);
          vec3 toCam = normalize(cameraPosition - worldPos.xyz);
          vViewFade = smoothstep(0.08, 0.55, abs(dot(worldNormal, toCam)));
          float camDist = length(cameraPosition - worldPos.xyz);
          vDistFade = smoothstep(2.5, 10.0, camDist) * (1.0 - smoothstep(85.0, 145.0, camDist));

          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uDepthFade;
        uniform vec3 uFogColor;
        varying vec2 vUv;
        varying float vPhase;
        varying float vViewFade;
        varying float vDistFade;

        void main() {
          float xFade = sin(vUv.x * 3.14159265);
          xFade = xFade * xFade;

          float topFade = smoothstep(1.0, 0.84, vUv.y);
          float bottomFade = smoothstep(0.0, 0.55, vUv.y);
          float yFade = topFade * bottomFade;

          float shimmer = 0.72 + 0.28 * sin(uTime * 0.7 + vPhase + vUv.x * 5.0);
          float alpha = xFade * yFade * shimmer * vViewFade * vDistFade * uDepthFade * 0.14;
          if (alpha < 0.002) discard;

          vec3 rayColor = mix(uFogColor, vec3(0.68, 0.96, 1.0), 0.72);
          gl_FragColor = vec4(rayColor * alpha, alpha);
        }
      `,
    });

    this.rayMesh = new THREE.InstancedMesh(this.rayGeo, this.rayMat, GOD_RAY_COUNT);
    this.rayMesh.name = 'VolumetricGodRays';
    this.rayMesh.frustumCulled = false;

    const rng = createRng(994411);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < GOD_RAY_COUNT; i++) {
      const x = (rng() * 2 - 1) * 90;
      const z = (rng() * 2 - 1) * 90;
      const height = 28 + rng() * 12;
      const width = 4.5 + rng() * 6.5;

      dummy.position.set(x, -height * 0.48, z);
      dummy.rotation.set(0.14 + (rng() - 0.5) * 0.12, rng() * Math.PI, 0.12 + (rng() - 0.5) * 0.12);
      dummy.scale.set(width, height, 1);
      dummy.updateMatrix();
      this.rayMesh.setMatrixAt(i, dummy.matrix);
      phases[i] = rng() * Math.PI * 2;
    }
    this.rayMesh.instanceMatrix.needsUpdate = true;
    this.rayGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
    this.group.add(this.rayMesh);
  }

  public setGodRaysEnabled(enabled: boolean): void {
    this.godRaysEnabled = enabled;
    if (!enabled) {
      this.rayMesh.visible = false;
    }
  }

  public update(
    elapsedTime: number,
    depthMeters: number,
    fogColor: THREE.Color,
    fogDensity = 0.012,
    cameraX = 0,
    cameraZ = 0,
    worldOriginX = 0,
    worldOriginZ = 0,
  ): void {
    // Recenter water plane and god rays seamlessly to the diver's horizontal position
    this.surfaceMesh.position.x = cameraX;
    this.surfaceMesh.position.z = cameraZ;
    this.surfaceUniforms.uWorldOffset.value.set(worldOriginX, worldOriginZ);
    this.surfaceUniforms.uTime.value = elapsedTime;
    this.surfaceUniforms.uFogColor.value.copy(fogColor);
    this.surfaceUniforms.uFogDensity.value = fogDensity;
    this.surfaceUniforms.uDepthMeters.value = depthMeters;

    this.rayMesh.position.x = cameraX;
    this.rayMesh.position.z = cameraZ;
    this.rayUniforms.uTime.value = elapsedTime;
    this.rayUniforms.uFogColor.value.copy(fogColor);
    const fade = 1 - Math.max(0, Math.min(1, (depthMeters - 16) / 19));
    this.rayUniforms.uDepthFade.value = fade * fade;
    this.rayMesh.visible = this.godRaysEnabled && depthMeters < 40;
  }

  public dispose(): void {
    this.surfaceGeo.dispose();
    this.surfaceMat.dispose();
    this.rayGeo.dispose();
    this.rayMat.dispose();
    this.rayMesh.dispose();
    this.group.clear();
  }
}
