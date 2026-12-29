import type {
  DocumentReference,
  FileImportErrorCode,
  PickedDocument,
} from './types';

export const PDF_MIME_TYPE = 'application/pdf';
export const PDF_HEADER_READ_BYTES = 1024;
export const MAX_DISPLAY_TITLE_LENGTH = 160;

// ASCII "%PDF-"
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d] as const;

// Control characters (C0/C1) and Unicode bidi override / isolate characters.
const UNSAFE_TITLE_CHARS = new RegExp(
  // eslint-disable-next-line no-control-regex
  '[\\u0000-\\u001F\\u007F-\\u009F\\u200E\\u200F\\u202A-\\u202E\\u2066-\\u2069]',
  'g',
);

const ALLOWED_PDF_MIME_TYPES = new Set([
  'application/pdf',
  'application/x-pdf',
  'application/octet-stream',
  '',
]);

export interface ValidationFailure {
  readonly ok: false;
  readonly code: FileImportErrorCode;
  readonly message: string;
}

export interface ValidationSuccess {
  readonly ok: true;
  readonly title: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly fingerprint: string;
}

export type ValidationResult = ValidationSuccess | ValidationFailure;

/**
 * Strips path segments, control characters, bidi overrides, and unsafe angle
 * brackets from an untrusted filename or user-entered display title.
 */
export function sanitizeDocumentTitle(
  raw: string,
  options?: {
    readonly stripPdfExtension?: boolean;
    readonly mode?: 'filename' | 'displayTitle';
  },
): string {
  const withoutControls = raw.replace(UNSAFE_TITLE_CHARS, ' ');
  const mode = options?.mode ?? 'filename';
  const normalized =
    mode === 'filename'
      ? (withoutControls.replace(/\\/g, '/').split('/').pop() ?? '')
      : withoutControls.replace(/\.\.+/g, ' ');
  const withoutTraversal = normalized.replace(/\.\.+/g, ' ');
  const withoutHtmlBrackets = withoutTraversal.replace(/[<>]/g, '');
  const collapsed = withoutHtmlBrackets.replace(/\s+/g, ' ').trim();
  const maybeStripped = options?.stripPdfExtension
    ? collapsed.replace(/\.pdf$/i, '').trim()
    : collapsed;
  return maybeStripped.slice(0, MAX_DISPLAY_TITLE_LENGTH).trim();
}

export function isAllowedDocumentReference(ref: DocumentReference): boolean {
  if (!ref.uri || ref.uri.trim().length === 0) {
    return false;
  }
  if (ref.kind === 'android-content-uri') {
    return ref.uri.startsWith('content://');
  }
  return ref.uri.startsWith('session://');
}

export function isAllowedPdfMimeOrName(mimeType: string, name: string): boolean {
  const normalizedMime = mimeType.trim().toLowerCase().split(';')[0] ?? '';
  const hasPdfExtension = /\.pdf$/i.test(name.trim());
  if (normalizedMime === 'application/pdf' || normalizedMime === 'application/x-pdf') {
    return true;
  }
  return ALLOWED_PDF_MIME_TYPES.has(normalizedMime) && hasPdfExtension;
}

/**
 * Checks whether "%PDF-" appears within the first 1024 bytes (allowing leading
 * whitespace or garbage bytes permitted by PDF readers per PDF 1.7 spec).
 */
export function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, PDF_HEADER_READ_BYTES) - PDF_MAGIC.length;
  for (let offset = 0; offset <= limit; offset += 1) {
    let matched = true;
    for (let i = 0; i < PDF_MAGIC.length; i += 1) {
      if (bytes[offset + i] !== PDF_MAGIC[i]) {
        matched = false;
        break;
      }
    }
    if (matched) {
      return true;
    }
  }
  return false;
}

/**
 * Computes a deterministic local duplicate-detection key without reading or
 * hashing the full PDF payload into memory.
 */
export function computeFileFingerprint(
  normalizedTitle: string,
  sizeBytes: number,
  reference: DocumentReference,
): string {
  if (reference.kind === 'android-content-uri') {
    return `uri:${reference.uri}`;
  }
  return `file:${normalizedTitle.toLowerCase()}::${sizeBytes}`;
}

export async function validatePickedDocument(
  doc: PickedDocument,
): Promise<ValidationResult> {
  if (!isAllowedDocumentReference(doc.reference)) {
    return {
      ok: false,
      code: 'invalid-uri',
      message: 'The selected document reference is invalid or unsupported.',
    };
  }

  if (!Number.isFinite(doc.sizeBytes) || doc.sizeBytes < 0) {
    return {
      ok: false,
      code: 'invalid-size',
      message: 'The selected file reported an invalid size.',
    };
  }

  if (doc.sizeBytes === 0) {
    return {
      ok: false,
      code: 'empty-file',
      message: 'The selected file is empty and cannot be imported.',
    };
  }

  if (!isAllowedPdfMimeOrName(doc.mimeType, doc.name)) {
    return {
      ok: false,
      code: 'unsupported-type',
      message: 'Only PDF documents (.pdf) are supported in this version.',
    };
  }

  if (doc.readHeaderBytes) {
    let header: Uint8Array;
    try {
      header = await doc.readHeaderBytes(PDF_HEADER_READ_BYTES);
    } catch {
      return {
        ok: false,
        code: 'read-error',
        message: 'Could not read the selected file header to verify it is a valid PDF.',
      };
    }
    if (!hasPdfMagicHeader(header)) {
      return {
        ok: false,
        code: 'invalid-pdf-header',
        message:
          'This file does not start with a valid PDF header. It may be corrupted or renamed from another format.',
      };
    }
  }

  const sanitizedTitle =
    sanitizeDocumentTitle(doc.name, { stripPdfExtension: true }) ||
    'Untitled document';

  return {
    ok: true,
    title: sanitizedTitle,
    mimeType: PDF_MIME_TYPE,
    sizeBytes: Math.floor(doc.sizeBytes),
    fingerprint: computeFileFingerprint(
      sanitizedTitle,
      Math.floor(doc.sizeBytes),
      doc.reference,
    ),
  };
}

export function formatFileSize(sizeBytes: number): string {
  if (!Number.isFinite(sizeBytes) || sizeBytes < 0) {
    return 'Unknown size';
  }
  if (sizeBytes < 1024) {
    return `${Math.round(sizeBytes)} B`;
  }
  const kb = sizeBytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
  }
  return `${(mb / 1024).toFixed(2)} GB`;
}
