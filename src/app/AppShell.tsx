import { IonContent, IonIcon, IonPage, IonRouterOutlet } from '@ionic/react';
import {
  informationCircleOutline,
  libraryOutline,
  settingsOutline,
} from 'ionicons/icons';
import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  exitNativeApp,
  registerAppLifecycleHandlers,
  resolveBackAction,
} from '../platform/lifecycle/appLifecycle';
import { ROUTES } from '../shared/routing/routes';
import { ErrorBoundary } from '../shared/ui/ErrorBoundary';
import { StateView } from '../shared/ui/StateView';

const LibraryPage = lazy(() => import('../features/library/LibraryPage'));
const ReaderPage = lazy(() => import('../features/reader/ReaderPage'));
const SettingsPage = lazy(() => import('../features/settings/SettingsPage'));
const AboutPage = lazy(() => import('../features/about/AboutPage'));

const NAV_ITEMS = [
  { to: ROUTES.library, label: 'Library', icon: libraryOutline },
  { to: ROUTES.settings, label: 'Settings', icon: settingsOutline },
  { to: ROUTES.about, label: 'About', icon: informationCircleOutline },
] as const;

function isReaderRoute(pathname: string): boolean {
  return (
    pathname === ROUTES.reader || pathname.startsWith(`${ROUTES.reader}/`)
  );
}

function RouteFallback() {
  return (
    <IonPage>
      <IonContent fullscreen>
        <div className="br-container">
          <StateView
            variant="loading"
            title="Opening screen"
            message="Please wait a moment."
          />
        </div>
      </IonContent>
    </IonPage>
  );
}

function withLazyBoundary(node: ReactNode) {
  return <Suspense fallback={<RouteFallback />}>{node}</Suspense>;
}

function PrimaryNavigation() {
  const { pathname } = useLocation();

  if (isReaderRoute(pathname)) {
    return null;
  }

  return (
    <nav className="br-nav" aria-label="Primary navigation">
      <ul className="br-nav__list">
        {NAV_ITEMS.map((item) => {
          const isCurrent =
            pathname === item.to || pathname.startsWith(`${item.to}/`);
          return (
            <li key={item.to} className="br-nav__item">
              <Link
                to={item.to}
                className="br-nav__link"
                aria-current={isCurrent ? 'page' : undefined}
              >
                <IonIcon
                  icon={item.icon}
                  className="br-nav__icon"
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const pathnameRef = useRef(pathname);
  const showNav = !isReaderRoute(pathname);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    return registerAppLifecycleHandlers({
      onBackButton: () => {
        const action = resolveBackAction(pathnameRef.current);
        if (action.type === 'navigate') {
          navigate(action.to, { replace: true });
        } else {
          void exitNativeApp();
        }
      },
    });
  }, [navigate]);

  return (
    <>
      <a href="#main-content" className="br-skip-link">
        Skip to main content
      </a>
      <ErrorBoundary>
        <IonRouterOutlet
          className={
            showNav
              ? 'br-shell-outlet br-shell-outlet--with-nav'
              : 'br-shell-outlet'
          }
        >
          <Routes>
            <Route
              path={ROUTES.root}
              element={<Navigate to={ROUTES.library} replace />}
            />
            <Route
              path={ROUTES.library}
              element={withLazyBoundary(<LibraryPage />)}
            />
            <Route
              path={ROUTES.reader}
              element={withLazyBoundary(<ReaderPage />)}
            />
            <Route
              path={ROUTES.readerBook}
              element={withLazyBoundary(<ReaderPage />)}
            />
            <Route
              path={ROUTES.settings}
              element={withLazyBoundary(<SettingsPage />)}
            />
            <Route
              path={ROUTES.about}
              element={withLazyBoundary(<AboutPage />)}
            />
            <Route
              path="*"
              element={<Navigate to={ROUTES.library} replace />}
            />
          </Routes>
        </IonRouterOutlet>
      </ErrorBoundary>
      <PrimaryNavigation />
    </>
  );
}
