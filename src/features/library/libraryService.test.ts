import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearSessionFiles,
  getSessionFile,
} from '../../platform/files/sessionFileRegistry';
import type { DocumentPickerAdapter } from '../../platform/files/types';
import { BookReaderDatabase } from '../../platform/storage/db';
import { BookRepository } from '../../platform/storage/bookRepository';
import { createLibraryService } from './libraryService';

const encoder = new TextEncoder();

describe('libraryService orchestration', () => {
  let db: BookReaderDatabase;
  let repo: BookRepository;

  beforeEach(() => {
    clearSessionFiles();
    db = new BookReaderDatabase(
      `ebookreader-svc-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    );
    repo = new BookRepository(db);
  });

  afterEach(async () => {
    clearSessionFiles();
    await db.delete();
  });

  it('imports a valid PDF, detects duplicates, and tracks session access', async () => {
    const file = new File(['%PDF-1.7\n'], 'Guide.pdf', {
      type: 'application/pdf',
    });
    const picker: DocumentPickerAdapter = {
      pickPdf: vi.fn().mockResolvedValue({
        status: 'picked',
        document: {
          name: 'Guide.pdf',
          mimeType: 'application/pdf',
          sizeBytes: file.size,
          reference: {
            kind: 'web-session-file',
            uri: 'session://guide-1',
            persisted: false,
          },
          readHeaderBytes: async () => encoder.encode('%PDF-1.7\n'),
          sessionFile: file,
        },
      }),
    };
    const service = createLibraryService(repo, picker);

    const first = await service.importPdf();
    expect(first.status).toBe('imported');
    if (first.status !== 'imported') return;

    expect(service.getAccessStatus(first.book)).toBe('accessible');
    expect(getSessionFile(first.book.id)).toBe(file);

    const second = await service.importPdf();
    expect(second.status).toBe('duplicate');
    expect((await service.listBooks()).length).toBe(1);

    // Simulate process restart clearing in-memory session file registry.
    clearSessionFiles();
    expect(service.getAccessStatus(first.book)).toBe('relink-required');
  });

  it('handles cancellation, permission denial, and invalid headers fail-securely', async () => {
    const cancelPicker: DocumentPickerAdapter = {
      pickPdf: async () => ({ status: 'cancelled' }),
    };
    expect((await createLibraryService(repo, cancelPicker).importPdf()).status).toBe(
      'cancelled',
    );

    const deniedPicker: DocumentPickerAdapter = {
      pickPdf: async () => ({
        status: 'permission-denied',
        message: 'Permission denied.',
      }),
    };
    expect((await createLibraryService(repo, deniedPicker).importPdf()).status).toBe(
      'permission-denied',
    );

    const badHeaderPicker: DocumentPickerAdapter = {
      pickPdf: async () => ({
        status: 'picked',
        document: {
          name: 'spoof.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 50,
          reference: {
            kind: 'web-session-file',
            uri: 'session://spoof',
            persisted: false,
          },
          readHeaderBytes: async () => encoder.encode('<html>not pdf</html>'),
        },
      }),
    };
    const invalid = await createLibraryService(repo, badHeaderPicker).importPdf();
    expect(invalid.status).toBe('invalid-file');
    expect(await serviceListCount(repo)).toBe(0);
  });

  it('marks unpersisted Android content:// URIs as relink-required honestly', () => {
    const picker: DocumentPickerAdapter = {
      pickPdf: async () => ({ status: 'cancelled' }),
    };
    const service = createLibraryService(repo, picker);
    expect(
      service.getAccessStatus({
        id: 'u1',
        fingerprint: 'uri:content://x',
        stableDocumentReference: {
          kind: 'android-content-uri',
          uri: 'content://x',
          persisted: false,
        },
        originalName: 'x.pdf',
        title: 'x',
        mimeType: 'application/pdf',
        sizeBytes: 100,
        pageCount: null,
        addedAt: 1,
        lastOpenedAt: null,
        lastPageIndex: 0,
      }),
    ).toBe('relink-required');
  });

  it('cleans up in-memory session file on removeBook', async () => {
    const file = new File(['%PDF-1.7\n'], 'RemoveMe.pdf', {
      type: 'application/pdf',
    });
    const picker: DocumentPickerAdapter = {
      pickPdf: async () => ({
        status: 'picked',
        document: {
          name: 'RemoveMe.pdf',
          mimeType: 'application/pdf',
          sizeBytes: file.size,
          reference: {
            kind: 'web-session-file',
            uri: 'session://rm-1',
            persisted: false,
          },
          readHeaderBytes: async () => encoder.encode('%PDF-1.7\n'),
          sessionFile: file,
        },
      }),
    };
    const service = createLibraryService(repo, picker);
    const imported = await service.importPdf();
    expect(imported.status).toBe('imported');
    if (imported.status !== 'imported') return;

    await service.removeBook(imported.book.id);
    expect(getSessionFile(imported.book.id)).toBeUndefined();
    expect(await repo.listBooks()).toHaveLength(0);
  });
});

async function serviceListCount(repo: BookRepository): Promise<number> {
  return (await repo.listBooks()).length;
}
