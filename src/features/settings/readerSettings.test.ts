import { describe, expect, it, vi } from 'vitest';
import {
  clampBrightness,
  DEFAULT_READER_SETTINGS,
  loadReaderSettings,
  MAX_BRIGHTNESS,
  MIN_BRIGHTNESS,
  parseReaderSettings,
  resolveEffectiveReducedMotion,
  saveReaderSettings,
  type PreferencesStorageAdapter,
} from './readerSettings';

function makeMemoryStorage(initial?: string | null): PreferencesStorageAdapter {
  let value: string | null = initial ?? null;
  return {
    getItem: vi.fn(async () => value),
    setItem: vi.fn(async (_k: string, next: string) => {
      value = next;
    }),
  };
}

describe('readerSettings schema and persistence', () => {
  it('returns defaults for missing, corrupt, or non-object JSON', () => {
    expect(parseReaderSettings(null)).toEqual(DEFAULT_READER_SETTINGS);
    expect(parseReaderSettings('{not json')).toEqual(DEFAULT_READER_SETTINGS);
    expect(parseReaderSettings('"string"')).toEqual(DEFAULT_READER_SETTINGS);
  });

  it('clamps brightness safely so screen never dims to black', () => {
    expect(clampBrightness(0.0)).toBe(MIN_BRIGHTNESS);
    expect(clampBrightness(-1)).toBe(MIN_BRIGHTNESS);
    expect(clampBrightness(5)).toBe(MAX_BRIGHTNESS);
    expect(clampBrightness(Number.NaN)).toBe(DEFAULT_READER_SETTINGS.brightness);
    expect(clampBrightness(0.75)).toBe(0.75);
  });

  it('recovers per-field when stored values contain unknown enums', () => {
    const parsed = parseReaderSettings(
      JSON.stringify({
        theme: 'neon-invalid',
        pageFilter: 'sepia',
        brightness: 0.1,
        pageMargin: 'wide',
        orientation: 'upside-down',
        transitionMode: 'slide',
        reducedMotion: 'on',
      }),
    );
    expect(parsed.theme).toBe('dark');
    expect(parsed.pageFilter).toBe('sepia');
    expect(parsed.brightness).toBe(MIN_BRIGHTNESS);
    expect(parsed.warmth).toBe(0.15);
    expect(parsed.pageMargin).toBe('wide');
    expect(parsed.orientation).toBe('auto');
    expect(parsed.transitionMode).toBe('slide');
    expect(parsed.transitionSpeed).toBe('slow');
    expect(parsed.reducedMotion).toBe('on');
  });

  it('uses the requested default display and turn settings', () => {
    expect(DEFAULT_READER_SETTINGS).toMatchObject({
      theme: 'dark',
      pageFilter: 'sepia',
      brightness: 0.75,
      warmth: 0.15,
      pageMargin: 'compact',
      transitionMode: 'curl',
      transitionSpeed: 'slow',
    });
  });

  it('round-trips settings via storage adapter and handles storage errors gracefully', async () => {
    const storage = makeMemoryStorage();
    await saveReaderSettings(
      {
        ...DEFAULT_READER_SETTINGS,
        theme: 'cream',
        brightness: 0.65,
        pageMargin: 'compact',
        transitionMode: 'none',
      },
      storage,
    );
    const loaded = await loadReaderSettings(storage);
    expect(loaded.theme).toBe('cream');
    expect(loaded.brightness).toBe(0.65);
    expect(loaded.pageMargin).toBe('compact');
    expect(loaded.transitionMode).toBe('none');

    const broken: PreferencesStorageAdapter = {
      getItem: async () => {
        throw new Error('disk failure');
      },
      setItem: async () => {
        throw new Error('disk failure');
      },
    };
    expect(await loadReaderSettings(broken)).toEqual(DEFAULT_READER_SETTINGS);
    await expect(
      saveReaderSettings(DEFAULT_READER_SETTINGS, broken),
    ).resolves.toBeUndefined();
  });

  it('resolves effective reduced motion from user override and OS flag', () => {
    expect(resolveEffectiveReducedMotion('system', true)).toBe(true);
    expect(resolveEffectiveReducedMotion('system', false)).toBe(false);
    expect(resolveEffectiveReducedMotion('on', false)).toBe(true);
    expect(resolveEffectiveReducedMotion('off', true)).toBe(false);
  });
});
