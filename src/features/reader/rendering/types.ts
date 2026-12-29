export type PdfErrorCode =
  | 'password-required'
  | 'password-incorrect'
  | 'corrupt-pdf'
  | 'empty-pdf'
  | 'unsupported-pdf'
  | 'file-access-error'
  | 'render-error'
  | 'cancelled';

export class PdfDocumentError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message: string) {
    super(message);
    this.name = 'PdfDocumentError';
    this.code = code;
  }
}

export interface PdfRenderRequest {
  readonly pageNumber: number; // 1-indexed
  readonly containerWidth: number;
  readonly devicePixelRatio: number;
  readonly maxScale?: number;
  readonly maxDevicePixelRatio?: number;
}

export interface RenderedPageResult {
  readonly pageNumber: number;
  readonly width: number; // CSS pixels
  readonly height: number; // CSS pixels
  readonly pixelWidth: number; // backing bitmap pixels
  readonly pixelHeight: number; // backing bitmap pixels
  readonly byteEstimate: number;
  readonly canvas: HTMLCanvasElement;
}

export interface PdfRenderHandle {
  readonly promise: Promise<RenderedPageResult>;
  cancel(): void;
}

export interface PdfDocumentAdapter {
  readonly pageCount: number;
  readonly loadTimeMs: number;
  renderPage(request: PdfRenderRequest): PdfRenderHandle;
  renderPageToCanvas(
    request: PdfRenderRequest,
    canvas: HTMLCanvasElement,
  ): PdfRenderHandle;
  destroy(): Promise<void>;
}

export interface PdfOpenOptions {
  readonly password?: string;
  readonly signal?: AbortSignal;
}

export interface PdfPageCacheStats {
  readonly entries: number;
  readonly totalBytes: number;
  readonly maxEntries: number;
  readonly maxBytes: number;
  readonly hits: number;
  readonly misses: number;
  readonly evictions: number;
}
