export type DocumentReferenceKind = 'android-content-uri' | 'web-session-file';

export interface DocumentReference {
  readonly kind: DocumentReferenceKind;
  readonly uri: string;
  readonly persisted: boolean;
}

export type FileAccessStatus =
  | 'accessible'
  | 'relink-required'
  | 'permission-denied'
  | 'missing';

export interface PickedDocument {
  readonly name: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly reference: DocumentReference;
  /** Optional lazy slice reader to inspect only header bytes (never reads full PDF). */
  readonly readHeaderBytes?: (maxBytes: number) => Promise<Uint8Array>;
  /** Optional live browser File kept in memory for current session only. */
  readonly sessionFile?: File;
}

export type FileImportErrorCode =
  | 'unsupported-type'
  | 'empty-file'
  | 'invalid-pdf-header'
  | 'invalid-size'
  | 'invalid-uri'
  | 'permission-denied'
  | 'read-error';

export type PickDocumentResult =
  | { readonly status: 'picked'; readonly document: PickedDocument }
  | { readonly status: 'cancelled' }
  | { readonly status: 'permission-denied'; readonly message: string }
  | { readonly status: 'error'; readonly message: string };

export interface DocumentPickerAdapter {
  pickPdf(): Promise<PickDocumentResult>;
}
