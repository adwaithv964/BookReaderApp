import { createContext, useContext } from 'react';
import {
  DEFAULT_READER_SETTINGS,
  type ReaderSettings,
  type ShellTheme,
} from '../../features/settings/readerSettings';

export type { ShellTheme } from '../../features/settings/readerSettings';

export interface ShellThemeContextValue {
  readonly theme: ShellTheme;
  readonly setTheme: (next: ShellTheme) => void;
  readonly settings: ReaderSettings;
  readonly effectiveReducedMotion: boolean;
  readonly isLoaded: boolean;
  readonly updateSettings: (partial: Partial<ReaderSettings>) => void;
  readonly resetSettings: () => void;
}

export const SHELL_THEME_OPTIONS: ReadonlyArray<{
  readonly value: ShellTheme;
  readonly label: string;
  readonly swatch: string;
}> = [
  {
    value: 'system',
    label: 'System',
    swatch: 'linear-gradient(135deg, #faf7f2 50%, #161412 50%)',
  },
  { value: 'light', label: 'Light', swatch: '#faf7f2' },
  { value: 'cream', label: 'Cream', swatch: '#f6efe0' },
  { value: 'sepia', label: 'Sepia', swatch: '#eee1c8' },
  { value: 'dark', label: 'Dark', swatch: '#161412' },
];

export const ShellThemeContext = createContext<ShellThemeContextValue>({
  theme: DEFAULT_READER_SETTINGS.theme,
  setTheme: () => undefined,
  settings: DEFAULT_READER_SETTINGS,
  effectiveReducedMotion: false,
  isLoaded: false,
  updateSettings: () => undefined,
  resetSettings: () => undefined,
});

export function useShellTheme(): ShellThemeContextValue {
  return useContext(ShellThemeContext);
}

export function useReaderSettings(): ShellThemeContextValue {
  return useContext(ShellThemeContext);
}
