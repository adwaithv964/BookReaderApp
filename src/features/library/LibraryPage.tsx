import {
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import {
  addOutline,
  bookOutline,
  createOutline,
  readerOutline,
  trashOutline,
} from 'ionicons/icons';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { formatFileSize } from '../../platform/files/validation';
import type { BookRecord } from '../../platform/storage/bookRepository';
import { getAppConfig } from '../../shared/config/env';
import { getReaderPath } from '../../shared/routing/routes';
import { ScreenContainer } from '../../shared/ui/ScreenContainer';
import { StateView } from '../../shared/ui/StateView';
import {
  defaultLibraryService,
  type LibraryService,
} from './libraryService';

export type LibraryViewState =
  | 'ready'
  | 'empty'
  | 'loading'
  | 'error'
  | 'permission-denied';

export interface LibraryPageProps {
  readonly viewState?: LibraryViewState;
  readonly onRetry?: () => void;
  readonly service?: LibraryService;
}

interface NoticeBanner {
  readonly tone: 'info' | 'warning' | 'error';
  readonly text: string;
}

function formatDate(timestamp: number | null): string {
  if (!timestamp) {
    return 'Not opened yet';
  }
  return new Date(timestamp).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function LibraryPage({
  viewState: controlledViewState,
  onRetry,
  service = defaultLibraryService,
}: LibraryPageProps) {
  const { appName } = getAppConfig();
  const [books, setBooks] = useState<BookRecord[]>([]);
  const [internalState, setInternalState] = useState<LibraryViewState>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [notice, setNotice] = useState<NoticeBanner | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);

  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const loadBooks = useCallback(async () => {
    setInternalState('loading');
    setErrorMessage('');
    try {
      const records = await service.listBooks();
      setBooks(records);
      setInternalState(records.length === 0 ? 'empty' : 'ready');
    } catch {
      setErrorMessage(
        'Something interrupted reading your library index. Your original PDF files have not been modified.',
      );
      setInternalState('error');
    }
  }, [service]);

  useEffect(() => {
    if (controlledViewState) {
      return;
    }
    let active = true;
    service
      .listBooks()
      .then((records) => {
        if (!active) {
          return;
        }
        setBooks(records);
        setInternalState(records.length === 0 ? 'empty' : 'ready');
      })
      .catch(() => {
        if (!active) {
          return;
        }
        setErrorMessage(
          'Something interrupted reading your library index. Your original PDF files have not been modified.',
        );
        setInternalState('error');
      });
    return () => {
      active = false;
    };
  }, [controlledViewState, service]);

  const effectiveState = controlledViewState ?? internalState;

  const handleImport = async () => {
    setNotice(null);
    setIsImporting(true);
    try {
      const outcome = await service.importPdf();
      if (outcome.status === 'cancelled') {
        return;
      }
      if (outcome.status === 'permission-denied') {
        setErrorMessage(outcome.message);
        setInternalState('permission-denied');
        return;
      }
      if (outcome.status === 'invalid-file' || outcome.status === 'storage-error') {
        setNotice({ tone: 'error', text: outcome.message });
        return;
      }
      if (outcome.status === 'duplicate') {
        setNotice({
          tone: 'warning',
          text: `"${outcome.existing.title}" is already in your library.`,
        });
        return;
      }
      const records = await service.listBooks();
      setBooks(records);
      setInternalState('ready');
      setNotice({
        tone: 'info',
        text: `Added "${outcome.book.title}" to your library.`,
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleStartRename = (book: BookRecord) => {
    setConfirmRemoveId(null);
    setEditingBookId(book.id);
    setDraftTitle(book.title);
    setRenameError(null);
  };

  const handleSubmitRename = async (event: FormEvent, bookId: string) => {
    event.preventDefault();
    setRenameError(null);
    try {
      await service.renameBook(bookId, draftTitle);
      const records = await service.listBooks();
      setBooks(records);
      setEditingBookId(null);
      setDraftTitle('');
      setNotice({ tone: 'info', text: 'Display title updated. Original file unchanged.' });
    } catch (err) {
      setRenameError(
        err instanceof Error ? err.message : 'Could not update display title.',
      );
    }
  };

  const handleConfirmRemove = async (book: BookRecord) => {
    try {
      await service.removeBook(book.id);
      const records = await service.listBooks();
      setBooks(records);
      setConfirmRemoveId(null);
      setInternalState(records.length === 0 ? 'empty' : 'ready');
      setNotice({
        tone: 'info',
        text: `Removed "${book.title}" from your library. Your original PDF file was not deleted.`,
      });
    } catch {
      setNotice({
        tone: 'error',
        text: 'Could not remove this entry from your library.',
      });
    }
  };

  const handleRetry = onRetry ?? loadBooks;

  const renderContent = () => {
    if (effectiveState === 'loading') {
      return (
        <StateView
          variant="loading"
          title="Loading your library"
          message="Checking your locally saved books."
        />
      );
    }

    if (effectiveState === 'error') {
      return (
        <StateView
          variant="error"
          title="Unable to load library"
          message={
            errorMessage ||
            'Something interrupted reading your library index. Your original PDF files have not been modified.'
          }
          actionLabel="Try again"
          onAction={handleRetry}
        />
      );
    }

    if (effectiveState === 'permission-denied') {
      return (
        <StateView
          variant="permission-denied"
          title="File access needed"
          message={
            errorMessage ||
            'Permission to access a selected document was denied. Grant access when choosing a file to open it in your library.'
          }
          actionLabel="Retry access"
          onAction={onRetry ?? handleImport}
        />
      );
    }

    if (effectiveState === 'empty' || books.length === 0) {
      return (
        <StateView
          variant="empty"
          title="Your shelf is empty"
          message="Import a local PDF from this device to build your library. Your original file is never moved, uploaded, or modified."
          icon={<IonIcon icon={bookOutline} aria-hidden="true" />}
          actionLabel={isImporting ? 'Opening picker…' : 'Import PDF'}
          onAction={handleImport}
        />
      );
    }

    return (
      <>
        <p className="br-library-note">
          Metadata is stored locally in IndexedDB without copying full PDF files.
          On Android, persistable SAF access keeps selected PDFs readable across
          restarts; in a web browser, files need to be re-selected after reload.
        </p>
        <ul className="br-book-grid" aria-label="Imported books">
          {books.map((book) => {
            const accessStatus = service.getAccessStatus(book);
            const isEditing = editingBookId === book.id;
            const isConfirmingRemove = confirmRemoveId === book.id;

            return (
              <li key={book.id} className="br-card br-book-card">
                <div className="br-book-card__header">
                  <div className="br-book-card__icon" aria-hidden="true">
                    <IonIcon icon={bookOutline} />
                  </div>
                  <div className="br-book-card__meta">
                    <h2 className="br-book-card__title">{book.title}</h2>
                    <p className="br-row__desc">
                      {formatFileSize(book.sizeBytes)} ·{' '}
                      {book.lastOpenedAt
                        ? `Opened ${formatDate(book.lastOpenedAt)}`
                        : `Added ${formatDate(book.addedAt)}`}
                    </p>
                    {book.pageCount && book.pageCount > 0 ? (
                      <div className="br-book-progress">
                        <div
                          className="br-progress-bar"
                          role="progressbar"
                          aria-label={`Reading progress for ${book.title}`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(
                            ((book.lastPageIndex + 1) / book.pageCount) * 100,
                          )}
                        >
                          <div
                            className="br-progress-bar__fill"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.round(
                                  ((book.lastPageIndex + 1) / book.pageCount) *
                                    100,
                                ),
                              )}%`,
                            }}
                          />
                        </div>
                        <span className="br-reader-status">
                          Page {book.lastPageIndex + 1} of {book.pageCount}
                        </span>
                      </div>
                    ) : book.lastPageIndex > 0 ? (
                      <p className="br-reader-status">
                        Page {book.lastPageIndex + 1}
                      </p>
                    ) : null}
                  </div>
                  <span
                    className={
                      accessStatus === 'accessible'
                        ? 'br-badge'
                        : 'br-badge br-badge--neutral'
                    }
                  >
                    {accessStatus === 'accessible'
                      ? book.stableDocumentReference.kind === 'android-content-uri' &&
                        book.stableDocumentReference.persisted
                        ? 'Ready (saved)'
                        : 'Ready (session)'
                      : 'Relink needed'}
                  </span>
                </div>

                {isEditing ? (
                  <form
                    className="br-inline-form"
                    onSubmit={(event) => handleSubmitRename(event, book.id)}
                  >
                    <label
                      htmlFor={`rename-${book.id}`}
                      className="br-sr-only"
                    >
                      New display title for {book.title}
                    </label>
                    <input
                      id={`rename-${book.id}`}
                      type="text"
                      className="br-input"
                      value={draftTitle}
                      maxLength={160}
                      onChange={(event) => setDraftTitle(event.target.value)}
                      autoFocus
                    />
                    <div className="br-inline-form__actions">
                      <button type="submit" className="br-btn br-btn--primary">
                        Save
                      </button>
                      <button
                        type="button"
                        className="br-btn br-btn--ghost"
                        onClick={() => {
                          setEditingBookId(null);
                          setRenameError(null);
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                    {renameError ? (
                      <p role="alert" className="br-form-error">
                        {renameError}
                      </p>
                    ) : null}
                  </form>
                ) : null}

                {isConfirmingRemove ? (
                  <div className="br-inline-confirm" role="alert">
                    <p className="br-row__desc">
                      Remove &ldquo;{book.title}&rdquo; and its saved bookmarks
                      and reading sessions from your library? Your original PDF
                      file on this device will not be deleted.
                    </p>
                    <div className="br-inline-form__actions">
                      <button
                        type="button"
                        className="br-btn br-btn--danger"
                        onClick={() => handleConfirmRemove(book)}
                      >
                        Remove entry
                      </button>
                      <button
                        type="button"
                        className="br-btn br-btn--ghost"
                        onClick={() => setConfirmRemoveId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}

                <div className="br-book-card__actions">
                  <Link
                    to={getReaderPath(book.id)}
                    className="br-btn br-btn--primary"
                    onClick={() => {
                      void service.markOpened(book.id);
                    }}
                  >
                    <IonIcon icon={readerOutline} aria-hidden="true" />
                    Open
                  </Link>
                  <button
                    type="button"
                    className="br-btn br-btn--secondary"
                    aria-label={`Rename ${book.title}`}
                    onClick={() => handleStartRename(book)}
                  >
                    <IonIcon icon={createOutline} aria-hidden="true" />
                    Rename
                  </button>
                  <button
                    type="button"
                    className="br-btn br-btn--ghost"
                    aria-label={`Remove ${book.title} from library`}
                    onClick={() => {
                      setEditingBookId(null);
                      setConfirmRemoveId(book.id);
                    }}
                  >
                    <IonIcon icon={trashOutline} aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </>
    );
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle className="br-header-title">{appName}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <ScreenContainer id="main-content" wide ariaLabel="Library">
          <div className="br-library-toolbar">
            <div>
              <h1 className="br-page-heading">Library</h1>
              <p className="br-page-lead" style={{ marginBottom: 0 }}>
                Offline-first reading shelf for your own PDF books.
              </p>
            </div>
            <button
              type="button"
              className="br-btn br-btn--primary"
              onClick={handleImport}
              disabled={isImporting}
            >
              <IonIcon icon={addOutline} aria-hidden="true" />
              {isImporting ? 'Importing…' : 'Import PDF'}
            </button>
          </div>

          {notice ? (
            <div
              role={notice.tone === 'error' ? 'alert' : 'status'}
              aria-live={notice.tone === 'error' ? 'assertive' : 'polite'}
              className={`br-notice br-notice--${notice.tone}`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                className="br-btn br-btn--ghost"
                aria-label="Dismiss notice"
                onClick={() => setNotice(null)}
              >
                Dismiss
              </button>
            </div>
          ) : null}

          {renderContent()}
        </ScreenContainer>
      </IonContent>
    </IonPage>
  );
}

export default LibraryPage;
