import * as THREE from 'three';
import { WORLD_SIZE, getTerrainHeight, getTerrainSlope } from '../sim/terrainMath';
import { applyUnderwaterCaustics } from '../shaders/caustics.glsl';

const SEGMENTS = 200;

export class TerrainSystem {
  public readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly causticUniforms = { uTime: { value: 0 } };

  constructor() {
    this.geometry = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, SEGMENTS, SEGMENTS);
    this.geometry.rotateX(-Math.PI / 2);

    const positions = this.geometry.attributes.position;
    const colors = new Float32Array(positions.count * 3);

    const colorSand = new THREE.Color('#c9b388');
    const colorShallowRock = new THREE.Color('#6a7b7c');
    const colorSlopeSlate = new THREE.Color('#3a4a57');
    const colorAbyssBasalt = new THREE.Color('#141c26');
    const tmpColor = new THREE.Color();

    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      const y = getTerrainHeight(x, z);
      const slope = getTerrainSlope(x, z);

      positions.setY(i, y);

      const depth = Math.max(0, -y);
      // 0 at shallow reef (~14m), 1 at deep abyss (~105m+)
      const depthT = Math.max(0, Math.min(1, (depth - 14) / 92));
      // Blend slope rockiness strongly on steeper cliff faces
      const rockT = Math.max(0, Math.min(1, (slope - 0.14) / 0.42));

      // Shallow flats: warm pale sand -> mid depth muted rock -> deep abyssal basalt
      tmpColor.copy(colorSand).lerp(colorShallowRock, Math.min(1, depthT * 1.45));
      tmpColor.lerp(colorSlopeSlate, rockT * 0.72);
      const abyssT = Math.max(0, Math.min(1, (depth - 52) / 56));
      tmpColor.lerp(colorAbyssBasalt, abyssT * abyssT);

      const cIdx = i * 3;
      colors[cIdx] = tmpColor.r;
      colors[cIdx + 1] = tmpColor.g;
      colors[cIdx + 2] = tmpColor.b;
    }

    this.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.geometry.computeVertexNormals();

    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.04,
    });
    applyUnderwaterCaustics(this.material, this.causticUniforms, {
      intensity: 0.34,
      scale: 1.0,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'SeabedTerrain';
    this.mesh.receiveShadow = false;
    this.mesh.castShadow = false;
  }

  public update(elapsedTime: number): void {
    this.causticUniforms.uTime.value = elapsedTime;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
