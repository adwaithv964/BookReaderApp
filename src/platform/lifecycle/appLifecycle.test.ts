import { describe, expect, it, vi } from 'vitest';
import {
  APP_PAUSE_EVENT,
  APP_RESUME_EVENT,
  registerAppLifecycleHandlers,
  resolveBackAction,
} from './appLifecycle';

describe('appLifecycle & Android back navigation', () => {
  it('routes hardware back button to Library from Reader, Settings, and About', () => {
    expect(resolveBackAction('/reader')).toEqual({
      type: 'navigate',
      to: '/library',
    });
    expect(resolveBackAction('/reader/book-42')).toEqual({
      type: 'navigate',
      to: '/library',
    });
    expect(resolveBackAction('/settings')).toEqual({
      type: 'navigate',
      to: '/library',
    });
    expect(resolveBackAction('/about')).toEqual({
      type: 'navigate',
      to: '/library',
    });
    expect(resolveBackAction('/library')).toEqual({ type: 'exit-app' });
  });

  it('dispatches pause/resume on visibilitychange and cleans up listeners', () => {
    const onPause = vi.fn();
    const onResume = vi.fn();
    const pauseEventSpy = vi.fn();
    const resumeEventSpy = vi.fn();

    window.addEventListener(APP_PAUSE_EVENT, pauseEventSpy);
    window.addEventListener(APP_RESUME_EVENT, resumeEventSpy);

    const cleanup = registerAppLifecycleHandlers({ onPause, onResume });

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(onPause).toHaveBeenCalledTimes(1);
    expect(pauseEventSpy).toHaveBeenCalledTimes(1);

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(onResume).toHaveBeenCalledTimes(1);
    expect(resumeEventSpy).toHaveBeenCalledTimes(1);

    cleanup();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(onResume).toHaveBeenCalledTimes(1);

    window.removeEventListener(APP_PAUSE_EVENT, pauseEventSpy);
    window.removeEventListener(APP_RESUME_EVENT, resumeEventSpy);
  });
});
