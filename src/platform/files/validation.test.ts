import { describe, expect, it } from 'vitest';
import {
  formatFileSize,
  hasPdfMagicHeader,
  isAllowedDocumentReference,
  isAllowedPdfMimeOrName,
  MAX_DISPLAY_TITLE_LENGTH,
  sanitizeDocumentTitle,
  validatePickedDocument,
} from './validation';

const encoder = new TextEncoder();

describe('document validation and security hardening', () => {
  it('sanitizes path traversal, HTML brackets, control chars, and bidi overrides', () => {
    expect(sanitizeDocumentTitle('../../etc/passwd<script>.pdf', { stripPdfExtension: true })).toBe(
      'passwdscript',
    );
    expect(sanitizeDocumentTitle('..\\..\\evil\u202Efdp.pdf', { stripPdfExtension: true })).toBe(
      'evil fdp',
    );
    expect(sanitizeDocumentTitle('Book\u0000Title\nHere.pdf', { stripPdfExtension: true })).toBe(
      'Book Title Here',
    );
    expect(sanitizeDocumentTitle('a'.repeat(300)).length).toBe(
      MAX_DISPLAY_TITLE_LENGTH,
    );
  });

  it('allows only content:// and session:// document references', () => {
    expect(
      isAllowedDocumentReference({
        kind: 'android-content-uri',
        uri: 'content://com.android.providers.downloads/document/1',
        persisted: false,
      }),
    ).toBe(true);
    expect(
      isAllowedDocumentReference({
        kind: 'android-content-uri',
        uri: 'file:///data/data/evil/secret',
        persisted: false,
      }),
    ).toBe(false);
    expect(
      isAllowedDocumentReference({
        kind: 'web-session-file',
        uri: 'javascript:alert(1)',
        persisted: false,
      }),
    ).toBe(false);
    expect(
      isAllowedDocumentReference({
        kind: 'web-session-file',
        uri: 'session://abc-123',
        persisted: false,
      }),
    ).toBe(true);
  });

  it('checks MIME types and .pdf extension accurately', () => {
    expect(isAllowedPdfMimeOrName('application/pdf', 'book.pdf')).toBe(true);
    expect(isAllowedPdfMimeOrName('application/octet-stream', 'book.pdf')).toBe(
      true,
    );
    expect(isAllowedPdfMimeOrName('', 'book.PDF')).toBe(true);
    expect(isAllowedPdfMimeOrName('text/html', 'index.html')).toBe(false);
    expect(isAllowedPdfMimeOrName('application/octet-stream', 'malware.exe')).toBe(
      false,
    );
  });

  it('detects %PDF- magic header and rejects spoofed non-PDF payloads', () => {
    expect(hasPdfMagicHeader(encoder.encode('%PDF-1.7\n'))).toBe(true);
    expect(hasPdfMagicHeader(encoder.encode('  \n%PDF-1.4\n'))).toBe(true);
    expect(hasPdfMagicHeader(encoder.encode('<html><script>alert(1)</script></html>'))).toBe(
      false,
    );
    expect(hasPdfMagicHeader(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]))).toBe(false);
    expect(hasPdfMagicHeader(new Uint8Array([]))).toBe(false);
  });

  it('rejects empty, invalid-size, unsupported, invalid-URI, and spoofed PDF files', async () => {
    const empty = await validatePickedDocument({
      name: 'empty.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 0,
      reference: { kind: 'web-session-file', uri: 'session://1', persisted: false },
    });
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.code).toBe('empty-file');

    const badSize = await validatePickedDocument({
      name: 'bad.pdf',
      mimeType: 'application/pdf',
      sizeBytes: Number.NaN,
      reference: { kind: 'web-session-file', uri: 'session://2', persisted: false },
    });
    expect(badSize.ok).toBe(false);
    if (!badSize.ok) expect(badSize.code).toBe('invalid-size');

    const badUri = await validatePickedDocument({
      name: 'ok.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1024,
      reference: { kind: 'android-content-uri', uri: 'http://evil/x.pdf', persisted: false },
    });
    expect(badUri.ok).toBe(false);
    if (!badUri.ok) expect(badUri.code).toBe('invalid-uri');

    const spoofed = await validatePickedDocument({
      name: 'fake.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 120,
      reference: { kind: 'web-session-file', uri: 'session://3', persisted: false },
      readHeaderBytes: async () => encoder.encode('MZ\x90\x00not a pdf'),
    });
    expect(spoofed.ok).toBe(false);
    if (!spoofed.ok) expect(spoofed.code).toBe('invalid-pdf-header');

    const valid = await validatePickedDocument({
      name: '../my-book.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      reference: { kind: 'web-session-file', uri: 'session://4', persisted: false },
      readHeaderBytes: async () => encoder.encode('%PDF-1.7\n'),
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.title).toBe('my-book');
      expect(valid.mimeType).toBe('application/pdf');
      expect(valid.sizeBytes).toBe(2048);
    }
  });

  it('formats file sizes safely', () => {
    expect(formatFileSize(-1)).toBe('Unknown size');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});
