import {
  MAX_DISPLAY_TITLE_LENGTH,
  sanitizeDocumentTitle,
} from '../files/validation';
import { defaultDb, type BookReaderDatabase, type BookRecord } from './db';

export type { BookRecord } from './db';

export interface CreateBookInput {
  readonly id: string;
  readonly fingerprint: string;
  readonly stableDocumentReference: BookRecord['stableDocumentReference'];
  readonly originalName: string;
  readonly title: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly addedAt?: number;
}

export class BookRepository {
  private readonly db: BookReaderDatabase;

  constructor(db: BookReaderDatabase = defaultDb) {
    this.db = db;
  }

  async listBooks(): Promise<BookRecord[]> {
    const records = await this.db.books.toArray();
    return records.sort((a, b) => {
      const aKey = a.lastOpenedAt ?? a.addedAt;
      const bKey = b.lastOpenedAt ?? b.addedAt;
      return bKey - aKey;
    });
  }

  async getBookById(id: string): Promise<BookRecord | undefined> {
    return this.db.books.get(id);
  }

  async findByFingerprint(fingerprint: string): Promise<BookRecord | undefined> {
    return this.db.books.where('fingerprint').equals(fingerprint).first();
  }

  async addBook(input: CreateBookInput): Promise<BookRecord> {
    const record: BookRecord = {
      id: input.id,
      fingerprint: input.fingerprint,
      stableDocumentReference: { ...input.stableDocumentReference },
      originalName: input.originalName.slice(0, MAX_DISPLAY_TITLE_LENGTH),
      title: input.title,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      pageCount: null,
      addedAt: input.addedAt ?? Date.now(),
      lastOpenedAt: null,
      lastPageIndex: 0,
    };
    await this.db.books.add(record);
    return record;
  }

  /**
   * Renames display title stored in metadata only. Never mutates the original file.
   */
  async renameBook(id: string, nextRawTitle: string): Promise<BookRecord> {
    const sanitized = sanitizeDocumentTitle(nextRawTitle, {
      mode: 'displayTitle',
    });
    if (!sanitized) {
      throw new Error('Title cannot be empty.');
    }
    const existing = await this.db.books.get(id);
    if (!existing) {
      throw new Error('Book was not found in your library.');
    }
    const updated: BookRecord = { ...existing, title: sanitized };
    await this.db.books.put(updated);
    return updated;
  }

  /**
   * Removes the library entry along with its bookmarks and reading sessions.
   * Never deletes the original PDF file on disk.
   */
  async removeBook(id: string): Promise<void> {
    await this.db.transaction(
      'rw',
      this.db.books,
      this.db.bookmarks,
      this.db.readingSessions,
      async () => {
        await this.db.bookmarks.where('bookId').equals(id).delete();
        await this.db.readingSessions.where('bookId').equals(id).delete();
        await this.db.books.delete(id);
      },
    );
  }

  async touchBookOpened(id: string, openedAt: number = Date.now()): Promise<void> {
    const existing = await this.db.books.get(id);
    if (!existing) {
      return;
    }
    await this.db.books.put({ ...existing, lastOpenedAt: openedAt });
  }

  /**
   * Persists last-read 0-indexed page and optional total pageCount safely.
   */
  async updateReadingProgress(
    id: string,
    pageIndex: number,
    pageCount?: number | null,
    openedAt: number = Date.now(),
  ): Promise<void> {
    const existing = await this.db.books.get(id);
    if (!existing) {
      return;
    }
    const resolvedPageCount =
      pageCount !== undefined && pageCount !== null && Number.isFinite(pageCount) && pageCount > 0
        ? Math.floor(pageCount)
        : existing.pageCount;
    const rawIndex = Number.isFinite(pageIndex) ? Math.floor(pageIndex) : 0;
    const clampedIndex =
      resolvedPageCount && resolvedPageCount > 0
        ? Math.min(Math.max(0, rawIndex), resolvedPageCount - 1)
        : Math.max(0, rawIndex);

    await this.db.books.put({
      ...existing,
      lastPageIndex: clampedIndex,
      pageCount: resolvedPageCount,
      lastOpenedAt: openedAt,
    });
  }
}

export const defaultBookRepository = new BookRepository();
