export type UiCueType = 'flashlightOn' | 'flashlightOff' | 'inspectOpen' | 'inspectClose';

const NOISE_BUFFER_SEC = 4.0;
const SONAR_COOLDOWN_MS = 2500;
const BUBBLE_MIN_INTERVAL_MS = 260;

/**
 * Procedural underwater Web Audio synthesizer with zero external audio assets.
 *
 * Channels routed through master GainNode:
 * 1. Depth-modulated brown/pink ambience through a lowpass BiquadFilterNode + abyssal sub-bass drone
 * 2. Subtle rate-limited underwater bubble bursts triggered by swimming speed / ascent or ambient intervals
 * 3. Active sonar ping (~1.4 kHz sine + delayed echo tap) with 2.5s cooldown
 * 4. Soft interaction cues for flashlight toggle and species inspection
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Ambience nodes
  private ambienceSource: AudioBufferSourceNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;
  private ambienceGain: GainNode | null = null;

  // Sub-bass abyssal drone nodes
  private droneOsc: OscillatorNode | null = null;
  private droneSubOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;

  private unlocked = false;
  private muted = false;
  private volume = 0.72;
  private disposed = false;
  private hidden = false;

  private lastSonarTimeMs = -SONAR_COOLDOWN_MS;
  private lastBubbleTimeMs = 0;
  private nextAmbientBubbleMs = 2400;
  private lastWhaleCallTimeMs = -18000;
  private prevDepthMeters = 11.5;

  public get isUnlocked(): boolean {
    return this.unlocked;
  }

  public get isMuted(): boolean {
    return this.muted;
  }

  public get masterVolume(): number {
    return this.volume;
  }

  public get sonarCooldownRemaining(): number {
    const elapsed = performance.now() - this.lastSonarTimeMs;
    return Math.max(0, (SONAR_COOLDOWN_MS - elapsed) / 1000);
  }

  public get isSonarReady(): boolean {
    return performance.now() - this.lastSonarTimeMs >= SONAR_COOLDOWN_MS;
  }

  /**
   * Must be called from an explicit user gesture (e.g., clicking "Begin Dive" or unmute).
   */
  public unlock(): void {
    if (this.disposed) return;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.setupGraph(this.ctx);
    }

    this.unlocked = true;
    this.syncMasterGain();

    if (!this.hidden && !this.muted && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Ignore autoplay rejection if browser blocks resume outside gesture.
      });
    }
  }

  private setupGraph(ctx: AudioContext): void {
    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : this.volume;
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;

    // 1. Procedural brown/pink noise buffer (seamless loop with edge crossfade)
    const sampleCount = Math.floor(ctx.sampleRate * NOISE_BUFFER_SEC);
    const buffer = ctx.createBuffer(2, sampleCount, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lastOut = 0;
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < sampleCount; i++) {
        const white = Math.random() * 2 - 1;
        // Blend soft pink and deep brown noise for a warm, non-fatiguing ocean bed
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        const pink = (b0 + b1 + b2 + white * 0.018) * 1.45;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        const brown = lastOut * 3.1;
        data[i] = Math.max(-0.9, Math.min(0.9, brown * 0.65 + pink * 0.35));
      }

      // Crossfade last 0.12s into start so loop seam is completely inaudible
      const fadeLen = Math.min(Math.floor(ctx.sampleRate * 0.12), Math.floor(sampleCount * 0.1));
      for (let i = 0; i < fadeLen; i++) {
        const t = i / fadeLen;
        const tailIdx = sampleCount - fadeLen + i;
        data[tailIdx] = data[tailIdx] * (1 - t) + data[i] * t;
      }
    }
    const ambienceSource = ctx.createBufferSource();
    ambienceSource.buffer = buffer;
    ambienceSource.loop = true;

    const ambienceFilter = ctx.createBiquadFilter();
    ambienceFilter.type = 'lowpass';
    ambienceFilter.frequency.value = 390;
    ambienceFilter.Q.value = 0.7;

    const ambienceGain = ctx.createGain();
    ambienceGain.gain.value = 0.34;

    ambienceSource.connect(ambienceFilter);
    ambienceFilter.connect(ambienceGain);
    ambienceGain.connect(masterGain);
    ambienceSource.start();

    this.ambienceSource = ambienceSource;
    this.ambienceFilter = ambienceFilter;
    this.ambienceGain = ambienceGain;

    // 1b. Soft abyssal sub-bass drone fading in gently below 35m
    const droneOsc = ctx.createOscillator();
    droneOsc.type = 'sine';
    droneOsc.frequency.value = 46;

    const droneSubOsc = ctx.createOscillator();
    droneSubOsc.type = 'triangle';
    droneSubOsc.frequency.value = 69;

    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 110;
    droneFilter.Q.value = 0.5;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0;

    droneOsc.connect(droneFilter);
    droneSubOsc.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(masterGain);

    droneOsc.start();
    droneSubOsc.start();

    this.droneOsc = droneOsc;
    this.droneSubOsc = droneSubOsc;
    this.droneGain = droneGain;
  }

  private syncMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.muted || this.hidden ? 0 : this.volume;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.06);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMasterGain();
    if (!muted && this.unlocked && !this.hidden && this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Ignore resume failure if browser still requires a fresh gesture.
      });
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.syncMasterGain();
  }

  public setHidden(hidden: boolean): void {
    this.hidden = hidden;
    if (!this.ctx || !this.unlocked) return;

    if (hidden) {
      if (this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {
          // Ignore suspend errors on tearing-down contexts.
        });
      }
    } else if (!this.muted && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Ignore resume errors outside gesture.
      });
    }
    this.syncMasterGain();
  }

  /**
   * Continuously modulates ambience filter cutoff, drone level, and subtle bubble bursts.
   * Zero allocations on the steady-state path.
   */
  public update(depthMeters: number, swimSpeed: number): void {
    if (this.disposed || !this.ctx || !this.unlocked || this.hidden || this.muted) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const depth = Math.max(0, depthMeters);

    // 1. Ambience lowpass: ~420 Hz in Sunlight tapering smoothly to ~110 Hz in Midnight
    if (this.ambienceFilter && this.ambienceGain) {
      const depthT = Math.min(1, depth / 95);
      const smoothT = depthT * depthT * (3 - 2 * depthT);
      const cutoff = 420 - smoothT * 310;
      const ambLevel = 0.36 - smoothT * 0.1;
      this.ambienceFilter.frequency.setTargetAtTime(cutoff, now, 0.25);
      this.ambienceGain.gain.setTargetAtTime(ambLevel, now, 0.25);
    }

    // 1b. Abyssal sub-bass drone fades in gently below 35m
    if (this.droneGain && this.droneOsc) {
      const droneT = Math.max(0, Math.min(1, (depth - 35) / 55));
      const droneLevel = droneT * droneT * 0.11;
      this.droneGain.gain.setTargetAtTime(droneLevel, now, 0.4);
      this.droneOsc.frequency.setTargetAtTime(46 - droneT * 8, now, 0.6);
    }

    // 2. Subtle rate-limited underwater bubbles
    const ascending = this.prevDepthMeters - depth > 0.04;
    this.prevDepthMeters = depth;

    const nowMs = performance.now();
    const canTrigger = nowMs - this.lastBubbleTimeMs >= BUBBLE_MIN_INTERVAL_MS;
    if (canTrigger) {
      if (swimSpeed > 2.2 || ascending) {
        const speedNorm = Math.min(1, swimSpeed / 14);
        const intervalMs = 1150 - speedNorm * 720;
        if (nowMs - this.lastBubbleTimeMs >= intervalMs) {
          this.triggerBubbleBurst(1 + (speedNorm > 0.55 ? 1 : 0), 0.045 + speedNorm * 0.045);
          this.lastBubbleTimeMs = nowMs;
          this.nextAmbientBubbleMs = nowMs + 2200 + Math.random() * 2400;
        }
      } else if (nowMs >= this.nextAmbientBubbleMs) {
        this.triggerBubbleBurst(1, 0.032);
        this.lastBubbleTimeMs = nowMs;
        this.nextAmbientBubbleMs = nowMs + 2600 + Math.random() * 3000;
      }
    }
  }

  private triggerBubbleBurst(count: number, peakGain: number): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const baseTime = ctx.currentTime;
    for (let i = 0; i < count; i++) {
      const start = baseTime + i * (0.065 + Math.random() * 0.055);
      const duration = 0.055 + Math.random() * 0.045;
      const startFreq = 280 + Math.random() * 260;
      const endFreq = startFreq * (1.75 + Math.random() * 0.45);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, start);
      osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(startFreq * 1.35, start);
      filter.Q.value = 3.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peakGain, start + duration * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);

      osc.start(start);
      osc.stop(start + duration + 0.02);
      osc.onended = () => {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
    }
  }

  /**
   * Triggers a deep-sea resonant sonar ping (~1.4 kHz + delayed echo tap).
   * Returns true if the ping fired, false if muted/locked/on cooldown.
   */
  public triggerSonar(): boolean {
    if (this.disposed) return false;
    const nowMs = performance.now();
    if (nowMs - this.lastSonarTimeMs < SONAR_COOLDOWN_MS) return false;

    if (!this.unlocked) {
      this.unlock();
    }
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || this.muted || this.hidden || ctx.state !== 'running') {
      return false;
    }

    this.lastSonarTimeMs = nowMs;
    const now = ctx.currentTime;

    // Primary resonant ping + soft harmonic + delayed echo tap
    this.scheduleSonarTap(ctx, master, now, 1420, 0.2, 1.55);
    this.scheduleSonarTap(ctx, master, now, 2840, 0.028, 0.72);
    this.scheduleSonarTap(ctx, master, now + 0.56, 1396, 0.075, 1.45);
    this.scheduleSonarTap(ctx, master, now + 1.18, 1372, 0.026, 1.2);
    return true;
  }

  private scheduleSonarTap(
    ctx: AudioContext,
    destination: AudioNode,
    startTime: number,
    freq: number,
    peakGain: number,
    decaySec: number,
  ): void {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, startTime);
    filter.Q.value = 5.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + decaySec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(destination);

    osc.start(startTime);
    osc.stop(startTime + decaySec + 0.04);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  /**
   * Plays subtle underwater UI cues for flashlight toggle and species card open/close.
   */
  public playUiCue(type: UiCueType): void {
    if (this.disposed || !this.ctx || !this.masterGain || !this.unlocked || this.muted || this.hidden) {
      return;
    }
    if (this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const master = this.masterGain;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1600;
    const gain = ctx.createGain();

    let duration = 0.09;
    if (type === 'flashlightOn') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.055);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.095, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      duration = 0.085;
    } else if (type === 'flashlightOff') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.06);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      duration = 0.085;
    } else if (type === 'inspectOpen') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.075, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      duration = 0.24;
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.09);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.048, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      duration = 0.16;
    }

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);

    osc.start(now);
    osc.stop(now + duration + 0.03);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  /**
   * Triggers a sparse, haunting, distance-attenuated Humpback Whale call when within ~120m.
   */
  public maybePlayWhaleSong(closestWhaleDistance: number): void {
    if (this.disposed || !this.ctx || !this.masterGain || !this.unlocked || this.muted || this.hidden) {
      return;
    }
    if (closestWhaleDistance > 120 || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastWhaleCallTimeMs < 14000) return;
    this.lastWhaleCallTimeMs = nowMs;

    const ctx = this.ctx;
    const master = this.masterGain;
    const now = ctx.currentTime;
    const atten = Math.max(0.08, 1 - closestWhaleDistance / 120);
    const peak = 0.085 * atten;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(165, now);
    osc1.frequency.exponentialRampToValueAtTime(248, now + 1.1);
    osc1.frequency.exponentialRampToValueAtTime(118, now + 3.8);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(330, now);
    osc2.frequency.exponentialRampToValueAtTime(496, now + 1.1);
    osc2.frequency.exponentialRampToValueAtTime(236, now + 3.8);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.65);
    gain.gain.exponentialRampToValueAtTime(peak * 0.45, now + 2.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.1);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(master);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 4.2);
    osc2.stop(now + 4.2);
    osc1.onended = () => {
      osc1.disconnect();
      osc2.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  public triggerRarePresence(): void {
    if (this.disposed || !this.ctx || !this.masterGain || this.muted || this.hidden) return;
    if (this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const master = this.masterGain;
    const now = ctx.currentTime;
    const freqs = [174.6, 261.6, 392.0]; // Soft resonant F major harmonic swell
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqs[i], now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.032 / (i + 1), now + 1.8);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 5.2);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 5.4);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    }
  }

  public trigger52HzWhaleCall(distanceMeters: number): void {
    if (this.disposed || !this.ctx || !this.masterGain || this.muted || this.hidden) return;
    if (this.ctx.state !== 'running' || distanceMeters > 170) return;
    const nowMs = performance.now();
    if (nowMs - this.lastWhale52Ms < 9500) return;
    this.lastWhale52Ms = nowMs;

    const ctx = this.ctx;
    const master = this.masterGain;
    const now = ctx.currentTime;
    const atten = Math.max(0.08, 1 - distanceMeters / 170);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    // Distinct poignant higher-pitched melodic sweep inspired by the 52-Hz whale
    osc.frequency.setValueAtTime(208, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 1.3);
    osc.frequency.exponentialRampToValueAtTime(196, now + 3.4);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.085 * atten, now + 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.7);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 3.9);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  private lastWhale52Ms = 0;

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    try {
      this.ambienceSource?.stop();
    } catch {
      // Source may already be stopped.
    }
    try {
      this.droneOsc?.stop();
    } catch {
      // Oscillator may already be stopped.
    }
    try {
      this.droneSubOsc?.stop();
    } catch {
      // Oscillator may already be stopped.
    }

    this.ambienceSource?.disconnect();
    this.ambienceFilter?.disconnect();
    this.ambienceGain?.disconnect();
    this.droneOsc?.disconnect();
    this.droneSubOsc?.disconnect();
    this.droneGain?.disconnect();
    this.masterGain?.disconnect();

    this.ambienceSource = null;
    this.ambienceFilter = null;
    this.ambienceGain = null;
    this.droneOsc = null;
    this.droneSubOsc = null;
    this.droneGain = null;
    this.masterGain = null;

    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      void ctx.close().catch(() => {
        // Ignore close errors on already-closed contexts.
      });
    }
  }
}
