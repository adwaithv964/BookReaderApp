import { IonApp, setupIonicReact } from '@ionic/react';
import { IonReactMemoryRouter } from '@ionic/react-router';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { BookRecord } from '../../platform/storage/bookRepository';
import type { LibraryService } from '../library/libraryService';
import { ThemeProvider } from '../../shared/theme/ThemeProvider';
import {
  DEFAULT_READER_SETTINGS,
  SETTINGS_STORAGE_KEY,
  type PreferencesStorageAdapter,
} from '../settings/readerSettings';
import { APP_PAUSE_EVENT } from '../../platform/lifecycle/appLifecycle';
import { BookReaderDatabase } from '../../platform/storage/db';
import { ReadingDataRepository } from '../reading-data/readingDataRepository';
import { ReaderPage } from './ReaderPage';
import {
  PdfDocumentError,
  type PdfDocumentAdapter,
  type PdfOpenOptions,
  type PdfRenderRequest,
} from './rendering/types';

setupIonicReact();

const sampleBook: BookRecord = {
  id: 'book-1',
  fingerprint: 'file:sample::100',
  stableDocumentReference: {
    kind: 'web-session-file',
    uri: 'session://book-1',
    persisted: false,
  },
  originalName: 'Sample.pdf',
  title: 'Sample Book',
  mimeType: 'application/pdf',
  sizeBytes: 100,
  pageCount: null,
  addedAt: 1000,
  lastOpenedAt: null,
  lastPageIndex: 0,
};

function makeLibraryService(book?: BookRecord): LibraryService {
  return {
    listBooks: async () => (book ? [book] : []),
    getBookById: async (id) => (book && book.id === id ? book : undefined),
    importPdf: async () => ({ status: 'cancelled' }),
    renameBook: async () => {
      throw new Error('unused');
    },
    removeBook: async () => undefined,
    markOpened: async () => undefined,
    getAccessStatus: () => 'accessible',
  };
}

function makeStubAdapter(pageCount: number) {
  const cancelSpy = vi.fn();
  const destroySpy = vi.fn(async () => undefined);
  const renderedPages: number[] = [];

  const adapter: PdfDocumentAdapter = {
    pageCount,
    loadTimeMs: 12,
    renderPage(req: PdfRenderRequest) {
      renderedPages.push(req.pageNumber);
      const canvas = document.createElement('canvas');
      canvas.width = 400;
      canvas.height = 520;
      return {
        promise: Promise.resolve({
          pageNumber: req.pageNumber,
          width: 400,
          height: 520,
          pixelWidth: 400,
          pixelHeight: 520,
          byteEstimate: 400 * 520 * 4,
          canvas,
        }),
        cancel: cancelSpy,
      };
    },
    renderPageToCanvas(req, canvas) {
      renderedPages.push(req.pageNumber);
      return {
        promise: Promise.resolve({
          pageNumber: req.pageNumber,
          width: 400,
          height: 520,
          pixelWidth: 400,
          pixelHeight: 520,
          byteEstimate: 400 * 520 * 4,
          canvas,
        }),
        cancel: cancelSpy,
      };
    },
    destroy: destroySpy,
  };

  return { adapter, cancelSpy, destroySpy, renderedPages };
}

function renderReaderRoute(
  path: string,
  props: Parameters<typeof ReaderPage>[0],
) {
  return render(
    <IonApp>
      <IonReactMemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/reader" element={<ReaderPage {...props} />} />
          <Route path="/reader/:bookId" element={<ReaderPage {...props} />} />
          <Route path="/library" element={<div>Library Screen</div>} />
        </Routes>
      </IonReactMemoryRouter>
    </IonApp>,
  );
}

describe('ReaderPage PDF lifecycle', () => {
  it('shows relink-required when session file is missing', async () => {
    renderReaderRoute('/reader/book-1', {
      service: makeLibraryService(sampleBook),
      getFile: () => undefined,
    });
    expect(
      await screen.findByRole('heading', { name: 'Relink required' }),
    ).toBeInTheDocument();
  });

  it('handles password-protected PDF prompt, wrong password, and unlock', async () => {
    const file = new File(['%PDF-1.4\n'], 'Locked.pdf', {
      type: 'application/pdf',
    });
    const stub = makeStubAdapter(3);
    const openFile = vi.fn(async (_f: File, opts?: PdfOpenOptions) => {
      if (!opts?.password) {
        throw new PdfDocumentError(
          'password-required',
          'Password required.',
        );
      }
      if (opts.password !== 'secret') {
        throw new PdfDocumentError(
          'password-incorrect',
          'That password did not unlock this PDF. Please try again.',
        );
      }
      return stub.adapter;
    });

    renderReaderRoute('/reader/book-1', {
      service: makeLibraryService(sampleBook),
      getFile: () => file,
      openFile,
    });

    expect(
      await screen.findByRole('heading', { name: 'Password required' }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('PDF password'), {
      target: { value: 'wrong' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Unlock PDF' }));

    expect(
      await screen.findByText(/did not unlock this PDF/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('PDF password'), {
      target: { value: 'secret' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Unlock PDF' }));

    expect(
      await screen.findByRole('img', { name: 'PDF page 1 of 3' }),
    ).toBeInTheDocument();
  });

  it('navigates pages, prefetches adjacent window, and destroys adapter on unmount', async () => {
    const file = new File(['%PDF-1.4\n'], 'Sample.pdf', {
      type: 'application/pdf',
    });
    const stub = makeStubAdapter(4);

    const view = renderReaderRoute('/reader/book-1', {
      service: makeLibraryService(sampleBook),
      getFile: () => file,
      openFile: async () => stub.adapter,
    });

    expect(
      await screen.findByRole('img', { name: 'PDF page 1 of 4' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Page 1 of 4/)).toBeInTheDocument();

    await waitFor(() => {
      expect(stub.renderedPages).toContain(2);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(
      await screen.findByRole('img', { name: 'PDF page 2 of 4' }, { timeout: 2500 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(
      await screen.findByRole('img', { name: 'PDF page 1 of 4' }, { timeout: 2500 }),
    ).toBeInTheDocument();

    view.unmount();
    await waitFor(() => {
      expect(stub.destroySpy).toHaveBeenCalledTimes(1);
    });
  });

  it('surfaces corrupt PDF error cleanly', async () => {
    const file = new File(['%PDF-1.4\n'], 'Corrupt.pdf', {
      type: 'application/pdf',
    });
    renderReaderRoute('/reader/book-1', {
      service: makeLibraryService(sampleBook),
      getFile: () => file,
      openFile: async () => {
        throw new PdfDocumentError(
          'corrupt-pdf',
          'This PDF appears corrupted or unreadable.',
        );
      },
    });
    expect(
      await screen.findByRole('heading', { name: 'Could not open PDF' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/corrupted or unreadable/i),
    ).toBeInTheDocument();
  });

  it('supports jump-to-page validation, rapid navigation, and transition mode switching', async () => {
    const file = new File(['%PDF-1.4\n'], 'Sample.pdf', {
      type: 'application/pdf',
    });
    const stub = makeStubAdapter(6);

    renderReaderRoute('/reader/book-1', {
      service: makeLibraryService(sampleBook),
      getFile: () => file,
      openFile: async () => stub.adapter,
    });

    expect(
      await screen.findByRole('img', { name: 'PDF page 1 of 6' }),
    ).toBeInTheDocument();

    // Open the Aa Display & Turn quick sheet for jump-to-page, mode, speed, and warmth.
    fireEvent.click(
      screen.getByRole('button', { name: 'Reading display options' }),
    );
    const sheet = screen.getByRole('complementary', {
      name: 'Reading display options',
    });

    // Jump to invalid page shows validation error without moving.
    const jumpInput = within(sheet).getByLabelText('Go to page number');
    fireEvent.change(jumpInput, { target: { value: '99' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Go' }));
    expect(
      await within(sheet).findByText(/Enter a page from 1 to 6/i),
    ).toBeInTheDocument();

    // Valid jump to page 5.
    fireEvent.change(jumpInput, { target: { value: '5' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Go' }));
    expect(
      await screen.findByRole('img', { name: 'PDF page 5 of 6' }),
    ).toBeInTheDocument();

    // Rapid next/prev does not overshoot last page.
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(
      await screen.findByRole('img', { name: 'PDF page 6 of 6' }),
    ).toBeInTheDocument();

    // Re-open Aa sheet and switch transition mode + 3-level turn speed.
    fireEvent.click(
      screen.getByRole('button', { name: 'Reading display options' }),
    );
    const reopenedSheet = screen.getByRole('complementary', {
      name: 'Reading display options',
    });
    const slideBtn = within(reopenedSheet).getByRole('button', { name: 'Slide' });
    fireEvent.click(slideBtn);
    expect(slideBtn).toHaveAttribute('aria-pressed', 'true');

    const slowBtn = within(reopenedSheet).getByRole('button', { name: 'Slow' });
    fireEvent.click(slowBtn);
    expect(slowBtn).toHaveAttribute('aria-pressed', 'true');

    const noneBtn = within(reopenedSheet).getByRole('button', { name: 'None' });
    fireEvent.click(noneBtn);
    expect(noneBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('toggles fullscreen mode and renders adjustable warmth overlay only above 0%', async () => {
    const file = new File(['%PDF-1.4\n'], 'Warm.pdf', {
      type: 'application/pdf',
    });
    const stub = makeStubAdapter(3);

    render(
      <ThemeProvider
        storage={{
          getItem: async () => null,
          setItem: async () => undefined,
        }}
      >
        <IonApp>
          <IonReactMemoryRouter initialEntries={['/reader/book-1']}>
            <Routes>
              <Route
                path="/reader/:bookId"
                element={
                  <ReaderPage
                    service={makeLibraryService(sampleBook)}
                    getFile={() => file}
                    openFile={async () => stub.adapter}
                  />
                }
              />
            </Routes>
          </IonReactMemoryRouter>
        </IonApp>
      </ThemeProvider>,
    );

    expect(
      await screen.findByRole('img', { name: 'PDF page 1 of 3' }),
    ).toBeInTheDocument();
    // Default warmth is 15% warm; dropping it to 0% hides the warmth overlay.
    expect(screen.getByTestId('warmth-overlay')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Reading display options' }),
    );
    fireEvent.change(screen.getByLabelText('Light / Warmth'), {
      target: { value: '0' },
    });
    expect(screen.queryByTestId('warmth-overlay')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Light / Warmth'), {
      target: { value: '50' },
    });
    expect(await screen.findByTestId('warmth-overlay')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Enter fullscreen' }));
    expect(
      screen.getByRole('main', { name: 'Reading surface' }),
    ).toHaveAttribute('data-fullscreen', 'true');
  });

  it('applies persisted brightness overlay, margins, and PDF filter while preserving page on resize', async () => {
    const file = new File(['%PDF-1.4\n'], 'Sample.pdf', {
      type: 'application/pdf',
    });
    const stub = makeStubAdapter(5);
    const storage: PreferencesStorageAdapter = {
      getItem: async (k) =>
        k === SETTINGS_STORAGE_KEY
          ? JSON.stringify({
              ...DEFAULT_READER_SETTINGS,
              theme: 'sepia',
              pageFilter: 'sepia',
              brightness: 0.7,
              pageMargin: 'wide',
            })
          : null,
      setItem: async () => undefined,
    };

    render(
      <ThemeProvider storage={storage}>
        <IonApp>
          <IonReactMemoryRouter initialEntries={['/reader/book-1']}>
            <Routes>
              <Route
                path="/reader/:bookId"
                element={
                  <ReaderPage
                    service={makeLibraryService(sampleBook)}
                    getFile={() => file}
                    openFile={async () => stub.adapter}
                  />
                }
              />
            </Routes>
          </IonReactMemoryRouter>
        </IonApp>
      </ThemeProvider>,
    );

    expect(
      await screen.findByRole('img', { name: 'PDF page 1 of 5' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(
      await screen.findByRole('img', { name: 'PDF page 2 of 5' }, { timeout: 2500 }),
    ).toBeInTheDocument();

    await waitFor(() => {
      const overlay = screen.getByTestId('brightness-overlay');
      expect(Number(overlay.style.opacity)).toBeCloseTo(0.3, 2);
    });

    const surface = screen.getByRole('main', { name: 'Reading surface' });
    expect(surface).toHaveAttribute('data-page-margin', 'wide');
    expect(surface).toHaveAttribute('data-page-filter', 'sepia');

    // Simulated orientation/viewport resize preserves page 2.
    fireEvent(window, new Event('resize'));
    expect(
      await screen.findByRole('img', { name: 'PDF page 2 of 5' }),
    ).toBeInTheDocument();
  });

  it('restores lastPageIndex, persists progress, manages bookmarks, and closes reading session', async () => {
    const db = new BookReaderDatabase(`ebookreader-rtest-${Date.now()}`);
    const readingData = new ReadingDataRepository(db);
    const updateProgress = vi.fn(async () => undefined);
    const file = new File(['%PDF-1.4\n'], 'Resume.pdf', {
      type: 'application/pdf',
    });
    const stub = makeStubAdapter(6);
    const resumeBook: BookRecord = { ...sampleBook, lastPageIndex: 3 };
    const service: LibraryService = {
      ...makeLibraryService(resumeBook),
      updateProgress,
    };

    const view = renderReaderRoute('/reader/book-1', {
      service,
      readingData,
      getFile: () => file,
      openFile: async () => stub.adapter,
    });

    // Restores 0-indexed lastPageIndex=3 as Page 4 of 6.
    expect(
      await screen.findByRole('img', { name: 'PDF page 4 of 6' }),
    ).toBeInTheDocument();
    expect(updateProgress).toHaveBeenCalledWith('book-1', 3, 6);

    // Open bookmarks panel and save a labeled bookmark on page 4.
    fireEvent.click(screen.getByRole('button', { name: 'Toggle bookmarks list' }));
    const panel = screen.getByRole('complementary', { name: 'Bookmarks' });
    fireEvent.change(
      within(panel).getByLabelText('Optional bookmark label for page 4'),
      { target: { value: 'Pivot chapter' } },
    );
    fireEvent.click(within(panel).getByRole('button', { name: 'Bookmark page 4' }));
    expect(await screen.findByText('Pivot chapter')).toBeInTheDocument();

    // Navigate to page 5, then jump back to page 4 using bookmark.
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(
      await screen.findByRole('img', { name: 'PDF page 5 of 6' }, { timeout: 2500 }),
    ).toBeInTheDocument();
    expect(updateProgress).toHaveBeenCalledWith('book-1', 4, 6);

    fireEvent.click(screen.getByRole('button', { name: /Page 4.*Pivot chapter/i }));
    expect(
      await screen.findByRole('img', { name: 'PDF page 4 of 6' }),
    ).toBeInTheDocument();

    view.unmount();
    await waitFor(async () => {
      const sessions = await readingData.listSessions('book-1');
      expect(sessions).toHaveLength(1);
      expect(sessions[0]?.pagesVisited).toBeGreaterThanOrEqual(2);
    });
    await db.delete();
  });

  it('closes bookmarks panel on Escape and flushes session on app pause', async () => {
    const db = new BookReaderDatabase(`ebookreader-pause-${Date.now()}`);
    const readingData = new ReadingDataRepository(db);
    const updateProgress = vi.fn(async () => undefined);
    const file = new File(['%PDF-1.4\n'], 'Pause.pdf', {
      type: 'application/pdf',
    });
    const stub = makeStubAdapter(3);
    const service: LibraryService = {
      ...makeLibraryService(sampleBook),
      updateProgress,
    };

    renderReaderRoute('/reader/book-1', {
      service,
      readingData,
      getFile: () => file,
      openFile: async () => stub.adapter,
    });

    expect(
      await screen.findByRole('img', { name: 'PDF page 1 of 3' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Toggle bookmarks list' }));
    expect(
      screen.getByRole('complementary', { name: 'Bookmarks' }),
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByRole('complementary', { name: 'Bookmarks' }),
    ).not.toBeInTheDocument();

    window.dispatchEvent(new CustomEvent(APP_PAUSE_EVENT));
    await waitFor(async () => {
      const sessions = await readingData.listSessions('book-1');
      expect(sessions).toHaveLength(1);
    });
    await db.delete();
  });
});
