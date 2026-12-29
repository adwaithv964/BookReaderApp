import Dexie, { type Table } from 'dexie';
import type { DocumentReference } from '../files/types';

export interface BookRecord {
  readonly id: string;
  readonly fingerprint: string;
  readonly stableDocumentReference: DocumentReference;
  readonly originalName: string;
  readonly title: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly pageCount: number | null;
  readonly addedAt: number;
  readonly lastOpenedAt: number | null;
  readonly lastPageIndex: number;
}

export interface BookmarkRecord {
  readonly id: string;
  readonly bookId: string;
  readonly pageIndex: number; // 0-indexed
  readonly label: string;
  readonly createdAt: number;
}

/**
 * Local-only reading session aggregate.
 * Privacy boundary: stores timestamps and unique page count integer only.
 * Never stores document text, titles, notes, or sends data off-device.
 */
export interface ReadingSessionRecord {
  readonly id: string;
  readonly bookId: string;
  readonly startedAt: number;
  readonly endedAt: number;
  readonly pagesVisited: number;
}

export const BOOK_READER_DB_NAME = 'ebookreader-db';
export const BOOK_READER_DB_SCHEMA_VERSION = 2;

export class BookReaderDatabase extends Dexie {
  books!: Table<BookRecord, string>;
  bookmarks!: Table<BookmarkRecord, string>;
  readingSessions!: Table<ReadingSessionRecord, string>;

  constructor(name: string = BOOK_READER_DB_NAME) {
    super(name);

    // Schema v1 preserved verbatim for clean in-place upgrades.
    this.version(1).stores({
      books: 'id, &fingerprint, addedAt, lastOpenedAt, title',
    });

    // Schema v2 adds bookmarks and local-only aggregate readingSessions.
    this.version(2)
      .stores({
        books: 'id, &fingerprint, addedAt, lastOpenedAt, title',
        bookmarks: 'id, bookId, [bookId+pageIndex], createdAt',
        readingSessions: 'id, bookId, startedAt',
      })
      .upgrade(async (tx) => {
        await tx
          .table('books')
          .toCollection()
          .modify((book: { lastPageIndex?: number; pageCount?: number | null }) => {
            if (
              typeof book.lastPageIndex !== 'number' ||
              !Number.isFinite(book.lastPageIndex) ||
              book.lastPageIndex < 0
            ) {
              book.lastPageIndex = 0;
            } else {
              book.lastPageIndex = Math.floor(book.lastPageIndex);
            }
            if (
              book.pageCount !== null &&
              (typeof book.pageCount !== 'number' ||
                !Number.isFinite(book.pageCount) ||
                book.pageCount <= 0)
            ) {
              book.pageCount = null;
            }
          });
      });
  }
}

export const defaultDb = new BookReaderDatabase();
