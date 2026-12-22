import * as THREE from 'three';

const PARTICLE_COUNT = 1500;
const BOX_SIZE = 50;
const HALF_BOX = BOX_SIZE * 0.5;

function createSoftParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const center = size * 0.5;
    const gradient = ctx.createRadialGradient(center, center, 0, center, center, center);
    gradient.addColorStop(0, 'rgba(225, 244, 255, 1.0)');
    gradient.addColorStop(0.35, 'rgba(195, 232, 248, 0.55)');
    gradient.addColorStop(1, 'rgba(160, 215, 240, 0.0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export class MarineSnow {
  public readonly points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.PointsMaterial;
  private readonly texture: THREE.CanvasTexture;
  private readonly positions: Float32Array;
  private readonly driftSpeeds: Float32Array;
  private readonly driftPhases: Float32Array;
  private activeCount = PARTICLE_COUNT;
  private elapsedTime = 0;

  constructor(initialCenter: THREE.Vector3) {
    this.positions = new Float32Array(PARTICLE_COUNT * 3);
    this.driftSpeeds = new Float32Array(PARTICLE_COUNT);
    this.driftPhases = new Float32Array(PARTICLE_COUNT);

    // Deterministic LCG so marine snow is stable across reloads
    let seed = 133742;
    const nextRand = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const idx = i * 3;
      this.positions[idx] = initialCenter.x + (nextRand() - 0.5) * BOX_SIZE;
      this.positions[idx + 1] = initialCenter.y + (nextRand() - 0.5) * BOX_SIZE;
      this.positions[idx + 2] = initialCenter.z + (nextRand() - 0.5) * BOX_SIZE;
      this.driftSpeeds[i] = 0.25 + nextRand() * 0.55;
      this.driftPhases[i] = nextRand() * Math.PI * 2;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));

    this.texture = createSoftParticleTexture();
    this.material = new THREE.PointsMaterial({
      map: this.texture,
      size: 0.22,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.NormalBlending,
      color: new THREE.Color('#ccecff'),
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.name = 'MarineSnow';
    this.points.frustumCulled = false;
  }

  public setDensityScale(scale: number): void {
    const clamped = Math.max(0.1, Math.min(1, scale));
    this.activeCount = Math.max(1, Math.round(PARTICLE_COUNT * clamped));
    this.geometry.setDrawRange(0, this.activeCount);
  }

  public update(dt: number, cameraPos: THREE.Vector3, opacity: number): void {
    this.elapsedTime += dt;
    this.material.opacity = opacity;

    const pos = this.positions;
    const cx = cameraPos.x;
    const cy = cameraPos.y;
    const cz = cameraPos.z;
    const t = this.elapsedTime;
    const count = this.activeCount;

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      const phase = this.driftPhases[i];

      let x = pos[idx] + Math.sin(t * 0.35 + phase) * 0.08 * dt;
      let y = pos[idx + 1] - this.driftSpeeds[i] * dt;
      let z = pos[idx + 2] + Math.cos(t * 0.28 + phase) * 0.08 * dt;

      // Wrap seamlessly inside camera-centered bounding box
      if (x - cx > HALF_BOX) x -= BOX_SIZE;
      else if (x - cx < -HALF_BOX) x += BOX_SIZE;

      if (y - cy > HALF_BOX) y -= BOX_SIZE;
      else if (y - cy < -HALF_BOX) y += BOX_SIZE;

      if (z - cz > HALF_BOX) z -= BOX_SIZE;
      else if (z - cz < -HALF_BOX) z += BOX_SIZE;

      pos[idx] = x;
      pos[idx + 1] = y;
      pos[idx + 2] = z;
    }

    const attr = this.geometry.attributes.position as THREE.BufferAttribute;
    attr.needsUpdate = true;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}
