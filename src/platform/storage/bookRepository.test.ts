import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BookReaderDatabase } from './db';
import { BookRepository } from './bookRepository';

describe('BookRepository (IndexedDB via Dexie)', () => {
  let dbName: string;
  let db: BookReaderDatabase;
  let repo: BookRepository;

  beforeEach(() => {
    dbName = `ebookreader-test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    db = new BookReaderDatabase(dbName);
    repo = new BookRepository(db);
  });

  afterEach(async () => {
    await db.delete();
  });

  it('persists book metadata across database re-instantiation without storing file blobs', async () => {
    const added = await repo.addBook({
      id: 'b1',
      fingerprint: 'file:clean code::1024',
      stableDocumentReference: {
        kind: 'web-session-file',
        uri: 'session://b1',
        persisted: false,
      },
      originalName: 'Clean Code.pdf',
      title: 'Clean Code',
      mimeType: 'application/pdf',
      sizeBytes: 1024,
      addedAt: 1000,
    });
    expect(added.lastPageIndex).toBe(0);
    expect(Object.keys(added)).not.toContain('blob');
    expect(Object.keys(added)).not.toContain('data');

    db.close();
    const reopened = new BookReaderDatabase(dbName);
    const reopenedRepo = new BookRepository(reopened);
    const list = await reopenedRepo.listBooks();
    expect(list).toHaveLength(1);
    expect(list[0]?.title).toBe('Clean Code');
    await reopened.close();
  });

  it('enforces unique fingerprint constraint', async () => {
    const base = {
      fingerprint: 'uri:content://doc/1',
      stableDocumentReference: {
        kind: 'android-content-uri' as const,
        uri: 'content://doc/1',
        persisted: false,
      },
      originalName: 'A.pdf',
      title: 'A',
      mimeType: 'application/pdf',
      sizeBytes: 500,
    };
    await repo.addBook({ ...base, id: '1' });
    await expect(repo.addBook({ ...base, id: '2' })).rejects.toThrow();
  });

  it('renames sanitized display title only and rejects empty titles', async () => {
    await repo.addBook({
      id: 'r1',
      fingerprint: 'file:sample::500',
      stableDocumentReference: {
        kind: 'web-session-file',
        uri: 'session://r1',
        persisted: false,
      },
      originalName: 'sample.pdf',
      title: 'sample',
      mimeType: 'application/pdf',
      sizeBytes: 500,
    });

    const renamed = await repo.renameBook('r1', '  <b>My Book</b>\u202E  ');
    expect(renamed.title).toBe('bMy Book/b');
    expect(renamed.originalName).toBe('sample.pdf');
    expect(renamed.stableDocumentReference.uri).toBe('session://r1');

    const withSlash = await repo.renameBook('r1', 'History / Philosophy');
    expect(withSlash.title).toBe('History / Philosophy');

    await expect(repo.renameBook('r1', '   \u0000  ')).rejects.toThrow(
      'Title cannot be empty.',
    );
  });

  it('removes library entry cleanly and sorts recently opened first', async () => {
    await repo.addBook({
      id: 'a',
      fingerprint: 'file:a::1',
      stableDocumentReference: { kind: 'web-session-file', uri: 'session://a', persisted: false },
      originalName: 'a.pdf',
      title: 'A',
      mimeType: 'application/pdf',
      sizeBytes: 100,
      addedAt: 1000,
    });
    await repo.addBook({
      id: 'b',
      fingerprint: 'file:b::2',
      stableDocumentReference: { kind: 'web-session-file', uri: 'session://b', persisted: false },
      originalName: 'b.pdf',
      title: 'B',
      mimeType: 'application/pdf',
      sizeBytes: 200,
      addedAt: 2000,
    });

    await repo.touchBookOpened('a', 5000);
    const ordered = await repo.listBooks();
    expect(ordered.map((b) => b.id)).toEqual(['a', 'b']);

    await repo.removeBook('a');
    expect(await repo.getBookById('a')).toBeUndefined();
    expect((await repo.listBooks()).map((b) => b.id)).toEqual(['b']);
  });
});
