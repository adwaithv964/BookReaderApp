import { IonApp, setupIonicReact } from '@ionic/react';
import { IonReactMemoryRouter } from '@ionic/react-router';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LibraryPage } from '../features/library/LibraryPage';
import { createLibraryService } from '../features/library/libraryService';
import { ReaderPage } from '../features/reader/ReaderPage';
import type { PdfDocumentAdapter } from '../features/reader/rendering/types';
import { ReadingDataRepository } from '../features/reading-data/readingDataRepository';
import {
  clearSessionFiles,
  getSessionFile,
} from '../platform/files/sessionFileRegistry';
import type { DocumentPickerAdapter } from '../platform/files/types';
import { APP_PAUSE_EVENT } from '../platform/lifecycle/appLifecycle';
import { BookRepository } from '../platform/storage/bookRepository';
import { BookReaderDatabase } from '../platform/storage/db';
import { ThemeProvider } from '../shared/theme/ThemeProvider';

setupIonicReact();
const encoder = new TextEncoder();

function makeStubAdapter(pageCount: number): PdfDocumentAdapter {
  return {
    pageCount,
    loadTimeMs: 5,
    renderPage(req) {
      const canvas = document.createElement('canvas');
      canvas.width = 360;
      canvas.height = 480;
      return {
        promise: Promise.resolve({
          pageNumber: req.pageNumber,
          width: 360,
          height: 480,
          pixelWidth: 360,
          pixelHeight: 480,
          byteEstimate: 360 * 480 * 4,
          canvas,
        }),
        cancel: () => undefined,
      };
    },
    renderPageToCanvas(req, canvas) {
      return {
        promise: Promise.resolve({
          pageNumber: req.pageNumber,
          width: 360,
          height: 480,
          pixelWidth: 360,
          pixelHeight: 480,
          byteEstimate: 360 * 480 * 4,
          canvas,
        }),
        cancel: () => undefined,
      };
    },
    destroy: async () => undefined,
  };
}

describe('End-to-end regression flow (Library -> Reader -> Bookmark -> Pause -> Reopen)', () => {
  let db: BookReaderDatabase;
  let bookRepo: BookRepository;
  let readingData: ReadingDataRepository;

  beforeEach(() => {
    clearSessionFiles();
    db = new BookReaderDatabase(`ebookreader-e2e-${Date.now()}-${Math.random()}`);
    bookRepo = new BookRepository(db);
    readingData = new ReadingDataRepository(db);
  });

  afterEach(async () => {
    clearSessionFiles();
    await db.delete();
  });

  it('imports, reads, saves progress and bookmark, handles pause, and restores page on reopen', async () => {
    const pdfFile = new File(['%PDF-1.4\n'], 'LongRead.pdf', {
      type: 'application/pdf',
    });
    const picker: DocumentPickerAdapter = {
      pickPdf: async () => ({
        status: 'picked',
        document: {
          name: 'LongRead.pdf',
          mimeType: 'application/pdf',
          sizeBytes: pdfFile.size,
          reference: {
            kind: 'web-session-file',
            uri: 'session://long-read-1',
            persisted: false,
          },
          readHeaderBytes: async () => encoder.encode('%PDF-1.4\n'),
          sessionFile: pdfFile,
        },
      }),
    };
    const service = createLibraryService(bookRepo, picker);

    const mountApp = () =>
      render(
        <ThemeProvider
          storage={{
            getItem: async () => null,
            setItem: async () => undefined,
          }}
        >
          <IonApp>
            <IonReactMemoryRouter initialEntries={['/library']}>
              <Routes>
                <Route
                  path="/library"
                  element={<LibraryPage service={service} />}
                />
                <Route
                  path="/reader/:bookId"
                  element={
                    <ReaderPage
                      service={service}
                      readingData={readingData}
                      getFile={getSessionFile}
                      openFile={async () => makeStubAdapter(8)}
                    />
                  }
                />
              </Routes>
            </IonReactMemoryRouter>
          </IonApp>
        </ThemeProvider>,
      );

    const first = mountApp();
    expect(
      await screen.findByRole('heading', { name: 'Your shelf is empty' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Import PDF/i })[0]!);
    expect(
      await screen.findByRole('heading', { name: 'LongRead' }),
    ).toBeInTheDocument();

    // Open in Reader.
    fireEvent.click(screen.getByRole('link', { name: 'Open' }));
    expect(
      await screen.findByRole('img', { name: 'PDF page 1 of 8' }),
    ).toBeInTheDocument();

    // Advance to page 3 and bookmark it.
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(
      await screen.findByRole('img', { name: 'PDF page 3 of 8' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Toggle bookmarks list' }));
    const panel = screen.getByRole('complementary', { name: 'Bookmarks' });
    fireEvent.change(
      within(panel).getByLabelText('Optional bookmark label for page 3'),
      { target: { value: 'Key insight' } },
    );
    fireEvent.click(
      within(panel).getByRole('button', { name: 'Bookmark page 3' }),
    );
    expect(await screen.findByText('Key insight')).toBeInTheDocument();

    // Pause app — flushes progress and reading session.
    window.dispatchEvent(new CustomEvent(APP_PAUSE_EVENT));
    await waitFor(async () => {
      const saved = await bookRepo.listBooks();
      expect(saved[0]?.lastPageIndex).toBe(2);
      expect(saved[0]?.pageCount).toBe(8);
    });
    first.unmount();

    // Reopen app and confirm Library shows progress and Reader restores page 3.
    mountApp();
    expect(await screen.findByText('Page 3 of 8')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Open' }));
    expect(
      await screen.findByRole('img', { name: 'PDF page 3 of 8' }),
    ).toBeInTheDocument();

    await waitFor(async () => {
      const sessions = await readingData.listSessions();
      expect(sessions.length).toBeGreaterThanOrEqual(1);
    });
  });
});
