import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { applyUnderwaterCaustics, type CausticsUniforms } from '../shaders/caustics.glsl';
import { applySonarPulse, type SonarPulseUniforms } from '../shaders/sonar.glsl';
import { ASSET_MANIFEST, type AssetManifestEntry, type AssetSlotId } from './assetManifest';

export interface InstancedAssetResult {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
}

export interface AnimatedHeroHandle {
  group: THREE.Group;
  mixer: THREE.AnimationMixer;
  action: THREE.AnimationAction;
  dispose: () => void;
}

export interface LandmarkGroupOptions {
  sonarUniforms?: SonarPulseUniforms;
  causticsUniforms?: CausticsUniforms;
  isShallow?: boolean;
  isRare?: boolean;
}

const LOAD_TIMEOUT_MS = 15000;
const METALLIC_LANDMARK_IDS = new Set<string>(['shipwreck', 'bathysphere']);

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`Timeout loading "${label}" after ${ms}ms`));
    }, ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function collectTextures(material: THREE.Material, out: Set<THREE.Texture>): void {
  const matRecord = material as unknown as Record<string, unknown>;
  for (const key in matRecord) {
    const value = matRecord[key];
    if (value instanceof THREE.Texture) {
      out.add(value);
    }
  }
}

function computeModelStats(gltf: GLTF): { triangles: number; materials: number } {
  let triangles = 0;
  const matSet = new Set<THREE.Material>();
  gltf.scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const geo = obj.geometry;
      if (geo.index) {
        triangles += Math.floor(geo.index.count / 3);
      } else if (geo.attributes.position) {
        triangles += Math.floor(geo.attributes.position.count / 3);
      }
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) matSet.add(m);
      } else if (obj.material) {
        matSet.add(obj.material);
      }
    }
  });
  return { triangles, materials: matSet.size };
}

function getPrimaryAxisExtent(size: THREE.Vector3, entry: AssetManifestEntry): number {
  if (entry.pivot === 'bottom') {
    const maxDim = Math.max(size.x, size.y, size.z);
    return maxDim > 1e-5 ? maxDim : 1;
  }
  const zDim = size.z;
  if (zDim > 1e-5) return zDim;
  const maxDim = Math.max(size.x, size.y, size.z);
  return maxDim > 1e-5 ? maxDim : 1;
}

export class AssetLoader {
  private readonly dracoLoader: DRACOLoader;
  private readonly gltfLoader: GLTFLoader;
  private readonly maxAnisotropy: number;

  private readonly loadedGltfs = new Map<string, GLTF>();
  private readonly instancedCache = new Map<string, InstancedAssetResult>();
  private readonly trackedGeometries = new Set<THREE.BufferGeometry>();
  private readonly trackedMaterials = new Set<THREE.Material>();
  private readonly trackedTextures = new Set<THREE.Texture>();
  private disposed = false;

  constructor(maxAnisotropy = 4) {
    this.maxAnisotropy = Math.max(1, Math.min(8, maxAnisotropy));
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('/draco/');

    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  }

  public async preloadManifest(
    onProgress?: (loaded: number, total: number, currentId: string) => void,
  ): Promise<void> {
    const entries: AssetManifestEntry[] = (
      Object.values(ASSET_MANIFEST) as readonly AssetManifestEntry[]
    ).filter((entry) => entry.url !== null);
    const total = entries.length;
    if (total === 0) {
      onProgress?.(0, 0, '');
      return;
    }

    let loaded = 0;
    onProgress?.(0, total, entries[0].id);

    const tasks = entries.map(async (entry) => {
      const url = entry.url;
      if (!url) return;
      try {
        const gltf = await withTimeout(
          this.gltfLoader.loadAsync(url),
          LOAD_TIMEOUT_MS,
          entry.id,
        );

        if (this.disposed) {
          this.disposeObjectResources(gltf.scene);
          return;
        }

        // Track raw GLTF resources for complete disposal later
        gltf.scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            this.trackedGeometries.add(obj.geometry);
            if (Array.isArray(obj.material)) {
              for (const m of obj.material) {
                this.trackedMaterials.add(m);
                collectTextures(m, this.trackedTextures);
              }
            } else if (obj.material) {
              this.trackedMaterials.add(obj.material);
              collectTextures(obj.material, this.trackedTextures);
            }
          }
        });

        this.loadedGltfs.set(entry.id, gltf);

        if (import.meta.env.DEV) {
          const stats = computeModelStats(gltf);
          const clips =
            gltf.animations.length > 0
              ? gltf.animations.map((c) => c.name || 'unnamed').join(', ')
              : 'none';
          console.info(
            `[AssetLoader] loaded ${entry.id}: ${stats.triangles.toLocaleString()} tris, ${stats.materials} mats, clips=[${clips}]`,
          );
        }
      } catch (err) {
        if (!this.disposed) {
          const msg = err instanceof Error ? err.message : String(err);
          console.warn(`[AssetLoader] fallback to procedural for "${entry.id}" (${url}): ${msg}`);
        }
      } finally {
        loaded += 1;
        if (!this.disposed) {
          onProgress?.(loaded, total, entry.id);
        }
      }
    });

    await Promise.allSettled(tasks);
  }

  public hasAsset(id: AssetSlotId | string): boolean {
    return this.loadedGltfs.has(id);
  }

  /**
   * Sanitizes a material so Sketchfab/PBR assets render cleanly underwater without an HDRI env map.
   */
  public sanitizeMaterial(
    material: THREE.Material,
    entry: AssetManifestEntry,
    geometryHasVertexColors: boolean,
  ): THREE.MeshStandardMaterial {
    let stdMat: THREE.MeshStandardMaterial;
    if (material instanceof THREE.MeshStandardMaterial) {
      stdMat = material.clone();
    } else if (material instanceof THREE.MeshPhysicalMaterial) {
      stdMat = material.clone();
    } else {
      const legacy = material as THREE.MeshBasicMaterial;
      stdMat = new THREE.MeshStandardMaterial({
        color: legacy.color ? legacy.color.clone() : new THREE.Color(0xffffff),
        map: legacy.map ?? null,
        roughness: 0.65,
        metalness: 0.1,
      });
    }

    stdMat.fog = true;

    const allowFullMetallic = METALLIC_LANDMARK_IDS.has(entry.id);
    if (!allowFullMetallic) {
      stdMat.metalness = Math.min(stdMat.metalness, 0.35);
      stdMat.roughness = Math.max(stdMat.roughness, 0.35);
    }

    if (stdMat.map) stdMat.map.anisotropy = this.maxAnisotropy;
    if (stdMat.normalMap) stdMat.normalMap.anisotropy = this.maxAnisotropy;
    if (stdMat.roughnessMap) stdMat.roughnessMap.anisotropy = this.maxAnisotropy;
    if (stdMat.metalnessMap) stdMat.metalnessMap.anisotropy = this.maxAnisotropy;
    if (stdMat.emissiveMap) stdMat.emissiveMap.anisotropy = this.maxAnisotropy;

    stdMat.vertexColors = Boolean(entry.preserveVertexColors && geometryHasVertexColors);
    stdMat.needsUpdate = true;

    this.trackedMaterials.add(stdMat);
    collectTextures(stdMat, this.trackedTextures);
    return stdMat;
  }

  /**
   * Extraction path 1: baked single merged BufferGeometry + sanitized MeshStandardMaterial
   * so InstancedMesh batches remain 1 draw call.
   */
  public getInstancedAsset(id: AssetSlotId | string): InstancedAssetResult | null {
    const cached = this.instancedCache.get(id);
    if (cached) return cached;

    const gltf = this.loadedGltfs.get(id);
    const entry = (ASSET_MANIFEST as Record<string, AssetManifestEntry>)[id];
    if (!gltf || !entry) return null;

    gltf.scene.updateMatrixWorld(true);

    const rotEuler = entry.rotationOffset
      ? new THREE.Euler(entry.rotationOffset[0], entry.rotationOffset[1], entry.rotationOffset[2])
      : null;
    const rotMat = rotEuler ? new THREE.Matrix4().makeRotationFromEuler(rotEuler) : null;

    const parts: THREE.BufferGeometry[] = [];
    let firstMaterial: THREE.Material | null = null;
    let allHaveColor = true;

    gltf.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const srcGeo = obj.geometry;
      if (!srcGeo.attributes.position) return;

      const g = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
      g.applyMatrix4(obj.matrixWorld);
      if (rotMat) g.applyMatrix4(rotMat);

      if (!g.attributes.normal) {
        g.computeVertexNormals();
      }
      if (!g.attributes.uv) {
        const uvArr = new Float32Array(g.attributes.position.count * 2);
        g.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
      }

      if (!g.attributes.color) {
        allHaveColor = false;
      }

      // Keep only consistent attributes before merging
      const keepAttrs = new Set(['position', 'normal', 'uv']);
      if (entry.preserveVertexColors && allHaveColor) {
        keepAttrs.add('color');
      }
      for (const attrName of Object.keys(g.attributes)) {
        if (!keepAttrs.has(attrName)) {
          g.deleteAttribute(attrName);
        }
      }

      parts.push(g);
      if (!firstMaterial) {
        firstMaterial = Array.isArray(obj.material) ? obj.material[0] ?? null : obj.material;
      }
    });

    if (parts.length === 0) return null;

    // If any part lacked color, strip color from all parts to prevent mergeGeometries mismatch
    if (!allHaveColor || !entry.preserveVertexColors) {
      for (const part of parts) {
        if (part.attributes.color) part.deleteAttribute('color');
      }
    }

    const merged = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    if (!merged) return null;

    merged.computeBoundingBox();
    const bbox = merged.boundingBox;
    if (bbox) {
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      bbox.getSize(size);
      bbox.getCenter(center);

      const extent = getPrimaryAxisExtent(size, entry);
      const scaleFactor = entry.targetLength / extent;

      merged.translate(-center.x, entry.pivot === 'bottom' ? -bbox.min.y : -center.y, -center.z);
      merged.scale(scaleFactor, scaleFactor, scaleFactor);
      if (entry.offsetY) {
        merged.translate(0, entry.offsetY, 0);
      }
    }

    merged.computeBoundingBox();
    merged.computeBoundingSphere();

    const baseMaterial =
      firstMaterial ??
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.1 });
    const sanitizedMat = this.sanitizeMaterial(
      baseMaterial,
      entry,
      Boolean(merged.attributes.color),
    );

    this.trackedGeometries.add(merged);

    const result: InstancedAssetResult = {
      geometry: merged,
      material: sanitizedMat,
    };
    this.instancedCache.set(id, result);
    return result;
  }

  /**
   * Extraction path 2: Skinned/animated hero clone via SkeletonUtils for low-count megafauna & rare creatures.
   * Returns null if disabled or if the .glb contains no animation clips.
   */
  public createAnimatedHero(
    id: AssetSlotId | string,
    sonarUniforms?: SonarPulseUniforms,
    isRare = false,
  ): AnimatedHeroHandle | null {
    const gltf = this.loadedGltfs.get(id);
    const entry = (ASSET_MANIFEST as Record<string, AssetManifestEntry>)[id];
    if (!gltf || !entry) return null;
    if (!entry.preferSkinnedAnimation || gltf.animations.length === 0) return null;

    const clone = SkeletonUtils.clone(gltf.scene);
    const pivotGroup = new THREE.Group();
    pivotGroup.name = `AnimatedHero_${id}`;

    const modelGroup = new THREE.Group();
    if (entry.rotationOffset) {
      modelGroup.rotation.set(
        entry.rotationOffset[0],
        entry.rotationOffset[1],
        entry.rotationOffset[2],
      );
    }
    modelGroup.add(clone);
    pivotGroup.add(modelGroup);

    const clonedMaterials: THREE.Material[] = [];
    clone.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.frustumCulled = false;
      const hasColors = Boolean(obj.geometry.attributes.color);
      const applyMat = (src: THREE.Material): THREE.MeshStandardMaterial => {
        const sanitized = this.sanitizeMaterial(src, entry, hasColors);
        if (sonarUniforms) {
          applySonarPulse(sanitized, sonarUniforms, isRare);
        }
        clonedMaterials.push(sanitized);
        return sanitized;
      };
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map(applyMat);
      } else if (obj.material) {
        obj.material = applyMat(obj.material);
      }
    });

    pivotGroup.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(modelGroup);
    if (!box.isEmpty()) {
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const extent = getPrimaryAxisExtent(size, entry);
      const scaleFactor = entry.targetLength / extent;

      modelGroup.scale.setScalar(scaleFactor);
      modelGroup.position.set(
        -center.x * scaleFactor,
        (entry.pivot === 'bottom' ? -box.min.y : -center.y) * scaleFactor + (entry.offsetY ?? 0),
        -center.z * scaleFactor,
      );
    }

    const mixer = new THREE.AnimationMixer(clone);
    let clip = gltf.animations[0];
    if (entry.animationClip) {
      const needle = entry.animationClip.toLowerCase();
      const matched = gltf.animations.find((c) => c.name.toLowerCase().includes(needle));
      if (matched) clip = matched;
    }

    const action = mixer.clipAction(clip);
    action.setEffectiveTimeScale(entry.animationSpeed ?? 1.0);
    action.play();

    return {
      group: pivotGroup,
      mixer,
      action,
      dispose: () => {
        mixer.stopAllAction();
        mixer.uncacheRoot(clone);
        for (const m of clonedMaterials) {
          m.dispose();
          this.trackedMaterials.delete(m);
        }
        pivotGroup.clear();
      },
    };
  }

  /**
   * Extraction path 3: Multi-material landmark / POI group normalized with bottom pivot.
   */
  public createLandmarkGroup(
    id: AssetSlotId | string,
    options: LandmarkGroupOptions = {},
  ): THREE.Group | null {
    const gltf = this.loadedGltfs.get(id);
    const entry = (ASSET_MANIFEST as Record<string, AssetManifestEntry>)[id];
    if (!gltf || !entry) return null;

    const clone = gltf.scene.clone(true);
    const pivotGroup = new THREE.Group();
    pivotGroup.name = `LandmarkGLB_${id}`;

    const modelGroup = new THREE.Group();
    if (entry.rotationOffset) {
      modelGroup.rotation.set(
        entry.rotationOffset[0],
        entry.rotationOffset[1],
        entry.rotationOffset[2],
      );
    }
    modelGroup.add(clone);
    pivotGroup.add(modelGroup);

    clone.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const hasColors = Boolean(obj.geometry.attributes.color);
      const applyMat = (src: THREE.Material): THREE.MeshStandardMaterial => {
        const sanitized = this.sanitizeMaterial(src, entry, hasColors);
        if (options.isShallow && options.causticsUniforms) {
          applyUnderwaterCaustics(sanitized, options.causticsUniforms, {
            intensity: 0.28,
            scale: 1.0,
          });
        }
        if (options.sonarUniforms) {
          applySonarPulse(sanitized, options.sonarUniforms, Boolean(options.isRare));
        }
        return sanitized;
      };
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map(applyMat);
      } else if (obj.material) {
        obj.material = applyMat(obj.material);
      }
    });

    pivotGroup.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(modelGroup);
    if (!box.isEmpty()) {
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const extent = getPrimaryAxisExtent(size, entry);
      const scaleFactor = entry.targetLength / extent;

      modelGroup.scale.setScalar(scaleFactor);
      modelGroup.position.set(
        -center.x * scaleFactor,
        -box.min.y * scaleFactor + (entry.offsetY ?? 0),
        -center.z * scaleFactor,
      );
    }

    return pivotGroup;
  }

  private disposeObjectResources(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          const texSet = new Set<THREE.Texture>();
          collectTextures(m, texSet);
          texSet.forEach((t) => t.dispose());
          m.dispose();
        }
      }
    });
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    for (const geo of this.trackedGeometries) {
      geo.dispose();
    }
    this.trackedGeometries.clear();

    for (const mat of this.trackedMaterials) {
      mat.dispose();
    }
    this.trackedMaterials.clear();

    for (const tex of this.trackedTextures) {
      tex.dispose();
    }
    this.trackedTextures.clear();

    this.instancedCache.clear();
    this.loadedGltfs.clear();
    this.dracoLoader.dispose();
  }
}
