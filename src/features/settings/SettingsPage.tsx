import {
  IonContent,
  IonHeader,
  IonPage,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { useEffect, useState } from 'react';
import {
  defaultReadingDataRepository,
  type ReadingDataCounts,
  type ReadingDataRepository,
} from '../reading-data/readingDataRepository';
import {
  MAX_BRIGHTNESS,
  MAX_WARMTH,
  MIN_BRIGHTNESS,
  MIN_WARMTH,
  type OrientationPreference,
  type PageMarginPreset,
  type PdfPageFilter,
  type ReducedMotionPreference,
} from './readerSettings';
import type {
  PageTransitionMode,
  PageTransitionSpeed,
} from '../reader/page-turn/types';
import {
  SHELL_THEME_OPTIONS,
  useReaderSettings,
} from '../../shared/theme/themeContext';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';

const PAGE_FILTER_OPTIONS: ReadonlyArray<{
  readonly value: PdfPageFilter;
  readonly label: string;
}> = [
  { value: 'original', label: 'Original' },
  { value: 'paper', label: 'Soft paper' },
  { value: 'sepia', label: 'Sepia tint' },
  { value: 'invert-dark', label: 'Dark invert' },
];

const MARGIN_OPTIONS: ReadonlyArray<{
  readonly value: PageMarginPreset;
  readonly label: string;
}> = [
  { value: 'compact', label: 'Compact' },
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'wide', label: 'Wide' },
];

const ORIENTATION_OPTIONS: ReadonlyArray<{
  readonly value: OrientationPreference;
  readonly label: string;
}> = [
  { value: 'auto', label: 'Auto' },
  { value: 'portrait', label: 'Portrait' },
  { value: 'landscape', label: 'Landscape' },
];

const TRANSITION_OPTIONS: ReadonlyArray<{
  readonly value: PageTransitionMode;
  readonly label: string;
}> = [
  { value: 'none', label: 'None' },
  { value: 'slide', label: 'Slide' },
  { value: 'curl', label: 'Curl' },
];

const SPEED_OPTIONS: ReadonlyArray<{
  readonly value: PageTransitionSpeed;
  readonly label: string;
}> = [
  { value: 'slow', label: 'Slow' },
  { value: 'medium', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
];

const MOTION_OPTIONS: ReadonlyArray<{
  readonly value: ReducedMotionPreference;
  readonly label: string;
}> = [
  { value: 'system', label: 'Follow system' },
  { value: 'on', label: 'Always reduce' },
  { value: 'off', label: 'Allow motion' },
];

export interface SettingsPageProps {
  readonly readingData?: ReadingDataRepository;
}

export function SettingsPage({
  readingData = defaultReadingDataRepository,
}: SettingsPageProps) {
  const { settings, effectiveReducedMotion, updateSettings, resetSettings } =
    useReaderSettings();
  const [counts, setCounts] = useState<ReadingDataCounts>({
    bookmarkCount: 0,
    sessionCount: 0,
  });
  const [confirmClearData, setConfirmClearData] = useState(false);
  const [dataClearedNotice, setDataClearedNotice] = useState(false);

  useEffect(() => {
    let active = true;
    void readingData.getCounts().then((next) => {
      if (active) {
        setCounts(next);
      }
    });
    return () => {
      active = false;
    };
  }, [readingData]);

  const handleClearReadingData = async () => {
    await readingData.clearAllReadingData();
    setCounts({ bookmarkCount: 0, sessionCount: 0 });
    setConfirmClearData(false);
    setDataClearedNotice(true);
  };

  const brightnessPercent = Math.round(settings.brightness * 100);

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle className="br-header-title">Settings</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <ScreenContainer id="main-content" ariaLabel="Settings">
          <h1 className="br-page-heading">Settings</h1>
          <p className="br-page-lead">
            Saved on this device using local preferences. Warm, cream, and sepia
            themes are visual comfort preferences, not guaranteed eye protection
            or medical features.
          </p>

          <section className="br-section" aria-labelledby="theme-section-title">
            <h2 id="theme-section-title" className="br-section-title">
              App theme
            </h2>
            <div className="br-card">
              <div
                className="br-theme-grid"
                role="group"
                aria-label="Choose app theme"
              >
                {SHELL_THEME_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className="br-theme-option"
                    aria-pressed={settings.theme === option.value}
                    onClick={() => updateSettings({ theme: option.value })}
                  >
                    <span
                      className="br-theme-swatch"
                      style={{ background: option.swatch }}
                      aria-hidden="true"
                    />
                    <span>{option.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section
            className="br-section"
            aria-labelledby="page-appearance-title"
          >
            <h2 id="page-appearance-title" className="br-section-title">
              Reading surface &amp; comfort
            </h2>
            <div className="br-card br-settings-stack">
              <div>
                <h3 className="br-row__title">PDF page tone</h3>
                <p className="br-row__desc" style={{ marginBottom: 'var(--br-space-2)' }}>
                  Applies a visual tint or dark inversion to rendered PDF pages.
                  Use Original if a document contains photos or color charts.
                </p>
                <div
                  className="br-pill-group"
                  role="group"
                  aria-label="PDF page tone"
                >
                  {PAGE_FILTER_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className="br-pill-option"
                      aria-pressed={settings.pageFilter === option.value}
                      onClick={() =>
                        updateSettings({ pageFilter: option.value })
                      }
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="br-settings-divider" />

              <div>
                <div className="br-slider-header">
                  <label htmlFor="warmth-slider" className="br-row__title">
                    Light / Warmth
                  </label>
                  <span className="br-badge br-badge--neutral">
                    {Math.round(settings.warmth * 100) === 0
                      ? 'White'
                      : `${Math.round(settings.warmth * 100)}% warm`}
                  </span>
                </div>
                <input
                  id="warmth-slider"
                  type="range"
                  className="br-slider br-slider--warmth"
                  min={Math.round(MIN_WARMTH * 100)}
                  max={Math.round(MAX_WARMTH * 100)}
                  step={5}
                  value={Math.round(settings.warmth * 100)}
                  onChange={(event) =>
                    updateSettings({ warmth: Number(event.target.value) / 100 })
                  }
                />
                <p className="br-row__desc">
                  Keep at 0% for crisp neutral white pages, or slide right for a
                  softer warm tint.
                </p>
              </div>

              <div className="br-settings-divider" />

              <div>
                <div className="br-slider-header">
                  <label htmlFor="brightness-slider" className="br-row__title">
                    App-level brightness
                  </label>
                  <span className="br-badge br-badge--neutral">
                    {brightnessPercent}%
                  </span>
                </div>
                <input
                  id="brightness-slider"
                  type="range"
                  className="br-slider"
                  min={Math.round(MIN_BRIGHTNESS * 100)}
                  max={Math.round(MAX_BRIGHTNESS * 100)}
                  step={5}
                  value={brightnessPercent}
                  onChange={(event) => {
                    const next = Number(event.target.value) / 100;
                    updateSettings({ brightness: next });
                  }}
                />
                <p className="br-row__desc">
                  Uses an in-app dimming overlay bounded at 40% minimum so text
                  remains readable without modifying system brightness settings.
                </p>
              </div>

              <div className="br-settings-divider" />

              <div>
                <h3 className="br-row__title">Page margins</h3>
                <div
                  className="br-pill-group"
                  role="group"
                  aria-label="Page margins"
                  style={{ marginTop: 'var(--br-space-2)' }}
                >
                  {MARGIN_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className="br-pill-option"
                      aria-pressed={settings.pageMargin === option.value}
                      onClick={() =>
                        updateSettings({ pageMargin: option.value })
                      }
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="br-settings-divider" />

              <div>
                <h3 className="br-row__title">Screen orientation</h3>
                <p className="br-row__desc" style={{ marginBottom: 'var(--br-space-2)' }}>
                  Best-effort orientation preference. Some browsers and Android
                  window modes ignore orientation locking.
                </p>
                <div
                  className="br-pill-group"
                  role="group"
                  aria-label="Screen orientation preference"
                >
                  {ORIENTATION_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className="br-pill-option"
                      aria-pressed={settings.orientation === option.value}
                      onClick={() =>
                        updateSettings({ orientation: option.value })
                      }
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="br-section" aria-labelledby="motion-title">
            <h2 id="motion-title" className="br-section-title">
              Page turns &amp; motion
            </h2>
            <div className="br-card br-settings-stack">
              <div>
                <h3 className="br-row__title">Default page-turn animation</h3>
                <div
                  className="br-pill-group"
                  role="group"
                  aria-label="Default page-turn animation"
                  style={{ marginTop: 'var(--br-space-2)' }}
                >
                  {TRANSITION_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className="br-pill-option"
                      aria-pressed={settings.transitionMode === option.value}
                      onClick={() =>
                        updateSettings({ transitionMode: option.value })
                      }
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="br-settings-divider" />

              <div>
                <h3 className="br-row__title">Page-turn speed</h3>
                <div
                  className="br-pill-group"
                  role="group"
                  aria-label="Page-turn speed"
                  style={{ marginTop: 'var(--br-space-2)' }}
                >
                  {SPEED_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className="br-pill-option"
                      aria-pressed={settings.transitionSpeed === option.value}
                      onClick={() =>
                        updateSettings({ transitionSpeed: option.value })
                      }
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="br-settings-divider" />

              <div>
                <h3 className="br-row__title">Reduced motion</h3>
                <p className="br-row__desc" style={{ marginBottom: 'var(--br-space-2)' }}>
                  {effectiveReducedMotion
                    ? 'Animations are currently disabled (instant page swap).'
                    : 'Page transitions are enabled when selected above.'}
                </p>
                <div
                  className="br-pill-group"
                  role="group"
                  aria-label="Reduced motion preference"
                >
                  {MOTION_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className="br-pill-option"
                      aria-pressed={settings.reducedMotion === option.value}
                      onClick={() =>
                        updateSettings({ reducedMotion: option.value })
                      }
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="br-section" aria-labelledby="reset-title">
            <h2 id="reset-title" className="br-section-title">
              Reset &amp; upcoming data controls
            </h2>
            <div className="br-card">
              <div className="br-row">
                <div>
                  <h3 className="br-row__title">Reset appearance defaults</h3>
                  <p className="br-row__desc">
                    Restores theme, brightness, margins, orientation, and motion
                    settings without touching your library.
                  </p>
                </div>
                <button
                  type="button"
                  className="br-btn br-btn--secondary"
                  onClick={resetSettings}
                >
                  Reset
                </button>
              </div>
              <div className="br-row">
                <div>
                  <h3 className="br-row__title">Local reading data &amp; privacy</h3>
                  <p className="br-row__desc">
                    {counts.bookmarkCount} bookmark
                    {counts.bookmarkCount === 1 ? '' : 's'} ·{' '}
                    {counts.sessionCount} reading session
                    {counts.sessionCount === 1 ? '' : 's'}. Sessions store
                    timestamps and unique page counts only — never document text
                    or network analytics.
                  </p>
                  {dataClearedNotice ? (
                    <p
                      role="status"
                      className="br-reader-status"
                      style={{ marginTop: 'var(--br-space-1)' }}
                    >
                      Bookmarks and reading sessions cleared. Your library and
                      original PDF files were not changed.
                    </p>
                  ) : null}
                </div>
                {confirmClearData ? (
                  <div className="br-inline-form__actions">
                    <button
                      type="button"
                      className="br-btn br-btn--danger"
                      onClick={handleClearReadingData}
                    >
                      Confirm clear
                    </button>
                    <button
                      type="button"
                      className="br-btn br-btn--ghost"
                      onClick={() => setConfirmClearData(false)}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="br-btn br-btn--secondary"
                    onClick={() => {
                      setDataClearedNotice(false);
                      setConfirmClearData(true);
                    }}
                  >
                    Clear data
                  </button>
                )}
              </div>
            </div>
          </section>
        </ScreenContainer>
      </IonContent>
    </IonPage>
  );
}

export default SettingsPage;
