import { Preferences } from '@capacitor/preferences';
import type {
  PageTransitionMode,
  PageTransitionSpeed,
} from '../reader/page-turn/types';

export type ShellTheme = 'system' | 'light' | 'cream' | 'sepia' | 'dark';
export type PdfPageFilter = 'original' | 'paper' | 'sepia' | 'invert-dark';
export type PageMarginPreset = 'compact' | 'comfortable' | 'wide';
export type OrientationPreference = 'auto' | 'portrait' | 'landscape';
export type ReducedMotionPreference = 'system' | 'on' | 'off';

export const SETTINGS_SCHEMA_VERSION = 1;
export const SETTINGS_STORAGE_KEY = 'ebookreader.settings.v1';
export const MIN_BRIGHTNESS = 0.4;
export const MAX_BRIGHTNESS = 1.0;
export const MIN_WARMTH = 0.0;
export const MAX_WARMTH = 1.0;

export interface ReaderSettings {
  readonly schemaVersion: typeof SETTINGS_SCHEMA_VERSION;
  readonly theme: ShellTheme;
  readonly pageFilter: PdfPageFilter;
  /** App-level brightness scalar in [0.4, 1.0]. Never dims screen to black. */
  readonly brightness: number;
  /** Warm tint scalar in [0.0, 1.0]. 0 = crisp neutral white (no yellow). */
  readonly warmth: number;
  readonly pageMargin: PageMarginPreset;
  readonly orientation: OrientationPreference;
  readonly transitionMode: PageTransitionMode;
  readonly transitionSpeed: PageTransitionSpeed;
  readonly reducedMotion: ReducedMotionPreference;
}

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  schemaVersion: SETTINGS_SCHEMA_VERSION,
  theme: 'light',
  pageFilter: 'original',
  brightness: 1.0,
  warmth: 0.0,
  pageMargin: 'compact',
  orientation: 'auto',
  transitionMode: 'curl',
  transitionSpeed: 'medium',
  reducedMotion: 'system',
};

const VALID_THEMES = new Set<ShellTheme>([
  'system',
  'light',
  'cream',
  'sepia',
  'dark',
]);
const VALID_FILTERS = new Set<PdfPageFilter>([
  'original',
  'paper',
  'sepia',
  'invert-dark',
]);
const VALID_MARGINS = new Set<PageMarginPreset>([
  'compact',
  'comfortable',
  'wide',
]);
const VALID_ORIENTATIONS = new Set<OrientationPreference>([
  'auto',
  'portrait',
  'landscape',
]);
const VALID_TRANSITIONS = new Set<PageTransitionMode>(['none', 'slide', 'curl']);
const VALID_SPEEDS = new Set<PageTransitionSpeed>(['slow', 'medium', 'fast']);
const VALID_REDUCED_MOTION = new Set<ReducedMotionPreference>([
  'system',
  'on',
  'off',
]);

export function clampBrightness(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_READER_SETTINGS.brightness;
  }
  return Math.min(Math.max(value, MIN_BRIGHTNESS), MAX_BRIGHTNESS);
}

export function clampWarmth(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_READER_SETTINGS.warmth;
  }
  return Math.min(Math.max(value, MIN_WARMTH), MAX_WARMTH);
}

/**
 * Safely parses and normalizes persisted settings JSON, recovering per-field
 * to defaults when missing, corrupted, or out of range.
 */
export function parseReaderSettings(raw: string | null | undefined): ReaderSettings {
  if (!raw) {
    return { ...DEFAULT_READER_SETTINGS };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_READER_SETTINGS };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ...DEFAULT_READER_SETTINGS };
  }
  const obj = parsed as Record<string, unknown>;

  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    theme:
      typeof obj.theme === 'string' && VALID_THEMES.has(obj.theme as ShellTheme)
        ? (obj.theme as ShellTheme)
        : DEFAULT_READER_SETTINGS.theme,
    pageFilter:
      typeof obj.pageFilter === 'string' &&
      VALID_FILTERS.has(obj.pageFilter as PdfPageFilter)
        ? (obj.pageFilter as PdfPageFilter)
        : DEFAULT_READER_SETTINGS.pageFilter,
    brightness: clampBrightness(obj.brightness),
    warmth: clampWarmth(obj.warmth),
    pageMargin:
      typeof obj.pageMargin === 'string' &&
      VALID_MARGINS.has(obj.pageMargin as PageMarginPreset)
        ? (obj.pageMargin as PageMarginPreset)
        : DEFAULT_READER_SETTINGS.pageMargin,
    orientation:
      typeof obj.orientation === 'string' &&
      VALID_ORIENTATIONS.has(obj.orientation as OrientationPreference)
        ? (obj.orientation as OrientationPreference)
        : DEFAULT_READER_SETTINGS.orientation,
    transitionMode:
      typeof obj.transitionMode === 'string' &&
      VALID_TRANSITIONS.has(obj.transitionMode as PageTransitionMode)
        ? (obj.transitionMode as PageTransitionMode)
        : DEFAULT_READER_SETTINGS.transitionMode,
    transitionSpeed:
      typeof obj.transitionSpeed === 'string' &&
      VALID_SPEEDS.has(obj.transitionSpeed as PageTransitionSpeed)
        ? (obj.transitionSpeed as PageTransitionSpeed)
        : DEFAULT_READER_SETTINGS.transitionSpeed,
    reducedMotion:
      typeof obj.reducedMotion === 'string' &&
      VALID_REDUCED_MOTION.has(obj.reducedMotion as ReducedMotionPreference)
        ? (obj.reducedMotion as ReducedMotionPreference)
        : DEFAULT_READER_SETTINGS.reducedMotion,
  };
}

export function resolveEffectiveReducedMotion(
  preference: ReducedMotionPreference,
  systemPrefersReduced: boolean,
): boolean {
  if (preference === 'on') {
    return true;
  }
  if (preference === 'off') {
    return false;
  }
  return systemPrefersReduced;
}

export interface PreferencesStorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export const capacitorPreferencesStorage: PreferencesStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    const { value } = await Preferences.get({ key });
    return value;
  },
  async setItem(key: string, value: string): Promise<void> {
    await Preferences.set({ key, value });
  },
};

export async function loadReaderSettings(
  storage: PreferencesStorageAdapter = capacitorPreferencesStorage,
): Promise<ReaderSettings> {
  try {
    const raw = await storage.getItem(SETTINGS_STORAGE_KEY);
    return parseReaderSettings(raw);
  } catch {
    return { ...DEFAULT_READER_SETTINGS };
  }
}

export async function saveReaderSettings(
  settings: ReaderSettings,
  storage: PreferencesStorageAdapter = capacitorPreferencesStorage,
): Promise<void> {
  const normalized: ReaderSettings = {
    ...settings,
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    brightness: clampBrightness(settings.brightness),
    warmth: clampWarmth(settings.warmth),
  };
  try {
    await storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Non-fatal: in-session preferences remain applied even if storage is unavailable.
  }
}

/**
 * Best-effort orientation lock respecting platform constraints.
 * Returns true when accepted, false when unsupported or rejected.
 */
export async function applyOrientationPreference(
  preference: OrientationPreference,
): Promise<boolean> {
  if (typeof window === 'undefined' || !window.screen?.orientation) {
    return false;
  }
  const orientationApi = window.screen.orientation as ScreenOrientation & {
    lock?: (orientation: 'portrait' | 'landscape') => Promise<void>;
    unlock?: () => void;
  };
  try {
    if (preference === 'auto') {
      orientationApi.unlock?.();
      return true;
    }
    if (typeof orientationApi.lock === 'function') {
      await orientationApi.lock(preference);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
