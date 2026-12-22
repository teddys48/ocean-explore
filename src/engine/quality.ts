export type QualityPreset = 'low' | 'medium' | 'high';

export interface QualityConfig {
  readonly maxDpr: number;
  readonly bloomEnabled: boolean;
  readonly godRaysEnabled: boolean;
  readonly reefDensity: number;
  readonly particleDensity: number;
  readonly fishDensity: number;
  readonly jellyfishDensity: number;
  readonly megafaunaDensity: number;
}

export const QUALITY_CONFIGS: Record<QualityPreset, QualityConfig> = {
  low: {
    maxDpr: 1.0,
    bloomEnabled: false,
    godRaysEnabled: false,
    reefDensity: 0.4,
    particleDensity: 0.4,
    fishDensity: 0.55,
    jellyfishDensity: 0.55,
    megafaunaDensity: 0.65,
  },
  medium: {
    maxDpr: 1.5,
    bloomEnabled: true,
    godRaysEnabled: true,
    reefDensity: 0.75,
    particleDensity: 0.75,
    fishDensity: 0.8,
    jellyfishDensity: 0.8,
    megafaunaDensity: 0.85,
  },
  high: {
    maxDpr: 2.0,
    bloomEnabled: true,
    godRaysEnabled: true,
    reefDensity: 1.0,
    particleDensity: 1.0,
    fishDensity: 1.0,
    jellyfishDensity: 1.0,
    megafaunaDensity: 1.0,
  },
};

export interface UserPreferences {
  qualityPreset: QualityPreset;
  audioMuted: boolean;
  audioVolume: number;
  showTelemetry: boolean;
}

const STORAGE_KEY = 'deep-ocean-explorer:prefs:v1';

export const DEFAULT_PREFERENCES: UserPreferences = {
  qualityPreset: 'high',
  audioMuted: false,
  audioVolume: 0.72,
  showTelemetry: true,
};

function isQualityPreset(value: unknown): value is QualityPreset {
  return value === 'low' || value === 'medium' || value === 'high';
}

export function loadPreferences(): UserPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      qualityPreset: isQualityPreset(parsed.qualityPreset)
        ? parsed.qualityPreset
        : DEFAULT_PREFERENCES.qualityPreset,
      audioMuted:
        typeof parsed.audioMuted === 'boolean'
          ? parsed.audioMuted
          : DEFAULT_PREFERENCES.audioMuted,
      audioVolume:
        typeof parsed.audioVolume === 'number' && Number.isFinite(parsed.audioVolume)
          ? Math.max(0, Math.min(1, parsed.audioVolume))
          : DEFAULT_PREFERENCES.audioVolume,
      showTelemetry:
        typeof parsed.showTelemetry === 'boolean'
          ? parsed.showTelemetry
          : DEFAULT_PREFERENCES.showTelemetry,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or privacy-mode restrictions.
  }
}
