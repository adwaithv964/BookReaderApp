import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { getAppConfig } from './shared/config/env';

describe('App foundation & shell bootstrap', () => {
  it('resolves default app config including version', () => {
    const config = getAppConfig();
    expect(config.appName).toBe('e-BookReader');
    expect(config.appVersion).toBe('0.1.0');
    expect(['development', 'staging', 'production', 'test']).toContain(
      config.environment,
    );
  });

  it('redirects root route to Library shell with accessible navigation', async () => {
    window.history.replaceState({}, '', '/');
    render(<App />);
    expect(
      await screen.findByRole('heading', { name: 'Library' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Primary navigation' }),
    ).toBeInTheDocument();
  });
});
