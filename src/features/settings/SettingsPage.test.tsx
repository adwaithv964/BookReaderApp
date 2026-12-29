import { IonApp, setupIonicReact } from '@ionic/react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from '../../shared/theme/ThemeProvider';
import type { PreferencesStorageAdapter } from './readerSettings';
import { SettingsPage } from './SettingsPage';

setupIonicReact();

function makeMemoryStorage(): PreferencesStorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => {
      map.set(k, v);
    },
  };
}

describe('SettingsPage persistence and comfort controls', () => {
  it('persists theme, filter, brightness, margins, transition, and reduced motion across remounts', async () => {
    const storage = makeMemoryStorage();

    const first = render(
      <ThemeProvider storage={storage}>
        <IonApp>
          <SettingsPage />
        </IonApp>
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cream' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dark invert' }));
    fireEvent.click(screen.getByRole('button', { name: 'Wide' }));
    fireEvent.click(screen.getByRole('button', { name: 'Landscape' }));
    fireEvent.click(screen.getByRole('button', { name: 'Slide' }));
    fireEvent.click(screen.getByRole('button', { name: 'Always reduce' }));

    const slider = screen.getByLabelText('App-level brightness');
    fireEvent.change(slider, { target: { value: '70' } });
    expect(screen.getByText('70%')).toBeInTheDocument();
    expect(
      screen.getByText(/Animations are currently disabled/i),
    ).toBeInTheDocument();

    first.unmount();

    // Remount fresh provider backed by the same storage adapter.
    render(
      <ThemeProvider storage={storage}>
        <IonApp>
          <SettingsPage />
        </IonApp>
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Cream' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });
    expect(screen.getByRole('button', { name: 'Dark invert' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Wide' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Landscape' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Slide' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('70%')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Curl' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('does not claim medical or guaranteed eye protection', async () => {
    render(
      <ThemeProvider storage={makeMemoryStorage()}>
        <IonApp>
          <SettingsPage />
        </IonApp>
      </ThemeProvider>,
    );
    expect(
      await screen.findByText(
        /not guaranteed eye protection or medical features/i,
      ),
    ).toBeInTheDocument();
  });
});
