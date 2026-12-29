import { describe, expect, it, vi } from 'vitest';
import {
  buildPageCacheKey,
  getAdjacentPageWindow,
  PdfPageCache,
} from './pageCache';
import type { RenderedPageResult } from './types';

function makePage(pageNumber: number, byteEstimate: number): RenderedPageResult {
  const canvas = document.createElement('canvas');
  canvas.width = 100;
  canvas.height = 100;
  return {
    pageNumber,
    width: 100,
    height: 100,
    pixelWidth: 100,
    pixelHeight: 100,
    byteEstimate,
    canvas,
  };
}

describe('PdfPageCache', () => {
  it('computes bounded adjacent page window safely', () => {
    expect(getAdjacentPageWindow(1, 5, 1)).toEqual([1, 2]);
    expect(getAdjacentPageWindow(3, 5, 1)).toEqual([2, 3, 4]);
    expect(getAdjacentPageWindow(5, 5, 1)).toEqual([4, 5]);
    expect(getAdjacentPageWindow(10, 3, 1)).toEqual([2, 3]);
    expect(getAdjacentPageWindow(1, 0, 1)).toEqual([]);
  });

  it('evicts least-recently-used pages and releases canvas memory on maxEntries', () => {
    const onEvict = vi.fn();
    const cache = new PdfPageCache({ maxEntries: 3, maxBytes: 10_000, onEvict });

    const p1 = makePage(1, 100);
    const p2 = makePage(2, 100);
    const p3 = makePage(3, 100);
    const p4 = makePage(4, 100);

    cache.set(buildPageCacheKey(1, 320, 1), p1);
    cache.set(buildPageCacheKey(2, 320, 1), p2);
    cache.set(buildPageCacheKey(3, 320, 1), p3);

    // Touch page 1 so page 2 becomes least recently used.
    expect(cache.get(buildPageCacheKey(1, 320, 1))).toBe(p1);
    expect(cache.get(buildPageCacheKey(9, 320, 1))).toBeUndefined();

    cache.set(buildPageCacheKey(4, 320, 1), p4);

    expect(cache.has(buildPageCacheKey(2, 320, 1))).toBe(false);
    expect(cache.has(buildPageCacheKey(1, 320, 1))).toBe(true);
    expect(p2.canvas.width).toBe(0);
    expect(p2.canvas.height).toBe(0);
    expect(onEvict).toHaveBeenCalledTimes(1);

    const stats = cache.getStats();
    expect(stats.entries).toBe(3);
    expect(stats.hits).toBe(1);
    expect(stats.misses).toBe(1);
    expect(stats.evictions).toBe(1);
  });

  it('enforces maxBytes budget strictly and skips oversized single pages', () => {
    const cache = new PdfPageCache({ maxEntries: 10, maxBytes: 500 });
    const p1 = makePage(1, 300);
    const p2 = makePage(2, 300);
    const huge = makePage(3, 900);

    cache.set('p1', p1);
    cache.set('p2', p2);
    expect(cache.has('p1')).toBe(false);
    expect(cache.has('p2')).toBe(true);
    expect(cache.getStats().totalBytes).toBe(300);

    cache.set('p3', huge);
    expect(cache.has('p3')).toBe(false);
    expect(cache.getStats().totalBytes).toBe(300);
  });

  it('prunes outside window and releases all canvases on clear()', () => {
    const cache = new PdfPageCache({ maxEntries: 5, maxBytes: 10_000 });
    const p1 = makePage(1, 100);
    const p2 = makePage(2, 100);
    const p3 = makePage(3, 100);

    cache.set('p1', p1);
    cache.set('p2', p2);
    cache.set('p3', p3);

    cache.pruneOutsidePages(new Set([2, 3]));
    expect(cache.has('p1')).toBe(false);
    expect(p1.canvas.width).toBe(0);
    expect(cache.getStats().entries).toBe(2);

    cache.clear();
    expect(cache.getStats().entries).toBe(0);
    expect(cache.getStats().totalBytes).toBe(0);
    expect(p2.canvas.width).toBe(0);
    expect(p3.canvas.width).toBe(0);
  });
});
