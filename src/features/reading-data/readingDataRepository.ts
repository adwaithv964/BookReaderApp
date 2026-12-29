import { sanitizeDocumentTitle } from '../../platform/files/validation';
import {
  defaultDb,
  type BookReaderDatabase,
  type BookmarkRecord,
  type ReadingSessionRecord,
} from '../../platform/storage/db';

export type { BookmarkRecord, ReadingSessionRecord } from '../../platform/storage/db';

export const MAX_BOOKMARK_LABEL_LENGTH = 120;

export interface AddBookmarkInput {
  readonly bookId: string;
  readonly pageIndex: number;
  readonly label?: string;
  readonly createdAt?: number;
}

export interface ReadingDataCounts {
  readonly bookmarkCount: number;
  readonly sessionCount: number;
}

export interface ReadingSessionTracker {
  recordPageVisit(pageIndex: number): void;
  finish(endedAt?: number): Promise<ReadingSessionRecord | null>;
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function sanitizeBookmarkLabel(raw: string | undefined): string {
  if (!raw) {
    return '';
  }
  return sanitizeDocumentTitle(raw, { mode: 'displayTitle' }).slice(
    0,
    MAX_BOOKMARK_LABEL_LENGTH,
  );
}

export class ReadingDataRepository {
  private readonly db: BookReaderDatabase;

  constructor(db: BookReaderDatabase = defaultDb) {
    this.db = db;
  }

  async listBookmarks(bookId?: string): Promise<BookmarkRecord[]> {
    const records = bookId
      ? await this.db.bookmarks.where('bookId').equals(bookId).toArray()
      : await this.db.bookmarks.toArray();
    return records.sort((a, b) => {
      if (a.pageIndex !== b.pageIndex) {
        return a.pageIndex - b.pageIndex;
      }
      return b.createdAt - a.createdAt;
    });
  }

  async upsertBookmark(input: AddBookmarkInput): Promise<BookmarkRecord> {
    const safePageIndex = Math.max(
      0,
      Number.isFinite(input.pageIndex) ? Math.floor(input.pageIndex) : 0,
    );
    const label = sanitizeBookmarkLabel(input.label);

    const existing = await this.db.bookmarks
      .where('[bookId+pageIndex]')
      .equals([input.bookId, safePageIndex])
      .first();

    if (existing) {
      const updated: BookmarkRecord = {
        ...existing,
        label,
      };
      await this.db.bookmarks.put(updated);
      return updated;
    }

    const record: BookmarkRecord = {
      id: generateId('bm'),
      bookId: input.bookId,
      pageIndex: safePageIndex,
      label,
      createdAt: input.createdAt ?? Date.now(),
    };
    await this.db.bookmarks.add(record);
    return record;
  }

  async removeBookmark(id: string): Promise<void> {
    await this.db.bookmarks.delete(id);
  }

  async clearBookmarksForBook(bookId: string): Promise<void> {
    await this.db.bookmarks.where('bookId').equals(bookId).delete();
  }

  /**
   * Starts a local-only reading session tracker that records only timestamps
   * and the count of distinct pages visited. Never records document content.
   */
  startSession(
    bookId: string,
    initialPageIndex: number,
    startedAt: number = Date.now(),
  ): ReadingSessionTracker {
    const visited = new Set<number>([Math.max(0, Math.floor(initialPageIndex))]);
    let finished = false;

    return {
      recordPageVisit(pageIndex: number) {
        if (finished || !Number.isFinite(pageIndex) || pageIndex < 0) {
          return;
        }
        visited.add(Math.floor(pageIndex));
      },
      finish: async (endedAt: number = Date.now()) => {
        if (finished) {
          return null;
        }
        finished = true;
        const safeEndedAt = Math.max(startedAt, endedAt);
        const record: ReadingSessionRecord = {
          id: generateId('rs'),
          bookId,
          startedAt,
          endedAt: safeEndedAt,
          pagesVisited: visited.size,
        };
        await this.db.readingSessions.add(record);
        return record;
      },
    };
  }

  async listSessions(bookId?: string): Promise<ReadingSessionRecord[]> {
    const records = bookId
      ? await this.db.readingSessions.where('bookId').equals(bookId).toArray()
      : await this.db.readingSessions.toArray();
    return records.sort((a, b) => b.startedAt - a.startedAt);
  }

  async getCounts(): Promise<ReadingDataCounts> {
    const [bookmarkCount, sessionCount] = await Promise.all([
      this.db.bookmarks.count(),
      this.db.readingSessions.count(),
    ]);
    return { bookmarkCount, sessionCount };
  }

  /**
   * Clears bookmarks and local reading sessions while keeping library entries
   * and original PDF files untouched.
   */
  async clearAllReadingData(): Promise<void> {
    await this.db.transaction(
      'rw',
      this.db.bookmarks,
      this.db.readingSessions,
      async () => {
        await this.db.bookmarks.clear();
        await this.db.readingSessions.clear();
      },
    );
  }
}

export const defaultReadingDataRepository = new ReadingDataRepository();
