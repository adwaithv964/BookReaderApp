import { Capacitor } from '@capacitor/core';
import { createDocumentPicker } from '../../platform/files/documentPicker';
import { BookDocument } from '../../platform/files/nativeBookDocument';
import {
  getSessionFile,
  registerSessionFile,
  removeSessionFile,
} from '../../platform/files/sessionFileRegistry';
import type {
  DocumentPickerAdapter,
  FileAccessStatus,
  FileImportErrorCode,
} from '../../platform/files/types';
import { validatePickedDocument } from '../../platform/files/validation';
import {
  BookRepository,
  defaultBookRepository,
  type BookRecord,
} from '../../platform/storage/bookRepository';

export type ImportOutcome =
  | { readonly status: 'imported'; readonly book: BookRecord }
  | { readonly status: 'cancelled' }
  | { readonly status: 'duplicate'; readonly existing: BookRecord }
  | { readonly status: 'permission-denied'; readonly message: string }
  | {
      readonly status: 'invalid-file';
      readonly code: FileImportErrorCode;
      readonly message: string;
    }
  | { readonly status: 'storage-error'; readonly message: string };

export interface LibraryService {
  listBooks(): Promise<BookRecord[]>;
  getBookById?(id: string): Promise<BookRecord | undefined>;
  importPdf(): Promise<ImportOutcome>;
  renameBook(id: string, nextTitle: string): Promise<BookRecord>;
  removeBook(id: string): Promise<void>;
  markOpened(id: string): Promise<void>;
  updateProgress?(
    id: string,
    pageIndex: number,
    pageCount?: number | null,
  ): Promise<void>;
  getAccessStatus(book: BookRecord): FileAccessStatus;
}

function generateBookId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `book-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getBookAccessStatus(book: BookRecord): FileAccessStatus {
  if (book.stableDocumentReference.kind === 'web-session-file') {
    return getSessionFile(book.id) ? 'accessible' : 'relink-required';
  }
  // Android content:// URIs from ACTION_GET_CONTENT are not guaranteed to
  // persist across process restarts unless persistable permission is taken.
  return book.stableDocumentReference.persisted
    ? 'accessible'
    : 'relink-required';
}

export function createLibraryService(
  repository: BookRepository = defaultBookRepository,
  picker: DocumentPickerAdapter = createDocumentPicker(),
): LibraryService {
  return {
    listBooks() {
      return repository.listBooks();
    },

    getBookById(id: string) {
      return repository.getBookById(id);
    },

    async importPdf(): Promise<ImportOutcome> {
      const picked = await picker.pickPdf();
      if (picked.status === 'cancelled') {
        return { status: 'cancelled' };
      }
      if (picked.status === 'permission-denied') {
        return { status: 'permission-denied', message: picked.message };
      }
      if (picked.status === 'error') {
        return {
          status: 'invalid-file',
          code: 'read-error',
          message: picked.message,
        };
      }

      const validation = await validatePickedDocument(picked.document);
      if (!validation.ok) {
        return {
          status: 'invalid-file',
          code: validation.code,
          message: validation.message,
        };
      }

      try {
        const duplicate = await repository.findByFingerprint(
          validation.fingerprint,
        );
        if (duplicate) {
          // Refresh the live session handle if the user re-picked the same web PDF.
          if (picked.document.sessionFile) {
            registerSessionFile(duplicate.id, picked.document.sessionFile);
          }
          return { status: 'duplicate', existing: duplicate };
        }

        const id = generateBookId();
        const book = await repository.addBook({
          id,
          fingerprint: validation.fingerprint,
          stableDocumentReference: picked.document.reference,
          originalName: picked.document.name,
          title: validation.title,
          mimeType: validation.mimeType,
          sizeBytes: validation.sizeBytes,
        });

        if (picked.document.sessionFile) {
          registerSessionFile(book.id, picked.document.sessionFile);
        }

        return { status: 'imported', book };
      } catch {
        return {
          status: 'storage-error',
          message:
            'Could not save book metadata to local storage. Your original PDF was not changed.',
        };
      }
    },

    renameBook(id: string, nextTitle: string) {
      return repository.renameBook(id, nextTitle);
    },

    async removeBook(id: string) {
      const existing = await repository.getBookById(id);
      if (
        existing &&
        Capacitor.isNativePlatform() &&
        existing.stableDocumentReference.kind === 'android-content-uri' &&
        existing.stableDocumentReference.persisted
      ) {
        await BookDocument.releasePermission({
          uri: existing.stableDocumentReference.uri,
        }).catch(() => undefined);
      }
      removeSessionFile(id);
      await repository.removeBook(id);
    },

    markOpened(id: string) {
      return repository.touchBookOpened(id);
    },

    updateProgress(
      id: string,
      pageIndex: number,
      pageCount?: number | null,
    ) {
      return repository.updateReadingProgress(id, pageIndex, pageCount);
    },

    getAccessStatus: getBookAccessStatus,
  };
}

export const defaultLibraryService = createLibraryService();
