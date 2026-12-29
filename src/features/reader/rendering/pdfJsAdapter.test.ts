import { GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  computeRenderScale,
  DEFAULT_MAX_DPR,
  DEFAULT_MAX_SCALE,
  mapPdfJsError,
  openPdfFromBytes,
} from './pdfJsAdapter';
import {
  buildCorruptPdf,
  buildPasswordProtectedPdf,
  buildSyntheticPdf,
  buildTruncatedPdf,
} from './syntheticPdf';
import { PdfDocumentError } from './types';

beforeAll(() => {
  const workerPath = `${process.cwd().replace(/\\/g, '/')}/node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs`;
  GlobalWorkerOptions.workerSrc = workerPath.startsWith('/')
    ? `file://${workerPath}`
    : `file:///${workerPath}`;
});

describe('pdfJsAdapter', () => {
  it('caps DPR and CSS scale safely for low-memory devices', () => {
    const highDpr = computeRenderScale(612, 360, 4);
    expect(highDpr.cappedDpr).toBe(DEFAULT_MAX_DPR);
    expect(highDpr.cssScale).toBeCloseTo(360 / 612, 3);

    const hugeContainer = computeRenderScale(200, 4000, 1);
    expect(hugeContainer.cssScale).toBe(DEFAULT_MAX_SCALE);

    const invalidDpr = computeRenderScale(612, 612, Number.NaN);
    expect(invalidDpr.cappedDpr).toBe(1);
  });

  it('maps PDF.js password, corrupt, and cancel errors to typed PdfDocumentError', () => {
    const needPw = mapPdfJsError({ name: 'PasswordException', code: 1 });
    expect(needPw.code).toBe('password-required');

    const badPw = mapPdfJsError({ name: 'PasswordException', code: 2 });
    expect(badPw.code).toBe('password-incorrect');

    const corrupt = mapPdfJsError({ name: 'InvalidPDFException' });
    expect(corrupt.code).toBe('corrupt-pdf');

    const aborted = mapPdfJsError({ name: 'AbortException' });
    expect(aborted.code).toBe('cancelled');
  });

  it('rejects empty and malformed PDF bytes cleanly', async () => {
    await expect(openPdfFromBytes(new Uint8Array([]))).rejects.toMatchObject({
      code: 'empty-pdf',
    });

    const garbage = new TextEncoder().encode('not a real pdf document at all');
    await expect(openPdfFromBytes(garbage)).rejects.toBeInstanceOf(
      PdfDocumentError,
    );
  });

  it('opens a 1-page valid PDF and cleans up on destroy()', async () => {
    const bytes = buildSyntheticPdf(1);
    const adapter = await openPdfFromBytes(bytes);
    expect(adapter.pageCount).toBe(1);
    expect(adapter.loadTimeMs).toBeGreaterThanOrEqual(0);
    await adapter.destroy();
  });

  it('opens a large 200-page synthetic PDF with lazy metadata load and rejects out-of-bounds page', async () => {
    const bytes = buildSyntheticPdf(200);
    const adapter = await openPdfFromBytes(bytes);
    expect(adapter.pageCount).toBe(200);
    console.info(
      `[phase-09-benchmark] 200-page synthetic PDF (${bytes.byteLength} B) opened in ${adapter.loadTimeMs.toFixed(1)} ms`,
    );

    const handle = adapter.renderPage({
      pageNumber: 999,
      containerWidth: 400,
      devicePixelRatio: 2,
    });
    await expect(handle.promise).rejects.toMatchObject({
      code: 'render-error',
    });

    await adapter.destroy();
  });

  it('rejects corrupt and truncated PDFs with valid %PDF- headers cleanly', async () => {
    await expect(openPdfFromBytes(buildCorruptPdf())).rejects.toBeInstanceOf(
      PdfDocumentError,
    );
    await expect(openPdfFromBytes(buildTruncatedPdf())).rejects.toBeInstanceOf(
      PdfDocumentError,
    );
  });

  it('maps real encrypted /Encrypt PDF fixture to password-required', async () => {
    await expect(
      openPdfFromBytes(buildPasswordProtectedPdf()),
    ).rejects.toMatchObject({
      code: 'password-required',
    });
  });

  it('honors pre-aborted AbortSignal before opening document', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      openPdfFromBytes(buildSyntheticPdf(1), { signal: controller.signal }),
    ).rejects.toMatchObject({ code: 'cancelled' });
  });
});
