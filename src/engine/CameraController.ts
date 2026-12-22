import * as THREE from 'three';
import { PLAYABLE_BOUND, getTerrainHeight } from '../sim/terrainMath';

const MAX_PITCH = THREE.MathUtils.degToRad(85);
const CEILING_Y = -1.5;
const FLOOR_CLEARANCE = 2.2;
const MOVE_ACCEL = 38;
const WATER_DRAG = 4.2;
const MAX_SPEED = 20;
const LOOK_SENSITIVITY_LOCKED = 0.0022;
const LOOK_SENSITIVITY_DRAG = 0.0042;

// Scenic Sunlight Zone overlook facing north (-Z) toward the continental drop-off
export const SPAWN_POSITION = Object.freeze({ x: 0, y: -11.5, z: 54 });
export const SPAWN_YAW = 0; // looking toward -Z
export const SPAWN_PITCH = THREE.MathUtils.degToRad(-18);

export class CameraController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;
  private readonly onPointerLockChange?: (locked: boolean) => void;

  private readonly velocity = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly wishDir = new THREE.Vector3();
  private readonly worldUp = new THREE.Vector3(0, 1, 0);
  private readonly lightTargetPos = new THREE.Vector3();
  private readonly desiredTargetPos = new THREE.Vector3();

  private readonly flashlight: THREE.SpotLight;
  private readonly flashlightTarget: THREE.Object3D;
  private flashlightOn = false;

  private yaw = SPAWN_YAW;
  private pitch = SPAWN_PITCH;

  private readonly keys = new Set<string>();
  private inputEnabled = true;
  private pointerLocked = false;
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private readonly handleKeyDownBound: (e: KeyboardEvent) => void;
  private readonly handleKeyUpBound: (e: KeyboardEvent) => void;
  private readonly handleBlurBound: () => void;
  private readonly handlePointerDownBound: (e: PointerEvent) => void;
  private readonly handlePointerMoveBound: (e: PointerEvent) => void;
  private readonly handlePointerUpBound: () => void;
  private readonly handlePointerLockChangeBound: () => void;
  private readonly handleClickBound: () => void;

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    onPointerLockChange?: (locked: boolean) => void,
  ) {
    this.camera = camera;
    this.domElement = domElement;
    this.onPointerLockChange = onPointerLockChange;

    this.flashlight = new THREE.SpotLight(0xfff1d6, 0, 52, Math.PI * 0.24, 0.62, 1.55);
    this.flashlight.castShadow = false;
    this.flashlightTarget = new THREE.Object3D();
    this.flashlight.target = this.flashlightTarget;

    this.camera.rotation.order = 'YXZ';
    this.reset();

    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handleKeyUpBound = this.handleKeyUp.bind(this);
    this.handleBlurBound = this.handleBlur.bind(this);
    this.handlePointerDownBound = this.handlePointerDown.bind(this);
    this.handlePointerMoveBound = this.handlePointerMove.bind(this);
    this.handlePointerUpBound = this.handlePointerUp.bind(this);
    this.handlePointerLockChangeBound = this.handlePointerLockChange.bind(this);
    this.handleClickBound = this.handleClick.bind(this);

    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    domElement.addEventListener('pointerdown', this.handlePointerDownBound);
    window.addEventListener('pointermove', this.handlePointerMoveBound);
    window.addEventListener('pointerup', this.handlePointerUpBound);
    document.addEventListener('pointerlockchange', this.handlePointerLockChangeBound);
    domElement.addEventListener('click', this.handleClickBound);
  }

  public get isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public setInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.dragging = false;
    }
  }

  public get isFlashlightOn(): boolean {
    return this.flashlightOn;
  }

  public get speed(): number {
    return this.velocity.length();
  }

  public get headingDeg(): number {
    const deg = THREE.MathUtils.radToDeg(-this.yaw) % 360;
    return deg < 0 ? deg + 360 : deg;
  }

  public attachFlashlight(scene: THREE.Scene): void {
    scene.add(this.flashlight);
    scene.add(this.flashlightTarget);
  }

  public setFlashlight(on: boolean): void {
    this.flashlightOn = on;
    this.flashlight.intensity = on ? 65 : 0;
  }

  public toggleFlashlight(): boolean {
    this.setFlashlight(!this.flashlightOn);
    return this.flashlightOn;
  }

  public reset(): void {
    this.camera.position.set(SPAWN_POSITION.x, SPAWN_POSITION.y, SPAWN_POSITION.z);
    this.yaw = SPAWN_YAW;
    this.pitch = SPAWN_PITCH;
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.velocity.set(0, 0, 0);
    this.keys.clear();
    this.camera.getWorldDirection(this.forward);
    this.lightTargetPos.copy(this.camera.position).addScaledVector(this.forward, 18);
    this.flashlight.position.copy(this.camera.position);
    this.flashlightTarget.position.copy(this.lightTargetPos);
  }

  public update(dt: number): void {
    this.camera.getWorldDirection(this.forward);
    this.right.crossVectors(this.forward, this.worldUp);
    if (this.right.lengthSq() > 0.0001) {
      this.right.normalize();
    } else {
      this.right.set(1, 0, 0);
    }

    this.wishDir.set(0, 0, 0);
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.wishDir.add(this.forward);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.wishDir.sub(this.forward);
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.wishDir.add(this.right);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.wishDir.sub(this.right);
    if (this.keys.has('Space') || this.keys.has('KeyE')) this.wishDir.y += 1;
    if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyQ')) {
      this.wishDir.y -= 1;
    }

    if (this.wishDir.lengthSq() > 0) {
      this.wishDir.normalize();
      this.velocity.addScaledVector(this.wishDir, MOVE_ACCEL * dt);
    }

    // Exponential underwater drag
    const damping = Math.exp(-WATER_DRAG * dt);
    this.velocity.multiplyScalar(damping);

    const speedSq = this.velocity.lengthSq();
    if (speedSq > MAX_SPEED * MAX_SPEED) {
      this.velocity.multiplyScalar(MAX_SPEED / Math.sqrt(speedSq));
    }

    this.camera.position.addScaledVector(this.velocity, dt);

    // Soft horizontal world bounds
    if (this.camera.position.x > PLAYABLE_BOUND) {
      this.camera.position.x = PLAYABLE_BOUND;
      this.velocity.x = Math.min(0, this.velocity.x);
    } else if (this.camera.position.x < -PLAYABLE_BOUND) {
      this.camera.position.x = -PLAYABLE_BOUND;
      this.velocity.x = Math.max(0, this.velocity.x);
    }

    if (this.camera.position.z > PLAYABLE_BOUND) {
      this.camera.position.z = PLAYABLE_BOUND;
      this.velocity.z = Math.min(0, this.velocity.z);
    } else if (this.camera.position.z < -PLAYABLE_BOUND) {
      this.camera.position.z = -PLAYABLE_BOUND;
      this.velocity.z = Math.max(0, this.velocity.z);
    }

    // Water surface ceiling
    if (this.camera.position.y > CEILING_Y) {
      this.camera.position.y = CEILING_Y;
      if (this.velocity.y > 0) this.velocity.y = 0;
    }

    // Seabed floor clearance
    const floorY = getTerrainHeight(this.camera.position.x, this.camera.position.z) + FLOOR_CLEARANCE;
    if (this.camera.position.y < floorY) {
      this.camera.position.y = floorY;
      if (this.velocity.y < 0) this.velocity.y = 0;
    }

    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

    // Update handheld dive flashlight with subtle underwater rotational lag
    this.camera.getWorldDirection(this.forward);
    this.flashlight.position.copy(this.camera.position).addScaledVector(this.right, 0.35);
    this.flashlight.position.y -= 0.25;
    this.desiredTargetPos.copy(this.camera.position).addScaledVector(this.forward, 18);
    const lag = 1 - Math.exp(-9.5 * dt);
    this.lightTargetPos.lerp(this.desiredTargetPos, lag);
    this.flashlightTarget.position.copy(this.lightTargetPos);
  }

  private applyLookDelta(dx: number, dy: number, sensitivity: number): void {
    this.yaw -= dx * sensitivity;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sensitivity, -MAX_PITCH, MAX_PITCH);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (!this.inputEnabled) return;
    if (e.code === 'Space') {
      e.preventDefault();
    }
    this.keys.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleBlur(): void {
    this.keys.clear();
    this.dragging = false;
  }

  private handleClick(): void {
    if (!this.inputEnabled) return;
    if (!this.pointerLocked && document.pointerLockElement !== this.domElement) {
      try {
        const result = this.domElement.requestPointerLock?.() as Promise<void> | undefined;
        if (result && typeof result.catch === 'function') {
          result.catch(() => {
            // Pointer lock can be denied in embedded/headless contexts; drag fallback stays active.
          });
        }
      } catch {
        // Ignore synchronous security errors; drag fallback stays active.
      }
    }
  }

  private handlePointerDown(e: PointerEvent): void {
    if (!this.inputEnabled || e.button !== 0 || this.pointerLocked) return;
    this.dragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.inputEnabled) return;
    if (this.pointerLocked) {
      this.applyLookDelta(e.movementX, e.movementY, LOOK_SENSITIVITY_LOCKED);
      return;
    }
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.applyLookDelta(dx, dy, LOOK_SENSITIVITY_DRAG);
  }

  private handlePointerUp(): void {
    this.dragging = false;
  }

  private handlePointerLockChange(): void {
    this.pointerLocked = document.pointerLockElement === this.domElement;
    if (this.pointerLocked) {
      this.dragging = false;
    }
    this.onPointerLockChange?.(this.pointerLocked);
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    this.domElement.removeEventListener('pointerdown', this.handlePointerDownBound);
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    window.removeEventListener('pointerup', this.handlePointerUpBound);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChangeBound);
    this.domElement.removeEventListener('click', this.handleClickBound);
    this.flashlight.dispose();
    this.keys.clear();
  }
}
