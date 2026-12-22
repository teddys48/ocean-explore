import * as THREE from 'three';

const MAX_PARTICLES = 320;
const PUFF_SIZE = 20;
const INK_LIFETIME_SEC = 5.0;

/**
 * Pooled, zero-allocation GPU Points system for defensive squid ink clouds.
 * 1 draw call total with a procedural soft radial dark sprite texture.
 */
export class InkCloudSystem {
  public readonly points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.PointsMaterial;
  private readonly texture: THREE.CanvasTexture;

  private readonly positions: Float32Array;
  private readonly velocities: Float32Array;
  private readonly ages: Float32Array;
  private readonly active: Uint8Array;
  private nextSlot = 0;

  constructor() {
    this.positions = new Float32Array(MAX_PARTICLES * 3);
    this.velocities = new Float32Array(MAX_PARTICLES * 3);
    this.ages = new Float32Array(MAX_PARTICLES);
    this.active = new Uint8Array(MAX_PARTICLES);

    // Park unused particles far off-screen
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.positions[i * 3 + 1] = -9999;
      this.ages[i] = INK_LIFETIME_SEC;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));

    this.texture = this.createRadialSpriteTexture();
    this.material = new THREE.PointsMaterial({
      map: this.texture,
      color: 0x050912,
      size: 2.8,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      sizeAttenuation: true,
      fog: true,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.name = 'SquidInkClouds';
    this.points.frustumCulled = false;
  }

  private createRadialSpriteTexture(): THREE.CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(6, 10, 18, 0.95)');
      grad.addColorStop(0.5, 'rgba(10, 14, 24, 0.65)');
      grad.addColorStop(1, 'rgba(10, 14, 24, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * Emits a billowy ink puff from the given world coordinates.
   * Zero heap allocations.
   */
  public emitPuff(x: number, y: number, z: number): void {
    for (let k = 0; k < PUFF_SIZE; k++) {
      const idx = this.nextSlot;
      this.nextSlot = (this.nextSlot + 1) % MAX_PARTICLES;

      const i3 = idx * 3;
      // Deterministic pseudo-random spread using slot index & sin
      const a1 = (idx * 2.399963) + k * 0.71;
      const a2 = Math.sin(idx * 12.9898 + k * 78.233) * 0.5 + 0.5;
      const speed = 0.55 + a2 * 1.15;

      this.positions[i3] = x + Math.cos(a1) * 0.35;
      this.positions[i3 + 1] = y + (a2 - 0.5) * 0.35;
      this.positions[i3 + 2] = z + Math.sin(a1) * 0.35;

      this.velocities[i3] = Math.cos(a1) * speed;
      this.velocities[i3 + 1] = (a2 - 0.45) * speed * 0.65;
      this.velocities[i3 + 2] = Math.sin(a1) * speed;

      this.ages[idx] = 0;
      this.active[idx] = 1;
    }
    (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  public update(dt: number): void {
    if (dt <= 0) return;
    let dirty = false;
    const drag = Math.max(0, 1 - dt * 0.85);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (this.active[i] === 0) continue;
      dirty = true;

      this.ages[i] += dt;
      const i3 = i * 3;
      if (this.ages[i] >= INK_LIFETIME_SEC) {
        this.active[i] = 0;
        this.positions[i3 + 1] = -9999;
        continue;
      }

      this.velocities[i3] *= drag;
      this.velocities[i3 + 1] *= drag;
      this.velocities[i3 + 2] *= drag;

      this.positions[i3] += this.velocities[i3] * dt;
      this.positions[i3 + 1] += this.velocities[i3 + 1] * dt;
      this.positions[i3 + 2] += this.velocities[i3 + 2] * dt;
    }

    if (dirty) {
      (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public shiftOrigin(dx: number, dz: number): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (this.active[i] === 0) continue;
      const i3 = i * 3;
      this.positions[i3] -= dx;
      this.positions[i3 + 2] -= dz;
    }
    (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}
