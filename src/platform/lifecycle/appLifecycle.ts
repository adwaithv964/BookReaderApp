import { App } from '@capacitor/app';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { ROUTES } from '../../shared/routing/routes';

export const APP_PAUSE_EVENT = 'br:app-pause';
export const APP_RESUME_EVENT = 'br:app-resume';

export type BackButtonAction =
  | { readonly type: 'navigate'; readonly to: string }
  | { readonly type: 'exit-app' };

/**
 * Deterministic Android hardware back-button routing policy.
 * Never exits abruptly from inside the Reader, Settings, or About screens.
 */
export function resolveBackAction(pathname: string): BackButtonAction {
  if (pathname === ROUTES.reader || pathname.startsWith(`${ROUTES.reader}/`)) {
    return { type: 'navigate', to: ROUTES.library };
  }
  if (pathname === ROUTES.settings || pathname === ROUTES.about) {
    return { type: 'navigate', to: ROUTES.library };
  }
  return { type: 'exit-app' };
}

export interface LifecycleCallbacks {
  readonly onPause?: () => void;
  readonly onResume?: () => void;
  readonly onBackButton?: () => void;
}

/**
 * Subscribes to Android Capacitor lifecycle & back-button events (plus web
 * visibilitychange / pagehide fallbacks) and returns an async-safe cleanup.
 */
export function registerAppLifecycleHandlers(
  callbacks: LifecycleCallbacks,
): () => void {
  const handles: PluginListenerHandle[] = [];
  let disposed = false;

  const notifyPause = () => {
    callbacks.onPause?.();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(APP_PAUSE_EVENT));
    }
  };

  const notifyResume = () => {
    callbacks.onResume?.();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(APP_RESUME_EVENT));
    }
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      notifyPause();
    } else if (document.visibilityState === 'visible') {
      notifyResume();
    }
  };

  const handlePageHide = () => {
    notifyPause();
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', handlePageHide);
  }

  if (Capacitor.isNativePlatform()) {
    void App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        notifyResume();
      } else {
        notifyPause();
      }
    }).then((handle) => {
      if (disposed) {
        void handle.remove();
      } else {
        handles.push(handle);
      }
    });

    if (callbacks.onBackButton) {
      void App.addListener('backButton', () => {
        callbacks.onBackButton?.();
      }).then((handle) => {
        if (disposed) {
          void handle.remove();
        } else {
          handles.push(handle);
        }
      });
    }
  }

  return () => {
    disposed = true;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', handlePageHide);
    }
    for (const handle of handles) {
      void handle.remove();
    }
  };
}

export async function exitNativeApp(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await App.exitApp();
  }
}
