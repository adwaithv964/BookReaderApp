import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BookReaderDatabase } from '../../platform/storage/db';
import { BookRepository } from '../../platform/storage/bookRepository';
import {
  MAX_BOOKMARK_LABEL_LENGTH,
  ReadingDataRepository,
} from './readingDataRepository';

describe('ReadingDataRepository & Dexie v1 -> v2 migration', () => {
  let dbName: string;
  let db: BookReaderDatabase;
  let bookRepo: BookRepository;
  let dataRepo: ReadingDataRepository;

  beforeEach(() => {
    dbName = `ebookreader-rd-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    db = new BookReaderDatabase(dbName);
    bookRepo = new BookRepository(db);
    dataRepo = new ReadingDataRepository(db);
  });

  afterEach(async () => {
    await db.delete();
  });

  it('migrates a real Dexie v1 database to v2 without losing books and normalizes progress fields', async () => {
    const legacyDbName = `ebookreader-v1-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const v1 = new Dexie(legacyDbName);
    v1.version(1).stores({
      books: 'id, &fingerprint, addedAt, lastOpenedAt, title',
    });
    await v1.open();
    await v1.table('books').add({
      id: 'legacy-1',
      fingerprint: 'file:old::512',
      stableDocumentReference: {
        kind: 'web-session-file',
        uri: 'session://legacy-1',
        persisted: false,
      },
      originalName: 'Old.pdf',
      title: 'Old Book',
      mimeType: 'application/pdf',
      sizeBytes: 512,
      pageCount: -5,
      addedAt: 1000,
      lastOpenedAt: null,
      lastPageIndex: -3,
    });
    v1.close();

    const upgraded = new BookReaderDatabase(legacyDbName);
    const upgradedBooks = new BookRepository(upgraded);
    const upgradedData = new ReadingDataRepository(upgraded);

    const book = await upgradedBooks.getBookById('legacy-1');
    expect(book?.title).toBe('Old Book');
    expect(book?.lastPageIndex).toBe(0);
    expect(book?.pageCount).toBeNull();

    await upgradedData.upsertBookmark({
      bookId: 'legacy-1',
      pageIndex: 4,
      label: 'Chapter 1',
    });
    expect(await upgradedData.listBookmarks('legacy-1')).toHaveLength(1);

    await upgraded.delete();
  });

  it('persists and clamps reading progress across repository reopen', async () => {
    await bookRepo.addBook({
      id: 'b1',
      fingerprint: 'file:b1::100',
      stableDocumentReference: {
        kind: 'web-session-file',
        uri: 'session://b1',
        persisted: false,
      },
      originalName: 'B1.pdf',
      title: 'Book One',
      mimeType: 'application/pdf',
      sizeBytes: 100,
    });

    await bookRepo.updateReadingProgress('b1', 7, 10, 5000);
    let loaded = await bookRepo.getBookById('b1');
    expect(loaded?.lastPageIndex).toBe(7);
    expect(loaded?.pageCount).toBe(10);
    expect(loaded?.lastOpenedAt).toBe(5000);

    await bookRepo.updateReadingProgress('b1', 99, 10, 6000);
    loaded = await bookRepo.getBookById('b1');
    expect(loaded?.lastPageIndex).toBe(9);
  });

  it('upserts bookmarks with sanitized labels and prevents duplicate page entries', async () => {
    const first = await dataRepo.upsertBookmark({
      bookId: 'b1',
      pageIndex: 2,
      label: '  <b>Key quote</b>\u202E  ',
    });
    expect(first.label).toBe('bKey quote/b');

    const updated = await dataRepo.upsertBookmark({
      bookId: 'b1',
      pageIndex: 2,
      label: 'x'.repeat(250),
    });
    expect(updated.id).toBe(first.id);
    expect(updated.label.length).toBe(MAX_BOOKMARK_LABEL_LENGTH);

    expect(await dataRepo.listBookmarks('b1')).toHaveLength(1);
    await dataRepo.removeBookmark(first.id);
    expect(await dataRepo.listBookmarks('b1')).toHaveLength(0);
  });

  it('tracks aggregate reading session counts only (no document text)', async () => {
    const tracker = dataRepo.startSession('b1', 0, 1000);
    tracker.recordPageVisit(1);
    tracker.recordPageVisit(1); // duplicate ignored
    tracker.recordPageVisit(2);
    const saved = await tracker.finish(4000);

    expect(saved).not.toBeNull();
    expect(saved?.pagesVisited).toBe(3);
    expect(saved?.startedAt).toBe(1000);
    expect(saved?.endedAt).toBe(4000);
    expect(Object.keys(saved ?? {})).toEqual([
      'id',
      'bookId',
      'startedAt',
      'endedAt',
      'pagesVisited',
    ]);
    // Calling finish twice does not double-save.
    expect(await tracker.finish(5000)).toBeNull();
  });

  it('cascades deletion on removeBook and keeps books on clearAllReadingData', async () => {
    await bookRepo.addBook({
      id: 'b1',
      fingerprint: 'file:b1::1',
      stableDocumentReference: { kind: 'web-session-file', uri: 'session://1', persisted: false },
      originalName: '1.pdf',
      title: 'One',
      mimeType: 'application/pdf',
      sizeBytes: 100,
    });
    await bookRepo.addBook({
      id: 'b2',
      fingerprint: 'file:b2::2',
      stableDocumentReference: { kind: 'web-session-file', uri: 'session://2', persisted: false },
      originalName: '2.pdf',
      title: 'Two',
      mimeType: 'application/pdf',
      sizeBytes: 100,
    });
    await dataRepo.upsertBookmark({ bookId: 'b1', pageIndex: 0, label: 'Start' });
    await dataRepo.upsertBookmark({ bookId: 'b2', pageIndex: 1, label: 'Keep' });
    await dataRepo.startSession('b1', 0, 100).finish(200);
    await dataRepo.startSession('b2', 0, 100).finish(200);

    await bookRepo.removeBook('b1');
    expect(await dataRepo.listBookmarks('b1')).toHaveLength(0);
    expect(await dataRepo.listSessions('b1')).toHaveLength(0);
    expect(await dataRepo.listBookmarks('b2')).toHaveLength(1);

    await dataRepo.clearAllReadingData();
    expect(await dataRepo.getCounts()).toEqual({
      bookmarkCount: 0,
      sessionCount: 0,
    });
    expect(await bookRepo.getBookById('b2')).toBeDefined();
  });
});
