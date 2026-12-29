import {
  IonContent,
  IonIcon,
  IonPage,
} from '@ionic/react';
import {
  arrowBackOutline,
  bookmark,
  bookmarkOutline,
  bookmarksOutline,
  chevronBackOutline,
  chevronForwardOutline,
  documentTextOutline,
  ellipsisVerticalOutline,
  lockClosedOutline,
  settingsOutline,
  trashOutline,
} from 'ionicons/icons';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  defaultLibraryService,
  type LibraryService,
} from '../library/libraryService';
import {
  defaultReadingDataRepository,
  type BookmarkRecord,
  type ReadingDataRepository,
  type ReadingSessionTracker,
} from '../reading-data/readingDataRepository';
import { Capacitor } from '@capacitor/core';
import { APP_PAUSE_EVENT } from '../../platform/lifecycle/appLifecycle';
import {
  BookDocument,
  resolveNativeContentUrl,
} from '../../platform/files/nativeBookDocument';
import { getSessionFile } from '../../platform/files/sessionFileRegistry';
import type { BookRecord } from '../../platform/storage/bookRepository';
import { useReaderSettings } from '../../shared/theme/themeContext';
import { ROUTES } from '../../shared/routing/routes';
import { StateView } from '../../shared/ui/StateView';
import { applyOrientationPreference } from '../settings/readerSettings';
import { parseJumpPageInput } from './page-turn/gestures';
import { createPageTurnController } from './page-turn/pageTurnController';
import { PageTurnStage } from './page-turn/PageTurnStage';
import type {
  PageTransitionMode,
  PageTurnEngineState,
} from './page-turn/types';
import {
  buildPageCacheKey,
  getAdjacentPageWindow,
  PdfPageCache,
} from './rendering/pageCache';
import {
  readFullHardwareHints,
  readSyncHardwareHints,
  resolveResourceBudget,
  scheduleIdleWork,
  type ReaderResourceBudget,
} from './rendering/resourceProfile';
import { openPdfFromBytes, openPdfFromFile } from './rendering/pdfJsAdapter';
import {
  PdfDocumentError,
  type PdfDocumentAdapter,
  type PdfOpenOptions,
  type PdfRenderHandle,
} from './rendering/types';

type ReaderStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'not-found'
  | 'relink-required'
  | 'password-required'
  | 'error';

export interface ReaderPageProps {
  readonly service?: LibraryService;
  readonly readingData?: ReadingDataRepository;
  readonly openFile?: (
    file: File,
    options?: PdfOpenOptions,
  ) => Promise<PdfDocumentAdapter>;
  readonly getFile?: (bookId: string) => File | undefined;
  readonly initialTransitionMode?: PageTransitionMode;
}

const DEFAULT_CONTAINER_WIDTH = 720;
const WIDTH_BUCKET_PX = 64;
const TRANSITION_MODES: ReadonlyArray<{
  readonly value: PageTransitionMode;
  readonly label: string;
}> = [
  { value: 'none', label: 'None' },
  { value: 'slide', label: 'Slide' },
  { value: 'curl', label: 'Curl' },
];

function bucketWidth(width: number): number {
  return Math.max(WIDTH_BUCKET_PX, Math.round(width / WIDTH_BUCKET_PX) * WIDTH_BUCKET_PX);
}

export function ReaderPage({
  service = defaultLibraryService,
  readingData = defaultReadingDataRepository,
  openFile = openPdfFromFile,
  getFile = getSessionFile,
  initialTransitionMode,
}: ReaderPageProps) {
  const { bookId } = useParams<{ bookId?: string }>();
  const { settings, effectiveReducedMotion, updateSettings } =
    useReaderSettings();
  const [controlsVisible, setControlsVisible] = useState(true);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [bookmarkLabelInput, setBookmarkLabelInput] = useState('');
  const sessionTrackerRef = useRef<ReadingSessionTracker | null>(null);

  const [book, setBook] = useState<BookRecord | null>(null);
  const [status, setStatus] = useState<ReaderStatus>(bookId ? 'loading' : 'idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [submittedPassword, setSubmittedPassword] = useState<string | undefined>(
    undefined,
  );
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [jumpInput, setJumpInput] = useState('');
  const [jumpError, setJumpError] = useState<string | null>(null);

  const [isRenderingPage, setIsRenderingPage] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [firstPageMs, setFirstPageMs] = useState<number | null>(null);

  const effectiveInitialMode: PageTransitionMode =
    initialTransitionMode ?? settings.transitionMode;
  const controllerRef = useRef(
    createPageTurnController({
      initialPageIndex: 0,
      pageCount: 0,
      transitionMode: effectiveInitialMode,
      reducedMotion: effectiveReducedMotion,
    }),
  );
  const [turnState, setTurnState] = useState<PageTurnEngineState>({
    pageIndex: 0,
    pageCount: 0,
    transitionMode: effectiveInitialMode,
    effectiveMode: effectiveReducedMotion ? 'none' : effectiveInitialMode,
    reducedMotion: effectiveReducedMotion,
    lastDirection: 'jump',
    turnToken: 0,
  });

  useEffect(() => {
    return controllerRef.current.subscribe(setTurnState);
  }, []);

  // Sync persisted transition & reduced-motion settings to the controller.
  useEffect(() => {
    if (!initialTransitionMode) {
      controllerRef.current.setTransitionMode(settings.transitionMode);
    }
    controllerRef.current.setReducedMotion(effectiveReducedMotion);
  }, [effectiveReducedMotion, initialTransitionMode, settings.transitionMode]);

  // Best-effort orientation lock while reading.
  useEffect(() => {
    void applyOrientationPreference(settings.orientation);
    return () => {
      if (settings.orientation !== 'auto') {
        void applyOrientationPreference('auto');
      }
    };
  }, [settings.orientation]);

  const adapterRef = useRef<PdfDocumentAdapter | null>(null);
  const [resourceBudget, setResourceBudget] = useState<ReaderResourceBudget>(() =>
    resolveResourceBudget(readSyncHardwareHints()),
  );
  const cacheRef = useRef<PdfPageCache>(new PdfPageCache());
  const activeRenderRef = useRef<PdfRenderHandle | null>(null);
  const prefetchRenderRef = useRef<PdfRenderHandle | null>(null);
  const cancelIdlePrefetchRef = useRef<(() => void) | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const surfaceRef = useRef<HTMLElement | null>(null);
  const firstPageRecordedRef = useRef(false);

  // Refine RAM/battery budget asynchronously via permission-free Battery API if present.
  useEffect(() => {
    let active = true;
    void readFullHardwareHints().then((hints) => {
      if (!active) {
        return;
      }
      const next = resolveResourceBudget(hints);
      cacheRef.current.updateBudget(next.maxCacheEntries, next.maxCacheBytes);
      setResourceBudget((prev) =>
        prev.profile === next.profile ? prev : next,
      );
    });
    return () => {
      active = false;
    };
  }, []);

  const [containerWidth, setContainerWidth] = useState<number>(() => {
    if (typeof window === 'undefined') {
      return DEFAULT_CONTAINER_WIDTH;
    }
    return Math.min(window.innerWidth - 32, DEFAULT_CONTAINER_WIDTH);
  });

  const cleanupDocument = useCallback(async () => {
    cancelIdlePrefetchRef.current?.();
    cancelIdlePrefetchRef.current = null;
    activeRenderRef.current?.cancel();
    activeRenderRef.current = null;
    prefetchRenderRef.current?.cancel();
    prefetchRenderRef.current = null;
    cacheRef.current.clear();
    const current = adapterRef.current;
    adapterRef.current = null;
    if (current) {
      await current.destroy();
    }
  }, []);

  // Measure reading container width responsively.
  useEffect(() => {
    const updateWidth = () => {
      const node = surfaceRef.current;
      const raw = node ? node.clientWidth - 32 : window.innerWidth - 32;
      setContainerWidth(Math.min(Math.max(240, raw), DEFAULT_CONTAINER_WIDTH));
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // Load book metadata and open PDF document when bookId or password changes.
  useEffect(() => {
    if (!bookId) {
      return;
    }

    const controller = new AbortController();
    let active = true;
    firstPageRecordedRef.current = false;

    const load = async () => {
      setFirstPageMs(null);
      setRenderError(null);
      setStatus('loading');
      setErrorMessage('');
      await cleanupDocument();

      const record = service.getBookById
        ? await service.getBookById(bookId)
        : (await service.listBooks()).find((item) => item.id === bookId);

      if (!active) {
        return;
      }
      if (!record) {
        setBook(null);
        controllerRef.current.setPageCount(0);
        setStatus('not-found');
        return;
      }
      setBook(record);

      let adapter: PdfDocumentAdapter;
      try {
        const file = getFile(record.id);
        if (file) {
          adapter = await openFile(file, {
            password: submittedPassword,
            signal: controller.signal,
          });
        } else if (
          Capacitor.isNativePlatform() &&
          record.stableDocumentReference.kind === 'android-content-uri'
        ) {
          const { accessible } = await BookDocument.verifyAccess({
            uri: record.stableDocumentReference.uri,
          });
          if (!accessible) {
            if (active) {
              controllerRef.current.setPageCount(0);
              setStatus('relink-required');
            }
            return;
          }
          const streamUrl = resolveNativeContentUrl(
            record.stableDocumentReference.uri,
          );
          const response = await fetch(streamUrl, {
            signal: controller.signal,
          });
          if (!response.ok) {
            throw new PdfDocumentError(
              'file-access-error',
              'Could not read the selected PDF from device storage.',
            );
          }
          const bytes = new Uint8Array(await response.arrayBuffer());
          adapter = await openPdfFromBytes(bytes, {
            password: submittedPassword,
            signal: controller.signal,
          });
        } else {
          controllerRef.current.setPageCount(0);
          setStatus('relink-required');
          return;
        }
        if (!active) {
          await adapter.destroy();
          return;
        }
        adapterRef.current = adapter;
        controllerRef.current.setPageCount(adapter.pageCount);
        controllerRef.current.goToPage(record.lastPageIndex);
        setPasswordError(null);
        setStatus('ready');
      } catch (err) {
        if (!active) {
          return;
        }
        if (err instanceof PdfDocumentError) {
          if (err.code === 'cancelled') {
            return;
          }
          if (err.code === 'password-required') {
            setPasswordError(null);
            setStatus('password-required');
            return;
          }
          if (err.code === 'password-incorrect') {
            setPasswordError(err.message);
            setStatus('password-required');
            return;
          }
          setErrorMessage(err.message);
          setStatus('error');
          return;
        }
        setErrorMessage('Could not open this PDF document.');
        setStatus('error');
      }
    };

    void load();

    return () => {
      active = false;
      controller.abort();
      void cleanupDocument();
    };
  }, [bookId, cleanupDocument, getFile, openFile, service, submittedPassword]);

  const currentPage = turnState.pageIndex + 1;
  const pageCount = turnState.pageCount;

  // Load bookmarks when book changes.
  useEffect(() => {
    if (!bookId) {
      return;
    }
    let active = true;
    void readingData
      .listBookmarks(bookId)
      .then((list) => {
        if (active) {
          setBookmarks(list);
        }
      })
      .catch(() => {
        // Non-fatal: reader still displays pages if bookmarks fail to load.
      });
    return () => {
      active = false;
    };
  }, [bookId, readingData]);

  // Persist last-read progress & record visited pages in local reading session.
  useEffect(() => {
    if (status !== 'ready' || !bookId || pageCount <= 0) {
      return;
    }
    sessionTrackerRef.current?.recordPageVisit(turnState.pageIndex);
    if (service.updateProgress) {
      void service
        .updateProgress(bookId, turnState.pageIndex, pageCount)
        .catch(() => undefined);
    }
  }, [bookId, pageCount, service, status, turnState.pageIndex]);

  // Start and flush aggregate reading session tracker (no document text).
  useEffect(() => {
    if (status !== 'ready' || !bookId) {
      return;
    }
    const tracker = readingData.startSession(bookId, turnState.pageIndex);
    sessionTrackerRef.current = tracker;
    return () => {
      sessionTrackerRef.current = null;
      void tracker.finish().catch(() => undefined);
    };
    // Intentionally start one session per ready book open, not per page turn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, readingData, status]);

  // Render visible page and bounded +/-1 adjacent window.
  useEffect(() => {
    const adapter = adapterRef.current;
    const host = canvasHostRef.current;
    if (status !== 'ready' || !adapter || !host || pageCount <= 0) {
      return;
    }

    cancelIdlePrefetchRef.current?.();
    cancelIdlePrefetchRef.current = null;
    activeRenderRef.current?.cancel();
    prefetchRenderRef.current?.cancel();

    const widthBucket = bucketWidth(containerWidth);
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const dprBucket = Math.min(
      resourceBudget.maxDevicePixelRatio,
      Math.max(1, Math.round(dpr * 2) / 2),
    );

    const windowPages = getAdjacentPageWindow(
      currentPage,
      pageCount,
      resourceBudget.prefetchAdjacent ? 1 : 0,
    );
    const cache = cacheRef.current;
    cache.pruneOutsidePages(new Set(windowPages));

    let cancelled = false;
    const currentKey = buildPageCacheKey(currentPage, widthBucket, dprBucket);

    const mountCanvas = (canvas: HTMLCanvasElement) => {
      host.replaceChildren(canvas);
      canvas.className = `br-pdf-canvas br-pdf-canvas--filter-${settings.pageFilter}`;
      canvas.setAttribute(
        'aria-label',
        `PDF page ${currentPage} of ${pageCount}`,
      );
      canvas.setAttribute('role', 'img');
    };

    const prefetchAdjacent = () => {
      if (cancelled || !resourceBudget.prefetchAdjacent) {
        return;
      }
      const neighbors = windowPages.filter((p) => p !== currentPage);
      const nextToPrefetch = neighbors.find(
        (p) => !cache.has(buildPageCacheKey(p, widthBucket, dprBucket)),
      );
      if (!nextToPrefetch) {
        return;
      }
      cancelIdlePrefetchRef.current?.();
      cancelIdlePrefetchRef.current = scheduleIdleWork(() => {
        if (cancelled) {
          return;
        }
        const handle = adapter.renderPage({
          pageNumber: nextToPrefetch,
          containerWidth: widthBucket,
          devicePixelRatio: dprBucket,
          maxDevicePixelRatio: resourceBudget.maxDevicePixelRatio,
        });
        prefetchRenderRef.current = handle;
        handle.promise
          .then((result) => {
            if (!cancelled) {
              cache.set(
                buildPageCacheKey(nextToPrefetch, widthBucket, dprBucket),
                result,
              );
            } else {
              result.canvas.width = 0;
              result.canvas.height = 0;
            }
          })
          .catch(() => {
            // Prefetch cancellation/failure is non-fatal for the visible page.
          });
      });
    };

    const cached = cache.get(currentKey);
    if (cached) {
      mountCanvas(cached.canvas);
      queueMicrotask(() => {
        if (!cancelled) {
          setIsRenderingPage(false);
          setRenderError(null);
        }
      });
      prefetchAdjacent();
      return () => {
        cancelled = true;
        cancelIdlePrefetchRef.current?.();
        cancelIdlePrefetchRef.current = null;
        prefetchRenderRef.current?.cancel();
      };
    }

    queueMicrotask(() => {
      if (!cancelled) {
        setIsRenderingPage(true);
        setRenderError(null);
      }
    });
    const startedAt =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    const handle = adapter.renderPage({
      pageNumber: currentPage,
      containerWidth: widthBucket,
      devicePixelRatio: dprBucket,
      maxDevicePixelRatio: resourceBudget.maxDevicePixelRatio,
    });
    activeRenderRef.current = handle;

    handle.promise
      .then((rendered) => {
        if (cancelled) {
          rendered.canvas.width = 0;
          rendered.canvas.height = 0;
          return;
        }
        cache.set(currentKey, rendered);
        mountCanvas(rendered.canvas);
        setIsRenderingPage(false);
        if (!firstPageRecordedRef.current) {
          firstPageRecordedRef.current = true;
          const elapsed =
            (typeof performance !== 'undefined'
              ? performance.now()
              : Date.now()) - startedAt;
          setFirstPageMs(Math.round(adapter.loadTimeMs + elapsed));
        }
        prefetchAdjacent();
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return;
        }
        if (err instanceof PdfDocumentError && err.code === 'cancelled') {
          return;
        }
        setIsRenderingPage(false);
        setRenderError(
          err instanceof Error
            ? err.message
            : 'Could not render this page.',
        );
      });

    return () => {
      cancelled = true;
      cancelIdlePrefetchRef.current?.();
      cancelIdlePrefetchRef.current = null;
      handle.cancel();
      prefetchRenderRef.current?.cancel();
    };
  }, [
    containerWidth,
    currentPage,
    pageCount,
    resourceBudget.maxDevicePixelRatio,
    resourceBudget.prefetchAdjacent,
    settings.pageFilter,
    status,
  ]);

  const toggleControls = useCallback(() => {
    setControlsVisible((prev) => !prev);
  }, []);

  const handleNext = useCallback(() => {
    setJumpError(null);
    controllerRef.current.nextPage();
  }, []);

  const handlePrevious = useCallback(() => {
    setJumpError(null);
    controllerRef.current.previousPage();
  }, []);

  const stopBubble = useCallback((event: MouseEvent<HTMLElement>) => {
    event.stopPropagation();
  }, []);

  // Trim off-screen cached pages and flush progress/session when backgrounded.
  useEffect(() => {
    const onPause = () => {
      cacheRef.current.pruneOutsidePages(new Set([currentPage]));
      if (status === 'ready' && bookId && pageCount > 0 && service.updateProgress) {
        void service
          .updateProgress(bookId, turnState.pageIndex, pageCount)
          .catch(() => undefined);
      }
      if (sessionTrackerRef.current) {
        void sessionTrackerRef.current.finish().catch(() => undefined);
        sessionTrackerRef.current = null;
      }
    };
    window.addEventListener(APP_PAUSE_EVENT, onPause);
    return () => window.removeEventListener(APP_PAUSE_EVENT, onPause);
  }, [bookId, currentPage, pageCount, service, status, turnState.pageIndex]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';

      if (event.key === 'Escape') {
        if (bookmarksOpen) {
          setBookmarksOpen(false);
        } else {
          setControlsVisible((prev) => !prev);
        }
        return;
      }
      if (isTyping || status !== 'ready') {
        return;
      }
      if (event.key === 'ArrowRight') {
        controllerRef.current.nextPage();
      } else if (event.key === 'ArrowLeft') {
        controllerRef.current.previousPage();
      } else if (event.key === 'Home') {
        controllerRef.current.goToPage(0);
      } else if (event.key === 'End') {
        controllerRef.current.goToPage(controllerRef.current.getState().pageCount - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bookmarksOpen, status]);

  const handlePasswordSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!passwordInput) {
      setPasswordError('Enter a password to unlock this PDF.');
      return;
    }
    setSubmittedPassword(passwordInput);
    setPasswordInput('');
  };

  const handleJumpSubmit = (event: FormEvent) => {
    event.preventDefault();
    const targetIndex = parseJumpPageInput(jumpInput, pageCount);
    if (targetIndex === null) {
      setJumpError(`Enter a page from 1 to ${pageCount}.`);
      return;
    }
    setJumpError(null);
    setJumpInput('');
    controllerRef.current.goToPage(targetIndex);
  };

  const handleToggleCurrentBookmark = async () => {
    if (!bookId || status !== 'ready') {
      return;
    }
    const existing = bookmarks.find((bm) => bm.pageIndex === turnState.pageIndex);
    if (existing) {
      await readingData.removeBookmark(existing.id);
    } else {
      await readingData.upsertBookmark({
        bookId,
        pageIndex: turnState.pageIndex,
      });
    }
    setBookmarks(await readingData.listBookmarks(bookId));
  };

  const handleSaveBookmarkLabel = async (event: FormEvent) => {
    event.preventDefault();
    if (!bookId || status !== 'ready') {
      return;
    }
    await readingData.upsertBookmark({
      bookId,
      pageIndex: turnState.pageIndex,
      label: bookmarkLabelInput,
    });
    setBookmarkLabelInput('');
    setBookmarks(await readingData.listBookmarks(bookId));
  };

  const handleRemoveBookmark = async (id: string) => {
    if (!bookId) {
      return;
    }
    await readingData.removeBookmark(id);
    setBookmarks(await readingData.listBookmarks(bookId));
  };

  const activeBookmark = bookmarks.find(
    (bm) => bm.pageIndex === turnState.pageIndex,
  );
  const effectiveStatus: ReaderStatus = bookId ? status : 'idle';
  const title = book?.title ?? (bookId ? `Book ${bookId}` : 'Reader');

  const renderSurfaceBody = () => {
    if (effectiveStatus === 'idle') {
      return (
        <div onClick={stopBubble}>
          <StateView
            variant="empty"
            title="No book open"
            message="Choose a PDF from your library to start reading."
            icon={<IonIcon icon={documentTextOutline} aria-hidden="true" />}
            secondaryAction={
              <Link to={ROUTES.library} className="br-btn br-btn--primary">
                <IonIcon icon={arrowBackOutline} aria-hidden="true" />
                Back to library
              </Link>
            }
          />
        </div>
      );
    }

    if (effectiveStatus === 'loading') {
      return (
        <div onClick={stopBubble}>
          <StateView
            variant="loading"
            title="Opening document"
            message="Preparing the PDF renderer and first page."
          />
        </div>
      );
    }

    if (effectiveStatus === 'not-found') {
      return (
        <div onClick={stopBubble}>
          <StateView
            variant="empty"
            title="Book not found"
            message="This entry is no longer in your library."
            secondaryAction={
              <Link to={ROUTES.library} className="br-btn br-btn--primary">
                <IonIcon icon={arrowBackOutline} aria-hidden="true" />
                Back to library
              </Link>
            }
          />
        </div>
      );
    }

    if (effectiveStatus === 'relink-required') {
      return (
        <div onClick={stopBubble}>
          <StateView
            variant="permission-denied"
            title="Relink required"
            message="This document handle is not available in the current session. Re-select the PDF from your library to resume reading."
            icon={<IonIcon icon={lockClosedOutline} aria-hidden="true" />}
            secondaryAction={
              <Link to={ROUTES.library} className="br-btn br-btn--primary">
                <IonIcon icon={arrowBackOutline} aria-hidden="true" />
                Open library
              </Link>
            }
          />
        </div>
      );
    }

    if (effectiveStatus === 'password-required') {
      return (
        <div className="br-state" onClick={stopBubble}>
          <div className="br-state__icon-wrap">
            <IonIcon icon={lockClosedOutline} aria-hidden="true" />
          </div>
          <h2 className="br-state__title">Password required</h2>
          <p className="br-state__message">
            Enter the password for this PDF. Passwords are used only in memory
            to unlock the file and are never saved.
          </p>
          <form className="br-inline-form br-password-form" onSubmit={handlePasswordSubmit}>
            <label htmlFor="pdf-password-input" className="br-sr-only">
              PDF password
            </label>
            <input
              id="pdf-password-input"
              type="password"
              autoComplete="off"
              className="br-input"
              placeholder="PDF password"
              value={passwordInput}
              onChange={(event) => setPasswordInput(event.target.value)}
            />
            {passwordError ? (
              <p role="alert" className="br-form-error">
                {passwordError}
              </p>
            ) : null}
            <div className="br-state__actions">
              <button type="submit" className="br-btn br-btn--primary">
                Unlock PDF
              </button>
              <Link to={ROUTES.library} className="br-btn br-btn--ghost">
                Cancel
              </Link>
            </div>
          </form>
        </div>
      );
    }

    if (effectiveStatus === 'error') {
      return (
        <div onClick={stopBubble}>
          <StateView
            variant="error"
            title="Could not open PDF"
            message={
              errorMessage ||
              'This document could not be opened. It may be corrupted or unsupported.'
            }
            secondaryAction={
              <Link to={ROUTES.library} className="br-btn br-btn--primary">
                <IonIcon icon={arrowBackOutline} aria-hidden="true" />
                Back to library
              </Link>
            }
          />
        </div>
      );
    }

    return (
      <PageTurnStage
        effectiveMode={turnState.effectiveMode}
        direction={turnState.lastDirection}
        turnToken={turnState.turnToken}
        onNext={handleNext}
        onPrevious={handlePrevious}
        onToggleControls={toggleControls}
      >
        <div className="br-pdf-frame">
          {renderError ? (
            <div onClick={stopBubble}>
              <StateView
                variant="error"
                title="Page render failed"
                message={renderError}
              />
            </div>
          ) : (
            <>
              <div
                ref={canvasHostRef}
                className="br-pdf-canvas-host"
                aria-busy={isRenderingPage ? true : undefined}
              />
              {isRenderingPage ? (
                <p className="br-reader-status" role="status" aria-live="polite">
                  Rendering page {currentPage}…
                </p>
              ) : null}
            </>
          )}
        </div>
      </PageTurnStage>
    );
  };

  const brightnessOverlayOpacity = Math.min(
    0.6,
    Math.max(0, 1 - settings.brightness),
  );

  return (
    <IonPage className="br-reader-page">
      <IonContent fullscreen className="br-reader-page">
        <div className="br-reader-stage">
          {brightnessOverlayOpacity > 0 ? (
            <div
              className="br-brightness-overlay"
              data-testid="brightness-overlay"
              style={{ opacity: brightnessOverlayOpacity }}
              aria-hidden="true"
            />
          ) : null}
          <header
            className={`br-reader-chrome br-reader-chrome--top${
              controlsVisible ? '' : ' br-reader-chrome--hidden'
            }`}
            aria-hidden={!controlsVisible}
            onClick={stopBubble}
          >
            <Link
              to={ROUTES.library}
              className="br-btn br-btn--ghost"
              aria-label="Back to library"
              tabIndex={controlsVisible ? 0 : -1}
            >
              <IonIcon icon={arrowBackOutline} aria-hidden="true" />
              Library
            </Link>
            <h1 className="br-reader-chrome__title">{title}</h1>
            {effectiveStatus === 'ready' && pageCount > 0 ? (
              <>
                <button
                  type="button"
                  className="br-btn br-btn--ghost"
                  aria-label={
                    activeBookmark
                      ? `Remove bookmark on page ${currentPage}`
                      : `Bookmark page ${currentPage}`
                  }
                  aria-pressed={Boolean(activeBookmark)}
                  tabIndex={controlsVisible ? 0 : -1}
                  onClick={() => {
                    void handleToggleCurrentBookmark();
                  }}
                >
                  <IonIcon
                    icon={activeBookmark ? bookmark : bookmarkOutline}
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  className="br-btn br-btn--ghost"
                  aria-label="Toggle bookmarks list"
                  aria-expanded={bookmarksOpen}
                  aria-controls="reader-bookmarks-panel"
                  tabIndex={controlsVisible ? 0 : -1}
                  onClick={() => setBookmarksOpen((prev) => !prev)}
                >
                  <IonIcon icon={bookmarksOutline} aria-hidden="true" />
                </button>
              </>
            ) : null}
            <Link
              to={ROUTES.settings}
              className="br-btn br-btn--ghost"
              aria-label="Open reader settings"
              tabIndex={controlsVisible ? 0 : -1}
            >
              <IonIcon icon={settingsOutline} aria-hidden="true" />
            </Link>
          </header>

          {bookmarksOpen && effectiveStatus === 'ready' ? (
            <aside
              id="reader-bookmarks-panel"
              className="br-bookmarks-panel"
              aria-label="Bookmarks"
              onClick={stopBubble}
            >
              <div className="br-bookmarks-panel__header">
                <h2 className="br-bookmarks-panel__title">Bookmarks</h2>
                <button
                  type="button"
                  className="br-btn br-btn--ghost"
                  onClick={() => setBookmarksOpen(false)}
                >
                  Close
                </button>
              </div>
              <form
                className="br-inline-form"
                onSubmit={(event) => {
                  void handleSaveBookmarkLabel(event);
                }}
              >
                <label htmlFor="bookmark-label-input" className="br-sr-only">
                  Optional bookmark label for page {currentPage}
                </label>
                <input
                  id="bookmark-label-input"
                  type="text"
                  maxLength={120}
                  className="br-input"
                  placeholder={`Label for page ${currentPage} (optional)`}
                  value={bookmarkLabelInput}
                  onChange={(event) => setBookmarkLabelInput(event.target.value)}
                />
                <button type="submit" className="br-btn br-btn--primary">
                  {activeBookmark ? 'Update bookmark' : `Bookmark page ${currentPage}`}
                </button>
              </form>
              {bookmarks.length === 0 ? (
                <p className="br-row__desc">No bookmarks saved for this book yet.</p>
              ) : (
                <ul className="br-bookmark-list">
                  {bookmarks.map((bm) => (
                    <li key={bm.id} className="br-bookmark-item">
                      <button
                        type="button"
                        className="br-bookmark-item__jump"
                        onClick={() => {
                          controllerRef.current.goToPage(bm.pageIndex);
                          setBookmarksOpen(false);
                        }}
                      >
                        <span className="br-bookmark-item__page">
                          Page {bm.pageIndex + 1}
                        </span>
                        <span>{bm.label || 'Saved page'}</span>
                      </button>
                      <button
                        type="button"
                        className="br-btn br-btn--ghost"
                        aria-label={`Delete bookmark for page ${bm.pageIndex + 1}`}
                        onClick={() => {
                          void handleRemoveBookmark(bm.id);
                        }}
                      >
                        <IonIcon icon={trashOutline} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="br-reader-status">
                Text selection, highlights, and inline text notes are deferred
                until a PDF text layer is added.
              </p>
            </aside>
          ) : null}

          {!controlsVisible ? (
            <button
              type="button"
              className="br-btn br-btn--secondary br-reader-toggle-hint"
              aria-label="Show reading controls"
              aria-expanded={false}
              aria-controls="reader-bottom-controls"
              onClick={(event) => {
                event.stopPropagation();
                setControlsVisible(true);
              }}
            >
              <IonIcon icon={ellipsisVerticalOutline} aria-hidden="true" />
              Controls
            </button>
          ) : null}

          <main
            ref={surfaceRef}
            id="main-content"
            tabIndex={-1}
            aria-label="Reading surface"
            className={`br-reader-surface br-reader-surface--margin-${settings.pageMargin}`}
            data-page-margin={settings.pageMargin}
            data-page-filter={settings.pageFilter}
            onClick={toggleControls}
          >
            {renderSurfaceBody()}
          </main>

          <footer
            id="reader-bottom-controls"
            className={`br-reader-chrome br-reader-chrome--bottom br-reader-chrome--stack${
              controlsVisible ? '' : ' br-reader-chrome--hidden'
            }`}
            aria-hidden={!controlsVisible}
            aria-label="Reading controls"
            onClick={stopBubble}
          >
            {effectiveStatus === 'ready' && pageCount > 0 ? (
              <>
                <div className="br-pager-row">
                  <div className="br-pager">
                    <button
                      type="button"
                      className="br-btn br-btn--ghost"
                      aria-label="Previous page"
                      disabled={currentPage <= 1}
                      tabIndex={controlsVisible ? 0 : -1}
                      onClick={handlePrevious}
                    >
                      <IonIcon icon={chevronBackOutline} aria-hidden="true" />
                      Prev
                    </button>
                    <span className="br-reader-status" aria-live="polite">
                      Page {currentPage} of {pageCount}
                      {firstPageMs !== null ? ` · ${firstPageMs} ms` : ''}
                    </span>
                    <button
                      type="button"
                      className="br-btn br-btn--ghost"
                      aria-label="Next page"
                      disabled={currentPage >= pageCount}
                      tabIndex={controlsVisible ? 0 : -1}
                      onClick={handleNext}
                    >
                      Next
                      <IonIcon icon={chevronForwardOutline} aria-hidden="true" />
                    </button>
                  </div>

                  <form
                    className="br-jump-form"
                    noValidate
                    onSubmit={handleJumpSubmit}
                  >
                    <label htmlFor="jump-page-input" className="br-sr-only">
                      Go to page number
                    </label>
                    <input
                      id="jump-page-input"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={pageCount}
                      placeholder="Page #"
                      className="br-input br-jump-input"
                      value={jumpInput}
                      tabIndex={controlsVisible ? 0 : -1}
                      onChange={(event) => {
                        setJumpInput(event.target.value);
                        setJumpError(null);
                      }}
                    />
                    <button
                      type="submit"
                      className="br-btn br-btn--secondary"
                      tabIndex={controlsVisible ? 0 : -1}
                    >
                      Go
                    </button>
                  </form>
                </div>

                {jumpError ? (
                  <p role="alert" className="br-form-error">
                    {jumpError}
                  </p>
                ) : null}

                <div className="br-pager-row">
                  <div
                    className="br-mode-group"
                    role="group"
                    aria-label="Page transition style"
                  >
                    {TRANSITION_MODES.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        className="br-mode-btn"
                        aria-pressed={turnState.transitionMode === option.value}
                        tabIndex={controlsVisible ? 0 : -1}
                        onClick={() => {
                          controllerRef.current.setTransitionMode(option.value);
                          if (!initialTransitionMode) {
                            updateSettings({ transitionMode: option.value });
                          }
                        }}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  {turnState.reducedMotion ? (
                    <span className="br-reader-status">
                      Reduced motion active
                    </span>
                  ) : null}
                  <button
                    type="button"
                    className="br-btn br-btn--ghost"
                    aria-label="Hide reading controls"
                    aria-expanded={controlsVisible}
                    tabIndex={controlsVisible ? 0 : -1}
                    onClick={() => setControlsVisible(false)}
                  >
                    Hide
                  </button>
                </div>
              </>
            ) : (
              <div className="br-pager-row" style={{ width: '100%' }}>
                <p className="br-reader-status">
                  Open a PDF to use swipe, tap zones, and page-turn modes.
                </p>
                <button
                  type="button"
                  className="br-btn br-btn--ghost"
                  aria-label="Hide reading controls"
                  aria-expanded={controlsVisible}
                  tabIndex={controlsVisible ? 0 : -1}
                  onClick={() => setControlsVisible(false)}
                >
                  Hide
                </button>
              </div>
            )}
          </footer>
        </div>
      </IonContent>
    </IonPage>
  );
}

export default ReaderPage;
