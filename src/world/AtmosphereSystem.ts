import * as THREE from 'three';
import type { BiomeWeights } from '../sim/terrainMath';
import {
  createAtmosphereSample,
  sampleAtmosphere,
  sampleAtmosphereAtDepth,
  type AtmosphereSample,
  type ZoneId,
} from '../sim/zones';

export class AtmosphereSystem {
  public readonly fog: THREE.FogExp2;
  public readonly backgroundColor: THREE.Color;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly sunLight: THREE.DirectionalLight;

  private readonly sample: AtmosphereSample;
  private readonly scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.sample = createAtmosphereSample();
    sampleAtmosphereAtDepth(12, this.sample);

    this.backgroundColor = new THREE.Color(
      this.sample.backgroundColor.r,
      this.sample.backgroundColor.g,
      this.sample.backgroundColor.b,
    );
    this.scene.background = this.backgroundColor;

    this.fog = new THREE.FogExp2(0x168fb8, this.sample.fogDensity);
    this.fog.color.setRGB(
      this.sample.fogColor.r,
      this.sample.fogColor.g,
      this.sample.fogColor.b,
    );
    this.scene.fog = this.fog;

    this.hemiLight = new THREE.HemisphereLight(0x8fe0fa, 0x1e4d5c, this.sample.hemiIntensity);
    this.hemiLight.color.setRGB(
      this.sample.hemiSkyColor.r,
      this.sample.hemiSkyColor.g,
      this.sample.hemiSkyColor.b,
    );
    this.hemiLight.groundColor.setRGB(
      this.sample.hemiGroundColor.r,
      this.sample.hemiGroundColor.g,
      this.sample.hemiGroundColor.b,
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xd9f4ff, this.sample.sunIntensity);
    this.sunLight.position.set(45, 120, 65);
    this.scene.add(this.sunLight);
  }

  public update(depthMeters: number, biomeWeights?: BiomeWeights): void {
    if (biomeWeights) {
      sampleAtmosphere(depthMeters, biomeWeights, this.sample);
    } else {
      sampleAtmosphereAtDepth(depthMeters, this.sample);
    }

    this.fog.color.setRGB(
      this.sample.fogColor.r,
      this.sample.fogColor.g,
      this.sample.fogColor.b,
    );
    this.fog.density = this.sample.fogDensity;

    this.backgroundColor.setRGB(
      this.sample.backgroundColor.r,
      this.sample.backgroundColor.g,
      this.sample.backgroundColor.b,
    );

    this.sunLight.intensity = this.sample.sunIntensity;

    this.hemiLight.color.setRGB(
      this.sample.hemiSkyColor.r,
      this.sample.hemiSkyColor.g,
      this.sample.hemiSkyColor.b,
    );
    this.hemiLight.groundColor.setRGB(
      this.sample.hemiGroundColor.r,
      this.sample.hemiGroundColor.g,
      this.sample.hemiGroundColor.b,
    );
    this.hemiLight.intensity = this.sample.hemiIntensity;
  }

  public get zoneId(): ZoneId {
    return this.sample.zoneId;
  }

  public get zoneName(): string {
    return this.sample.zoneName;
  }

  public get marineSnowOpacity(): number {
    return this.sample.marineSnowOpacity;
  }

  public dispose(): void {
    this.scene.remove(this.hemiLight);
    this.scene.remove(this.sunLight);
    this.hemiLight.dispose();
    this.sunLight.dispose();
    this.scene.fog = null;
    this.scene.background = null;
  }
}
