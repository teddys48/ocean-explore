import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { applySonarPulse, type SonarPulseUniforms } from '../shaders/sonar.glsl';
import type { ActiveRareState, RareSpeciesId } from '../sim/rareEncounters';
import type { AnimatedHeroHandle, AssetLoader } from '../engine/AssetLoader';

const _lookTarget = new THREE.Vector3();

function buildWhaleSharkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const body = new THREE.SphereGeometry(1.15, 18, 12);
  body.scale(1.05, 0.72, 4.9);
  parts.push(body);

  const dorsal = new THREE.ConeGeometry(0.45, 1.55, 4);
  dorsal.scale(0.22, 1.0, 1.4);
  dorsal.rotateX(-0.28);
  dorsal.translate(0, 1.05, -0.35);
  parts.push(dorsal);

  for (const side of [-1, 1]) {
    const pec = new THREE.ConeGeometry(0.38, 2.35, 4);
    pec.scale(0.2, 1.0, 1.35);
    pec.rotateZ(side * -1.32);
    pec.rotateY(side * -0.28);
    pec.translate(side * 1.42, -0.24, 0.95);
    parts.push(pec);
  }

  const tail = new THREE.ConeGeometry(0.42, 2.4, 4);
  tail.scale(0.2, 1.0, 1.25);
  tail.rotateX(-Math.PI * 0.6);
  tail.translate(0, 0.55, -5.1);
  parts.push(tail);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to build Whale Shark geometry');
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

function buildCoelacanthGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const body = new THREE.SphereGeometry(0.55, 14, 10);
  body.scale(0.58, 0.85, 2.25);
  parts.push(body);

  // Distinctive lobed fins
  for (const side of [-1, 1]) {
    const lobe = new THREE.SphereGeometry(0.24, 8, 6);
    lobe.scale(1.6, 0.35, 0.72);
    lobe.translate(side * 0.48, -0.18, 0.25);
    parts.push(lobe);
  }

  const dorsal = new THREE.ConeGeometry(0.24, 0.68, 4);
  dorsal.scale(0.25, 1.0, 1.2);
  dorsal.translate(0, 0.58, 0.05);
  parts.push(dorsal);

  const tail = new THREE.BoxGeometry(0.14, 0.95, 0.62);
  tail.translate(0, 0, -1.25);
  parts.push(tail);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to build Coelacanth geometry');
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

function buildPhantomJellyfishGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const bell = new THREE.SphereGeometry(1.9, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
  bell.scale(1.0, 0.68, 1.0);
  parts.push(bell);

  // 4 long ribbon-like oral arms
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + 0.4;
    const arm = new THREE.PlaneGeometry(0.65, 10.5, 2, 16);
    arm.translate(Math.cos(angle) * 0.72, -5.2, Math.sin(angle) * 0.72);
    arm.rotateY(angle);
    parts.push(arm);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to build Giant Phantom Jellyfish geometry');
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

function buildWhale52HzGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const body = new THREE.SphereGeometry(1.45, 20, 12);
  body.scale(0.95, 0.82, 5.2);
  parts.push(body);

  for (const side of [-1, 1]) {
    const pec = new THREE.SphereGeometry(0.45, 10, 6);
    pec.scale(3.6, 0.18, 0.78);
    pec.rotateY(side * -0.32);
    pec.translate(side * 2.1, -0.35, 1.45);
    parts.push(pec);
  }

  const fluke = new THREE.BoxGeometry(4.4, 0.22, 1.45);
  fluke.translate(0, 0.08, -7.2);
  parts.push(fluke);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to build 52-Hz Whale geometry');
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

export class RareCreaturesSystem {
  public readonly group = new THREE.Group();
  private readonly objects = new Map<RareSpeciesId, THREE.Object3D>();
  private readonly heroHandles = new Map<RareSpeciesId, AnimatedHeroHandle>();
  private readonly materials: THREE.Material[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly uTime = { value: 0 };

  constructor(sonarUniforms?: SonarPulseUniforms, assetLoader?: AssetLoader) {
    this.group.name = 'RareCreaturesSystem';

    // 1. Whale Shark (starry spotted pattern)
    const wsGeo = buildWhaleSharkGeometry();
    const wsMat = new THREE.MeshStandardMaterial({
      color: 0x2c4254,
      roughness: 0.52,
      metalness: 0.12,
    });
    wsMat.customProgramCacheKey = () => 'rare-whale-shark-v1';
    wsMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.uTime;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vWsLocal;`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWsLocal = transformed;
        float tail = clamp((1.5 - transformed.z) / 7.5, 0.0, 1.0);
        transformed.x += sin(uTime * 1.1 + transformed.z * 0.45) * 0.95 * tail * tail;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWsLocal;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float spots = smoothstep(0.72, 0.92, sin(vWsLocal.x * 8.0) * sin(vWsLocal.z * 7.0));
        float dorsalMask = smoothstep(-0.1, 0.35, vWsLocal.y);
        totalEmissiveRadiance += vec3(0.45, 0.58, 0.68) * spots * dorsalMask * 0.55;`,
      );
    };
    if (sonarUniforms) applySonarPulse(wsMat, sonarUniforms, true);
    const wsMesh = new THREE.Mesh(wsGeo, wsMat);
    wsMesh.name = 'RareWhaleShark';
    wsMesh.visible = false;
    wsMesh.frustumCulled = false;

    // 2. Coelacanth
    const coGeo = buildCoelacanthGeometry();
    const coMat = new THREE.MeshStandardMaterial({
      color: 0x355c7d,
      roughness: 0.42,
      metalness: 0.36,
    });
    coMat.customProgramCacheKey = () => 'rare-coelacanth-v1';
    if (sonarUniforms) applySonarPulse(coMat, sonarUniforms, true);
    const coMesh = new THREE.Mesh(coGeo, coMat);
    coMesh.name = 'RareCoelacanth';
    coMesh.visible = false;
    coMesh.frustumCulled = false;

    // 3. Giant Phantom Jellyfish
    const pjGeo = buildPhantomJellyfishGeometry();
    const pjMat = new THREE.MeshStandardMaterial({
      color: 0x3b0f26,
      emissive: 0x24081a,
      emissiveIntensity: 0.55,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    pjMat.customProgramCacheKey = () => 'rare-phantom-jelly-v1';
    pjMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.uTime;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vPjLocal;`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPjLocal = transformed;
        float ribbon = clamp((-0.2 - transformed.y) / 10.5, 0.0, 1.0);
        transformed.x += sin(uTime * 1.15 + transformed.y * 0.55) * 0.85 * ribbon;
        transformed.z += cos(uTime * 0.95 + transformed.y * 0.48) * 0.65 * ribbon;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vPjLocal;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float edge = smoothstep(0.18, 0.34, abs(vPjLocal.x)) * step(vPjLocal.y, 0.0);
        float pulse = 0.55 + 0.45 * sin(uTime * 1.6 + vPjLocal.y * 0.7);
        totalEmissiveRadiance += vec3(1.65, 0.42, 0.88) * edge * pulse;`,
      );
    };
    if (sonarUniforms) applySonarPulse(pjMat, sonarUniforms, true);
    const pjMesh = new THREE.Mesh(pjGeo, pjMat);
    pjMesh.name = 'RareGiantPhantomJellyfish';
    pjMesh.visible = false;
    pjMesh.frustumCulled = false;

    // 4. The 52-Hertz Solitary Whale (Legendary)
    const w52Geo = buildWhale52HzGeometry();
    const w52Mat = new THREE.MeshStandardMaterial({
      color: 0x3b608c,
      emissive: 0x0c2448,
      emissiveIntensity: 0.65,
      roughness: 0.48,
      metalness: 0.16,
    });
    w52Mat.customProgramCacheKey = () => 'rare-52hz-whale-v1';
    w52Mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.uTime;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vW52Local;`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vW52Local = transformed;
        float tail = clamp((1.5 - transformed.z) / 9.5, 0.0, 1.0);
        transformed.y += sin(uTime * 0.82 + transformed.z * 0.32) * 1.2 * tail * tail;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vW52Local;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float scar = smoothstep(0.84, 0.96, abs(sin(vW52Local.z * 1.9 + vW52Local.x * 2.3)));
        float glow = 0.55 + 0.45 * sin(uTime * 1.25 - vW52Local.z * 0.3);
        totalEmissiveRadiance += vec3(0.45, 1.45, 2.35) * scar * glow * 0.95;`,
      );
    };
    if (sonarUniforms) applySonarPulse(w52Mat, sonarUniforms, true);
    const w52Mesh = new THREE.Mesh(w52Geo, w52Mat);
    w52Mesh.name = 'Legendary52HzWhale';
    w52Mesh.visible = false;
    w52Mesh.frustumCulled = false;

    const tryRegisterOverride = (
      id: RareSpeciesId,
      fallbackMesh: THREE.Mesh,
      fallbackGeo: THREE.BufferGeometry,
      fallbackMat: THREE.MeshStandardMaterial,
    ): void => {
      const hero = assetLoader?.createAnimatedHero(id, sonarUniforms, true) ?? null;
      if (hero) {
        fallbackGeo.dispose();
        fallbackMat.dispose();
        hero.group.visible = false;
        this.heroHandles.set(id, hero);
        this.objects.set(id, hero.group);
        this.group.add(hero.group);
        return;
      }

      const instanced = assetLoader?.getInstancedAsset(id) ?? null;
      if (instanced) {
        fallbackGeo.dispose();
        fallbackMat.dispose();
        const mat = instanced.material.clone();
        if (sonarUniforms) applySonarPulse(mat, sonarUniforms, true);
        const mesh = new THREE.Mesh(instanced.geometry, mat);
        mesh.name = `${fallbackMesh.name}GLB`;
        mesh.visible = false;
        mesh.frustumCulled = false;
        this.materials.push(mat);
        this.objects.set(id, mesh);
        this.group.add(mesh);
        return;
      }

      this.objects.set(id, fallbackMesh);
      this.geometries.push(fallbackGeo);
      this.materials.push(fallbackMat);
      this.group.add(fallbackMesh);
    };

    tryRegisterOverride('whaleShark', wsMesh, wsGeo, wsMat);
    tryRegisterOverride('coelacanth', coMesh, coGeo, coMat);
    tryRegisterOverride('giantPhantomJellyfish', pjMesh, pjGeo, pjMat);
    tryRegisterOverride('whale52Hz', w52Mesh, w52Geo, w52Mat);
  }

  public getInspectableTargets(): Array<{ object: THREE.Object3D; speciesKey: RareSpeciesId }> {
    const out: Array<{ object: THREE.Object3D; speciesKey: RareSpeciesId }> = [];
    for (const [speciesKey, obj] of this.objects.entries()) {
      out.push({ object: obj, speciesKey });
    }
    return out;
  }

  public update(elapsedTime: number, state: ActiveRareState, dt = 0): void {
    this.uTime.value = elapsedTime;
    for (const [id, obj] of this.objects.entries()) {
      if (state.active && state.speciesId === id) {
        obj.visible = true;
        obj.position.set(state.localX, state.localY, state.localZ);
        if (id !== 'giantPhantomJellyfish') {
          _lookTarget.set(
            state.localX + state.dirX,
            state.localY + state.dirY,
            state.localZ + state.dirZ,
          );
          obj.lookAt(_lookTarget);
        }
        const hero = this.heroHandles.get(id);
        if (hero && dt > 0) {
          hero.mixer.update(dt);
        }
      } else {
        obj.visible = false;
      }
    }
  }

  public dispose(): void {
    for (const hero of this.heroHandles.values()) {
      hero.dispose();
    }
    this.heroHandles.clear();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.objects.clear();
    this.group.clear();
  }
}
