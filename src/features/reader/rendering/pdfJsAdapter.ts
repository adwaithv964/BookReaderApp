import {
  getDocument,
  GlobalWorkerOptions,
  PasswordResponses,
  RenderingCancelledException,
  type PDFDocumentLoadingTask,
  type PDFDocumentProxy,
  type RenderTask,
} from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import {
  PdfDocumentError,
  type PdfDocumentAdapter,
  type PdfOpenOptions,
  type PdfRenderHandle,
  type PdfRenderRequest,
  type RenderedPageResult,
} from './types';

export const DEFAULT_MAX_DPR = 2;
export const DEFAULT_MAX_SCALE = 3;

let workerConfigured = false;

export function ensurePdfWorkerConfigured(): void {
  if (workerConfigured) {
    return;
  }
  if (!GlobalWorkerOptions.workerSrc) {
    GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  }
  workerConfigured = true;
}

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export function computeRenderScale(
  unscaledWidth: number,
  containerWidth: number,
  devicePixelRatio: number,
  maxScale: number = DEFAULT_MAX_SCALE,
  maxDevicePixelRatio: number = DEFAULT_MAX_DPR,
): { readonly cssScale: number; readonly cappedDpr: number } {
  const safePageWidth = unscaledWidth > 0 ? unscaledWidth : 612;
  const safeContainerWidth = Math.max(120, containerWidth);
  const rawCssScale = safeContainerWidth / safePageWidth;
  const cssScale = Math.min(Math.max(0.25, rawCssScale), maxScale);
  const rawDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const cappedDpr = Math.min(Math.max(1, rawDpr), maxDevicePixelRatio);
  return { cssScale, cappedDpr };
}

export function mapPdfJsError(err: unknown): PdfDocumentError {
  if (err instanceof PdfDocumentError) {
    return err;
  }
  if (err instanceof RenderingCancelledException) {
    return new PdfDocumentError('cancelled', 'Page rendering was cancelled.');
  }
  if (err && typeof err === 'object') {
    const named = err as { name?: string; code?: number; message?: string };
    if (named.name === 'PasswordException') {
      if (named.code === PasswordResponses.INCORRECT_PASSWORD) {
        return new PdfDocumentError(
          'password-incorrect',
          'That password did not unlock this PDF. Please try again.',
        );
      }
      return new PdfDocumentError(
        'password-required',
        'This PDF is password-protected. Enter the password to open it.',
      );
    }
    if (
      named.name === 'InvalidPDFException' ||
      named.name === 'FormatError' ||
      named.name === 'MissingPDFException'
    ) {
      return new PdfDocumentError(
        'corrupt-pdf',
        'This PDF appears corrupted or unreadable.',
      );
    }
    if (named.name === 'AbortException') {
      return new PdfDocumentError('cancelled', 'Operation was cancelled.');
    }
    if (named.name === 'UnexpectedResponseException') {
      return new PdfDocumentError(
        'file-access-error',
        'Could not read bytes from the selected PDF.',
      );
    }
  }
  return new PdfDocumentError(
    'render-error',
    'Could not open or render this PDF document.',
  );
}

class PdfJsDocumentAdapter implements PdfDocumentAdapter {
  readonly pageCount: number;
  readonly loadTimeMs: number;
  private readonly pdf: PDFDocumentProxy;
  private destroyed = false;

  constructor(pdf: PDFDocumentProxy, loadTimeMs: number) {
    this.pdf = pdf;
    this.pageCount = pdf.numPages;
    this.loadTimeMs = loadTimeMs;
  }

  renderPage(request: PdfRenderRequest): PdfRenderHandle {
    const canvas = document.createElement('canvas');
    return this.renderPageToCanvas(request, canvas);
  }

  renderPageToCanvas(
    request: PdfRenderRequest,
    canvas: HTMLCanvasElement,
  ): PdfRenderHandle {
    let cancelled = false;
    let activeTask: RenderTask | null = null;

    const cancel = () => {
      cancelled = true;
      if (activeTask) {
        activeTask.cancel();
      }
    };

    const promise = (async (): Promise<RenderedPageResult> => {
      if (this.destroyed || cancelled) {
        throw new PdfDocumentError('cancelled', 'Page rendering was cancelled.');
      }

      const safePage = Math.floor(request.pageNumber);
      if (safePage < 1 || safePage > this.pageCount) {
        throw new PdfDocumentError(
          'render-error',
          `Page ${safePage} is out of bounds (1-${this.pageCount}).`,
        );
      }

      try {
        const page = await this.pdf.getPage(safePage);
        if (this.destroyed || cancelled) {
          throw new PdfDocumentError('cancelled', 'Page rendering was cancelled.');
        }

        const baseViewport = page.getViewport({ scale: 1 });
        const { cssScale, cappedDpr } = computeRenderScale(
          baseViewport.width,
          request.containerWidth,
          request.devicePixelRatio,
          request.maxScale ?? DEFAULT_MAX_SCALE,
          request.maxDevicePixelRatio ?? DEFAULT_MAX_DPR,
        );

        const cssViewport = page.getViewport({ scale: cssScale });
        const renderViewport = page.getViewport({ scale: cssScale * cappedDpr });

        const pixelWidth = Math.max(1, Math.floor(renderViewport.width));
        const pixelHeight = Math.max(1, Math.floor(renderViewport.height));
        const cssWidth = Math.max(1, Math.round(cssViewport.width));
        const cssHeight = Math.max(1, Math.round(cssViewport.height));

        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = `${cssHeight}px`;

        activeTask = page.render({
          canvas,
          viewport: renderViewport,
          intent: 'display',
        });

        await activeTask.promise;
        activeTask = null;

        if (this.destroyed || cancelled) {
          throw new PdfDocumentError('cancelled', 'Page rendering was cancelled.');
        }

        return {
          pageNumber: safePage,
          width: cssWidth,
          height: cssHeight,
          pixelWidth,
          pixelHeight,
          byteEstimate: pixelWidth * pixelHeight * 4,
          canvas,
        };
      } catch (err) {
        activeTask = null;
        if (cancelled) {
          throw new PdfDocumentError('cancelled', 'Page rendering was cancelled.');
        }
        throw mapPdfJsError(err);
      }
    })();

    return { promise, cancel };
  }

  async destroy(): Promise<void> {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    await this.pdf.cleanup(false);
    await this.pdf.loadingTask.destroy();
  }
}

/**
 * Opens a local PDF byte array using Mozilla PDF.js (legacy build for broader
 * Android WebView compatibility) with offline-safe and hardened init flags.
 */
export async function openPdfFromBytes(
  bytes: Uint8Array,
  options: PdfOpenOptions = {},
): Promise<PdfDocumentAdapter> {
  if (bytes.byteLength === 0) {
    throw new PdfDocumentError('empty-pdf', 'This PDF file is empty.');
  }

  ensurePdfWorkerConfigured();
  const startedAt = nowMs();

  // Pass a copy so PDF.js worker transfers cannot detach caller buffers.
  const dataCopy = new Uint8Array(bytes);
  let loadingTask: PDFDocumentLoadingTask | null = null;

  const abortListener = () => {
    void loadingTask?.destroy();
  };
  if (options.signal) {
    if (options.signal.aborted) {
      throw new PdfDocumentError('cancelled', 'Document loading was cancelled.');
    }
    options.signal.addEventListener('abort', abortListener, { once: true });
  }

  try {
    loadingTask = getDocument({
      data: dataCopy,
      password: options.password,
      enableXfa: false,
      useWorkerFetch: false,
      disableAutoFetch: true,
      stopAtErrors: false,
    });

    const pdf = await loadingTask.promise;
    if (options.signal?.aborted) {
      await loadingTask.destroy();
      throw new PdfDocumentError('cancelled', 'Document loading was cancelled.');
    }
    if (pdf.numPages <= 0) {
      await loadingTask.destroy();
      throw new PdfDocumentError('empty-pdf', 'This PDF contains no pages.');
    }

    return new PdfJsDocumentAdapter(pdf, nowMs() - startedAt);
  } catch (err) {
    if (options.signal?.aborted) {
      throw new PdfDocumentError('cancelled', 'Document loading was cancelled.');
    }
    throw mapPdfJsError(err);
  } finally {
    options.signal?.removeEventListener('abort', abortListener);
  }
}

export async function openPdfFromFile(
  file: File,
  options: PdfOpenOptions = {},
): Promise<PdfDocumentAdapter> {
  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    throw new PdfDocumentError(
      'file-access-error',
      'Could not read the selected PDF file from this device.',
    );
  }
  return openPdfFromBytes(new Uint8Array(buffer), options);
}
