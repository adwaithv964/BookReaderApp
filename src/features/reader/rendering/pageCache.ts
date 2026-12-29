import type { PdfPageCacheStats, RenderedPageResult } from './types';

export interface PageCacheOptions {
  /** Maximum cached pages (e.g. visible page + +/-1 adjacent window = 3-5). */
  readonly maxEntries?: number;
  /** Maximum estimated RGBA bitmap bytes retained across cached canvases. */
  readonly maxBytes?: number;
  /** Optional hook invoked when an entry is evicted/cleared. */
  readonly onEvict?: (entry: RenderedPageResult) => void;
}

export const DEFAULT_CACHE_MAX_ENTRIES = 3;
export const DEFAULT_CACHE_MAX_BYTES = 24 * 1024 * 1024; // 24 MB RGBA budget

function releaseCanvasMemory(canvas: HTMLCanvasElement | undefined): void {
  if (!canvas) {
    return;
  }
  canvas.width = 0;
  canvas.height = 0;
}

/**
 * Computes which 1-indexed pages should be kept/prefetched around `currentPage`.
 */
export function getAdjacentPageWindow(
  currentPage: number,
  pageCount: number,
  radius: number = 1,
): number[] {
  if (pageCount <= 0) {
    return [];
  }
  const safeCurrent = Math.min(Math.max(1, Math.floor(currentPage)), pageCount);
  const safeRadius = Math.max(0, Math.floor(radius));
  const pages: number[] = [];
  for (let offset = -safeRadius; offset <= safeRadius; offset += 1) {
    const candidate = safeCurrent + offset;
    if (candidate >= 1 && candidate <= pageCount) {
      pages.push(candidate);
    }
  }
  return pages;
}

/**
 * Bounded LRU cache for rendered PDF page canvases.
 * Evicts least-recently-used pages when either `maxEntries` or `maxBytes` is
 * exceeded, and zeroes evicted canvas dimensions to release bitmap memory.
 */
export class PdfPageCache {
  private maxEntries: number;
  private maxBytes: number;
  private readonly onEvict?: (entry: RenderedPageResult) => void;
  private readonly store = new Map<string, RenderedPageResult>();
  private totalBytes = 0;
  private hits = 0;
  private misses = 0;
  private evictions = 0;

  constructor(options: PageCacheOptions = {}) {
    this.maxEntries = Math.max(1, options.maxEntries ?? DEFAULT_CACHE_MAX_ENTRIES);
    this.maxBytes = Math.max(1, options.maxBytes ?? DEFAULT_CACHE_MAX_BYTES);
    this.onEvict = options.onEvict;
  }

  get(key: string): RenderedPageResult | undefined {
    const existing = this.store.get(key);
    if (!existing) {
      this.misses += 1;
      return undefined;
    }
    this.hits += 1;
    // Refresh recency in Map iteration order.
    this.store.delete(key);
    this.store.set(key, existing);
    return existing;
  }

  has(key: string): boolean {
    return this.store.has(key);
  }

  set(key: string, entry: RenderedPageResult): void {
    const previous = this.store.get(key);
    if (previous) {
      this.store.delete(key);
      this.totalBytes -= previous.byteEstimate;
      if (previous.canvas !== entry.canvas) {
        releaseCanvasMemory(previous.canvas);
        this.onEvict?.(previous);
      }
    }

    // If a single rendered bitmap exceeds the entire byte budget, do not retain it.
    if (entry.byteEstimate > this.maxBytes) {
      this.evictions += 1;
      this.onEvict?.(entry);
      return;
    }

    this.store.set(key, entry);
    this.totalBytes += entry.byteEstimate;
    this.enforceBudget();
  }

  /**
   * Drops cached pages outside the allowed 1-indexed page set.
   */
  pruneOutsidePages(keepPages: ReadonlySet<number>): void {
    for (const [key, entry] of this.store.entries()) {
      if (!keepPages.has(entry.pageNumber)) {
        this.store.delete(key);
        this.totalBytes -= entry.byteEstimate;
        this.evictions += 1;
        releaseCanvasMemory(entry.canvas);
        this.onEvict?.(entry);
      }
    }
  }

  clear(): void {
    for (const entry of this.store.values()) {
      releaseCanvasMemory(entry.canvas);
      this.onEvict?.(entry);
    }
    this.store.clear();
    this.totalBytes = 0;
  }

  updateBudget(maxEntries: number, maxBytes: number): void {
    this.maxEntries = Math.max(1, maxEntries);
    this.maxBytes = Math.max(1, maxBytes);
    this.enforceBudget();
  }

  getStats(): PdfPageCacheStats {
    return {
      entries: this.store.size,
      totalBytes: Math.max(0, this.totalBytes),
      maxEntries: this.maxEntries,
      maxBytes: this.maxBytes,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
    };
  }

  private enforceBudget(): void {
    while (
      this.store.size > this.maxEntries ||
      this.totalBytes > this.maxBytes
    ) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      const oldest = this.store.get(oldestKey);
      this.store.delete(oldestKey);
      if (oldest) {
        this.totalBytes -= oldest.byteEstimate;
        this.evictions += 1;
        releaseCanvasMemory(oldest.canvas);
        this.onEvict?.(oldest);
      }
    }
  }
}

export function buildPageCacheKey(
  pageNumber: number,
  bucketWidth: number,
  dprBucket: number,
): string {
  return `p:${pageNumber}:w:${bucketWidth}:d:${dprBucket}`;
}
