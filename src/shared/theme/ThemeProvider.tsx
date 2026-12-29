import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  capacitorPreferencesStorage,
  clampBrightness,
  clampWarmth,
  DEFAULT_READER_SETTINGS,
  loadReaderSettings,
  resolveEffectiveReducedMotion,
  saveReaderSettings,
  type PreferencesStorageAdapter,
  type ReaderSettings,
  type ShellTheme,
} from '../../features/settings/readerSettings';
import { ShellThemeContext } from './themeContext';

interface ThemeProviderProps {
  readonly children: ReactNode;
  readonly initialTheme?: ShellTheme;
  readonly storage?: PreferencesStorageAdapter;
}

function getSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function ThemeProvider({
  children,
  initialTheme,
  storage = capacitorPreferencesStorage,
}: ThemeProviderProps) {
  const [settings, setSettings] = useState<ReaderSettings>(() => ({
    ...DEFAULT_READER_SETTINGS,
    theme: initialTheme ?? DEFAULT_READER_SETTINGS.theme,
  }));
  const [isLoaded, setIsLoaded] = useState(false);
  const [systemReducedMotion, setSystemReducedMotion] = useState<boolean>(
    getSystemReducedMotion,
  );

  // Hydrate persisted preferences asynchronously on mount.
  useEffect(() => {
    let active = true;
    void loadReaderSettings(storage).then((loaded) => {
      if (!active) {
        return;
      }
      setSettings(initialTheme ? { ...loaded, theme: initialTheme } : loaded);
      setIsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [initialTheme, storage]);

  // Apply theme attribute to root document element.
  useEffect(() => {
    document.documentElement.setAttribute('data-br-theme', settings.theme);
  }, [settings.theme]);

  // Track OS prefers-reduced-motion changes live.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => {
      setSystemReducedMotion(event.matches);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const updateSettings = useCallback(
    (partial: Partial<ReaderSettings>) => {
      setSettings((prev) => {
        const next: ReaderSettings = {
          ...prev,
          ...partial,
          brightness:
            partial.brightness !== undefined
              ? clampBrightness(partial.brightness)
              : prev.brightness,
          warmth:
            partial.warmth !== undefined
              ? clampWarmth(partial.warmth)
              : prev.warmth,
        };
        void saveReaderSettings(next, storage);
        return next;
      });
    },
    [storage],
  );

  const setTheme = useCallback(
    (theme: ShellTheme) => {
      updateSettings({ theme });
    },
    [updateSettings],
  );

  const resetSettings = useCallback(() => {
    const reset = { ...DEFAULT_READER_SETTINGS };
    setSettings(reset);
    void saveReaderSettings(reset, storage);
  }, [storage]);

  const effectiveReducedMotion = resolveEffectiveReducedMotion(
    settings.reducedMotion,
    systemReducedMotion,
  );

  const value = useMemo(
    () => ({
      theme: settings.theme,
      setTheme,
      settings,
      effectiveReducedMotion,
      isLoaded,
      updateSettings,
      resetSettings,
    }),
    [
      effectiveReducedMotion,
      isLoaded,
      resetSettings,
      setTheme,
      settings,
      updateSettings,
    ],
  );

  return (
    <ShellThemeContext.Provider value={value}>
      {children}
    </ShellThemeContext.Provider>
  );
}
