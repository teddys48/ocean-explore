import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export interface PostProcessingOptions {
  bloomThreshold?: number;
  bloomStrength?: number;
  bloomRadius?: number;
}

/**
 * Selective HDR Bloom post-processing pipeline using a HalfFloatType render target
 * so HDR emissive values (> 1.0) are preserved before ACES tone mapping in OutputPass.
 */
export class PostProcessing {
  public readonly composer: EffectComposer;
  public readonly renderTarget: THREE.WebGLRenderTarget;
  public readonly bloomPass: UnrealBloomPass;
  private readonly renderPass: RenderPass;
  private readonly outputPass: OutputPass;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    options: PostProcessingOptions = {},
  ) {
    const pixelRatio = renderer.getPixelRatio();
    const rtWidth = Math.max(1, Math.floor(width * pixelRatio));
    const rtHeight = Math.max(1, Math.floor(height * pixelRatio));

    this.renderTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
      type: THREE.HalfFloatType,
      colorSpace: THREE.LinearSRGBColorSpace,
    });

    this.composer = new EffectComposer(renderer, this.renderTarget);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    const threshold = options.bloomThreshold ?? 0.98;
    const strength = options.bloomStrength ?? 0.62;
    const radius = options.bloomRadius ?? 0.45;
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, width), Math.max(1, height)),
      strength,
      radius,
      threshold,
    );
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  public setSize(width: number, height: number, pixelRatio: number): void {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(safeW, safeH);
    this.bloomPass.resolution.set(safeW, safeH);
  }

  public render(): void {
    this.composer.render();
  }

  public dispose(): void {
    this.bloomPass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
    this.renderTarget.dispose();
  }
}
