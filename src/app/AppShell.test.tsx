import { IonApp, setupIonicReact } from '@ionic/react';
import { IonReactMemoryRouter } from '@ionic/react-router';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from './AppShell';
import { LibraryPage } from '../features/library/LibraryPage';
import { ThemeProvider } from '../shared/theme/ThemeProvider';

setupIonicReact();

function renderAt(initialPath: string) {
  return render(
    <ThemeProvider>
      <IonApp>
        <IonReactMemoryRouter initialEntries={[initialPath]}>
          <AppShell />
        </IonReactMemoryRouter>
      </IonApp>
    </ThemeProvider>,
  );
}

describe('AppShell routing and accessibility', () => {
  it('navigates between Library, Settings, and About routes', async () => {
    renderAt('/library');

    expect(
      await screen.findByRole('heading', { name: 'Library' }),
    ).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    expect(nav).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Settings' }));
    expect(
      await screen.findByRole('heading', { name: 'Settings' }),
    ).toBeInTheDocument();

    const sepiaButton = screen.getByRole('button', { name: 'Sepia' });
    fireEvent.click(sepiaButton);
    expect(sepiaButton).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.getAttribute('data-br-theme')).toBe(
      'sepia',
    );

    fireEvent.click(screen.getByRole('link', { name: 'About' }));
    expect(
      await screen.findByRole('heading', { name: 'e-BookReader' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/not medical features/i)).toBeInTheDocument();
  });

  it('hides primary navigation on Reader route and toggles controls', async () => {
    renderAt('/reader/sample-id');

    expect(
      await screen.findByRole('main', { name: 'Reading surface' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'Primary navigation' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Book sample-id' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hide reading controls' }));
    const showButton = screen.getByRole('button', {
      name: 'Show reading controls',
    });
    expect(showButton).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(showButton);
    expect(
      screen.getByRole('button', { name: 'Hide reading controls' }),
    ).toHaveAttribute('aria-expanded', 'true');
  });

  it('falls back unknown routes to Library', async () => {
    renderAt('/does-not-exist');
    expect(
      await screen.findByRole('heading', { name: 'Library' }),
    ).toBeInTheDocument();
  });

  it('renders Library loading, error, and permission-denied states', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <IonReactMemoryRouter>
        <LibraryPage viewState="loading" />
      </IonReactMemoryRouter>,
    );
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');

    rerender(
      <IonReactMemoryRouter>
        <LibraryPage viewState="error" onRetry={onRetry} />
      </IonReactMemoryRouter>,
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <IonReactMemoryRouter>
        <LibraryPage viewState="permission-denied" onRetry={onRetry} />
      </IonReactMemoryRouter>,
    );
    expect(
      screen.getByRole('heading', { name: 'File access needed' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry access' }));
    expect(onRetry).toHaveBeenCalledTimes(2);
  });
});
