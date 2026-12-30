import * as THREE from 'three';
import { getTerrainHeight } from '../sim/terrainMath';
import { applySonarPulse, type SonarPulseUniforms } from '../shaders/sonar.glsl';
import type { AssetLoader } from '../engine/AssetLoader';

/**
 * Merges an array of BufferGeometries with vertex colors into a single non-indexed BufferGeometry.
 */
function mergeColoredParts(
  parts: Array<{ geometry: THREE.BufferGeometry; colorHex: number }>,
): THREE.BufferGeometry {
  const nonIndexed = parts.map((p) => ({
    geo: p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone(),
    color: new THREE.Color(p.colorHex),
  }));

  let totalVerts = 0;
  for (let i = 0; i < nonIndexed.length; i++) {
    totalVerts += nonIndexed[i].geo.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  let offset = 0;

  for (let i = 0; i < nonIndexed.length; i++) {
    const { geo, color } = nonIndexed[i];
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const count = geo.attributes.position.count;
    positions.set(geo.attributes.position.array as Float32Array, offset * 3);
    normals.set(geo.attributes.normal.array as Float32Array, offset * 3);
    for (let v = 0; v < count; v++) {
      const idx = (offset + v) * 3;
      colors[idx] = color.r;
      colors[idx + 1] = color.g;
      colors[idx + 2] = color.b;
    }
    offset += count;
    geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Deep-sea Points of Interest: procedural Whale Fall ecosystem merged into 1 draw call.
 * Anchored in a deep abyssal trench basin (Y < -130).
 */
export class PointsOfInterest {
  public readonly group = new THREE.Group();
  private readonly whaleFallObject: THREE.Object3D;
  private readonly geometry: THREE.BufferGeometry | null;
  private readonly material: THREE.MeshStandardMaterial | null;

  constructor(sonarUniforms: SonarPulseUniforms, assetLoader?: AssetLoader) {
    this.group.name = 'PointsOfInterest';

    // Find a deterministic deep basin spot (Y < -130)
    let wx = 0;
    let wz = -220;
    let wy = getTerrainHeight(wx, wz);
    if (wy > -130) {
      // Search outward along -Z to guarantee a deep abyssal basin anchor
      for (let z = -220; z >= -620; z -= 40) {
        const h = getTerrainHeight(wx, z);
        if (h < wy) {
          wy = h;
          wz = z;
        }
        if (wy < -135) break;
      }
    }

    const overrideGroup = assetLoader?.createLandmarkGroup('whale_fall', {
      sonarUniforms,
      isShallow: false,
    }) ?? null;

    if (overrideGroup) {
      this.geometry = null;
      this.material = null;
      overrideGroup.name = 'WhaleFallEcosystemGLB';
      overrideGroup.position.set(wx, wy, wz);
      overrideGroup.rotation.y = 0.42;
      this.whaleFallObject = overrideGroup;
      this.group.add(overrideGroup);
    } else {
      this.geometry = this.buildWhaleFallGeometry();
      this.material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.82,
        metalness: 0.05,
      });
      applySonarPulse(this.material, sonarUniforms);

      const mesh = new THREE.Mesh(this.geometry, this.material);
      mesh.name = 'WhaleFallEcosystem';
      mesh.position.set(wx, wy + 0.35, wz);
      mesh.rotation.y = 0.42;
      this.whaleFallObject = mesh;
      this.group.add(mesh);
    }
  }

  private buildWhaleFallGeometry(): THREE.BufferGeometry {
    const parts: Array<{ geometry: THREE.BufferGeometry; colorHex: number }> = [];
    const BONE_HEX = 0xd6cfc2;
    const BONE_DARK = 0xb9b0a1;
    const WORM_HEX = 0xd94e67;

    // Articulated skull (+Z)
    const skull = new THREE.SphereGeometry(1.4, 12, 8);
    skull.scale(1.1, 0.55, 2.3);
    skull.translate(0, 0.65, 6.2);
    parts.push({ geometry: skull, colorHex: BONE_HEX });

    // Lower jawbones splayed out
    for (const side of [-1, 1]) {
      const jaw = new THREE.CylinderGeometry(0.18, 0.28, 5.2, 6);
      jaw.rotateX(Math.PI * 0.5);
      jaw.rotateY(side * -0.22);
      jaw.translate(side * 0.85, 0.28, 6.8);
      parts.push({ geometry: jaw, colorHex: BONE_DARK });
    }

    // Articulated spine vertebrae (14 segments along Z)
    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      const z = 4.2 - t * 12.2;
      const radius = 0.52 - t * 0.28;
      const archY = 0.55 + Math.sin(t * Math.PI) * 0.45;
      const vertebra = new THREE.CylinderGeometry(radius, radius * 1.05, 0.55, 7);
      vertebra.rotateX(Math.PI * 0.5);
      vertebra.translate(Math.sin(t * 2.2) * 0.25, archY, z);
      parts.push({ geometry: vertebra, colorHex: i % 2 === 0 ? BONE_HEX : BONE_DARK });

      // Dorsal neural spine
      const spine = new THREE.BoxGeometry(0.12, 0.65 - t * 0.35, 0.22);
      spine.translate(Math.sin(t * 2.2) * 0.25, archY + 0.48, z);
      parts.push({ geometry: spine, colorHex: BONE_HEX });
    }

    // Curved ribcage pairs (8 pairs)
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const z = 3.4 - t * 5.8;
      const span = 2.6 - Math.abs(t - 0.35) * 1.8;
      const height = 2.1 - Math.abs(t - 0.35) * 1.1;
      for (const side of [-1, 1]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.25, 0.9, z),
          new THREE.Vector3(side * span * 0.72, height * 0.85, z - 0.15),
          new THREE.Vector3(side * span, 0.45, z - 0.3),
        ]);
        const rib = new THREE.TubeGeometry(curve, 8, 0.13, 5, false);
        parts.push({ geometry: rib, colorHex: BONE_HEX });
      }
    }

    // Osedax bone-eating worm clusters along spine/ribs
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const side = i % 2 === 0 ? 1 : -1;
      const worm = new THREE.ConeGeometry(0.09, 0.48, 5);
      worm.rotateZ(side * 0.32);
      worm.translate(side * (0.4 + (i % 3) * 0.55), 0.35 + (i % 2) * 0.3, 3.8 - t * 9.0);
      parts.push({ geometry: worm, colorHex: WORM_HEX });
    }

    const merged = mergeColoredParts(parts);
    parts.forEach((p) => p.geometry.dispose());
    return merged;
  }

  public shiftOrigin(dx: number, dz: number): void {
    this.whaleFallObject.position.x -= dx;
    this.whaleFallObject.position.z -= dz;
  }

  public getInspectableTargets(): Array<{ object: THREE.Object3D; speciesKey: 'whaleFall' }> {
    return [{ object: this.whaleFallObject, speciesKey: 'whaleFall' }];
  }

  public dispose(): void {
    if (this.geometry) this.geometry.dispose();
    if (this.material) this.material.dispose();
    this.group.clear();
  }
}
