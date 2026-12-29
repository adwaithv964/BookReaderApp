import type { PdfPageFilter } from '../../settings/readerSettings';
import { computeCurlGeometry, type Point } from './paperCurlMath';

export interface DrawPaperCurlOptions {
  readonly ctx: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  /** The sheet physically staying flat underneath (revealed as top page curls away). */
  readonly underCanvas: HTMLCanvasElement | null;
  /** The sheet physically curling away / peeling back on top. */
  readonly topCanvas: HTMLCanvasElement;
  /** Dragged target coordinate for the peeling corner. */
  readonly target: Point;
  /** Starting corner on the top page (e.g. bottom-right or top-right for forward). */
  readonly corner: Point;
  /** Fixed spine X coordinate (0 = left spine fixed, width = right spine fixed). */
  readonly spineX: number;
  /** Active PDF page tone filter (matches paper color while keeping shadows dark). */
  readonly pageFilter?: PdfPageFilter;
  /** Optional explicit dark-mode override (derived from pageFilter if omitted). */
  readonly darkMode?: boolean;
}

interface PaperPalette {
  readonly pageBg: string;
  readonly underFallbackBg: string;
  readonly backfaceBg: string;
  readonly canvasFilter: string;
  readonly isDark: boolean;
}

function resolvePaperPalette(
  pageFilter: PdfPageFilter,
  darkMode?: boolean,
): PaperPalette {
  if (darkMode || pageFilter === 'invert-dark') {
    return {
      pageBg: '#1e1b18',
      underFallbackBg: '#161411',
      backfaceBg: '#2c2723',
      canvasFilter: 'invert(0.88) hue-rotate(180deg) contrast(0.95)',
      isDark: true,
    };
  }
  if (pageFilter === 'sepia') {
    return {
      pageBg: '#efe0c2',
      underFallbackBg: '#e4d2b0',
      backfaceBg: '#e8d7b8',
      canvasFilter: 'sepia(0.42) contrast(0.95) brightness(0.95)',
      isDark: false,
    };
  }
  if (pageFilter === 'paper') {
    return {
      pageBg: '#f6f1e6',
      underFallbackBg: '#ece5d6',
      backfaceBg: '#f1ebde',
      canvasFilter: 'sepia(0.14) contrast(0.97) brightness(0.98)',
      isDark: false,
    };
  }
  return {
    pageBg: '#fcfbf8',
    underFallbackBg: '#f1ede6',
    backfaceBg: '#f6f3ed',
    canvasFilter: 'none',
    isDark: false,
  };
}

function tracePoly(ctx: CanvasRenderingContext2D, poly: readonly Point[]): void {
  if (poly.length === 0) {
    return;
  }
  ctx.beginPath();
  ctx.moveTo(poly[0]!.x, poly[0]!.y);
  for (let i = 1; i < poly.length; i += 1) {
    ctx.lineTo(poly[i]!.x, poly[i]!.y);
  }
  ctx.closePath();
}

function drawFilteredCanvas(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  width: number,
  height: number,
  filterCss: string,
): void {
  if (source.width <= 0 || source.height <= 0) {
    return;
  }
  const supportsFilter = typeof ctx.filter === 'string';
  if (supportsFilter && filterCss !== 'none') {
    ctx.filter = filterCss;
  }
  ctx.drawImage(source, 0, 0, width, height);
  if (supportsFilter && filterCss !== 'none') {
    ctx.filter = 'none';
  }
}

/**
 * Renders a GPU-friendly physical book corner curl on a transient 2D canvas
 * (zero `shadowBlur` passes so 60 FPS holds smoothly on low-end Android phones):
 *   1. Flat revealed under-page (with matching tone filter)
 *   2. Soft multi-stop cast shadow falling onto the under-page behind the fold
 *   3. Unpeeled portion of the top page (fixed cleanly along the spine)
 *   4. Gradient-based outer drop shadow cast beneath the lifted backface flap
 *   5. Curled triangular backface with paper tone, faint mirrored bleed-through
 *      text, cylindrical roll highlight/crease gradient, and crisp edge stroke.
 */
export function drawPaperCurl(opts: DrawPaperCurlOptions): boolean {
  const {
    ctx,
    width,
    height,
    underCanvas,
    topCanvas,
    target,
    corner,
    spineX,
    pageFilter = 'original',
    darkMode,
  } = opts;

  const palette = resolvePaperPalette(pageFilter, darkMode);
  const geo = computeCurlGeometry(width, height, target, corner, spineX);
  ctx.clearRect(0, 0, width, height);

  if (!geo) {
    drawFilteredCanvas(ctx, topCanvas, width, height, palette.canvasFilter);
    return false;
  }

  const { foldMid, normalX, normalY, unpeeledPoly, backfacePoly, pullDist } = geo;
  const maxDim = Math.hypot(width, height);
  const progress = Math.min(1, pullDist / Math.max(1, width * 1.4));

  // 1. Revealed page underneath
  ctx.save();
  ctx.fillStyle = palette.underFallbackBg;
  ctx.fillRect(0, 0, width, height);
  if (underCanvas) {
    drawFilteredCanvas(ctx, underCanvas, width, height, palette.canvasFilter);
  }
  ctx.restore();

  // 2. Soft cast shadow falling onto the revealed page right behind the fold line
  if (geo.peeledPoly.length >= 3) {
    const castWidth = Math.max(18, Math.min(84, pullDist * 0.3));
    const sx = foldMid.x;
    const sy = foldMid.y;
    const ex = foldMid.x + normalX * castWidth;
    const ey = foldMid.y + normalY * castWidth;

    ctx.save();
    tracePoly(ctx, geo.peeledPoly);
    ctx.clip();
    const castGrad = ctx.createLinearGradient(sx, sy, ex, ey);
    const baseAlpha = Math.max(0.08, (palette.isDark ? 0.52 : 0.36) * (1 - progress * 0.3));
    castGrad.addColorStop(0, `rgba(16, 11, 7, ${baseAlpha.toFixed(3)})`);
    castGrad.addColorStop(0.32, `rgba(16, 11, 7, ${(baseAlpha * 0.45).toFixed(3)})`);
    castGrad.addColorStop(0.7, `rgba(16, 11, 7, ${(baseAlpha * 0.14).toFixed(3)})`);
    castGrad.addColorStop(1, 'rgba(16, 11, 7, 0)');
    ctx.fillStyle = castGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 3. Remaining flat unpeeled portion of the top page (fixed to book spine)
  if (unpeeledPoly.length >= 3) {
    ctx.save();
    tracePoly(ctx, unpeeledPoly);
    ctx.clip();
    ctx.fillStyle = palette.pageBg;
    ctx.fillRect(0, 0, width, height);
    drawFilteredCanvas(ctx, topCanvas, width, height, palette.canvasFilter);

    // Subtle crease darkening approaching the fold line on the front sheet
    const frontCreaseWidth = Math.max(14, Math.min(50, pullDist * 0.16));
    const frontGrad = ctx.createLinearGradient(
      foldMid.x - normalX * frontCreaseWidth,
      foldMid.y - normalY * frontCreaseWidth,
      foldMid.x,
      foldMid.y,
    );
    frontGrad.addColorStop(0, 'rgba(20, 14, 10, 0)');
    frontGrad.addColorStop(
      1,
      palette.isDark ? 'rgba(0, 0, 0, 0.32)' : 'rgba(24, 16, 10, 0.16)',
    );
    ctx.fillStyle = frontGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 4. Fast gradient-based drop shadow cast onto the flat page beneath the curled flap
  if (backfacePoly.length >= 3 && unpeeledPoly.length >= 3) {
    const flapShadowSpan = Math.max(16, Math.min(68, 12 + pullDist * 0.18));
    const ox = -normalX * flapShadowSpan;
    const oy = -normalY * flapShadowSpan;

    ctx.save();
    tracePoly(ctx, unpeeledPoly);
    ctx.clip();
    // Draw a soft shadow band parallel to the fold extending beneath the curled corner.
    const underFlapGrad = ctx.createLinearGradient(
      foldMid.x,
      foldMid.y,
      foldMid.x + ox * 1.45,
      foldMid.y + oy * 1.45,
    );
    const flapShadowAlpha = Math.max(
      0.1,
      (palette.isDark ? 0.56 : 0.32) * (1 - progress * 0.25),
    );
    underFlapGrad.addColorStop(0, `rgba(14, 10, 6, ${flapShadowAlpha.toFixed(3)})`);
    underFlapGrad.addColorStop(0.55, `rgba(14, 10, 6, ${(flapShadowAlpha * 0.36).toFixed(3)})`);
    underFlapGrad.addColorStop(1, 'rgba(14, 10, 6, 0)');
    ctx.fillStyle = underFlapGrad;
    ctx.fillRect(0, 0, width, height);

    // Extra soft offset shadow tracing the outer lip of the lifted triangle.
    const shiftedPoly = backfacePoly.map((p) => ({
      x: p.x - normalX * Math.min(18, 4 + pullDist * 0.05),
      y: p.y - normalY * Math.min(18, 4 + pullDist * 0.05) + 4,
    }));
    tracePoly(ctx, shiftedPoly);
    ctx.fillStyle = palette.isDark
      ? 'rgba(0, 0, 0, 0.26)'
      : 'rgba(20, 14, 10, 0.13)';
    ctx.fill();
    ctx.restore();
  }

  // 5. Curled backface underside itself (with faint mirrored bleed-through text)
  if (backfacePoly.length >= 3) {
    ctx.save();
    tracePoly(ctx, backfacePoly);
    ctx.clip();

    // Paper underside base coat
    ctx.fillStyle = palette.backfaceBg;
    ctx.fillRect(0, 0, width, height);

    // Faint mirrored bleed-through of the actual page text (matches physical book feel)
    ctx.save();
    const [a, b, c, d, e, f] = geo.reflect;
    ctx.transform(a, b, c, d, e, f);
    ctx.globalAlpha = palette.isDark ? 0.15 : 0.2;
    drawFilteredCanvas(ctx, topCanvas, width, height, palette.canvasFilter);
    ctx.restore();

    // Cylindrical paper roll shading gradient across the flap
    const flapDepth = Math.max(24, Math.min(maxDim * 0.56, pullDist * 0.54));
    const gx0 = foldMid.x;
    const gy0 = foldMid.y;
    const gx1 = foldMid.x - normalX * flapDepth;
    const gy1 = foldMid.y - normalY * flapDepth;
    const curlGrad = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
    if (palette.isDark) {
      curlGrad.addColorStop(0, 'rgba(0, 0, 0, 0.46)');
      curlGrad.addColorStop(0.24, 'rgba(255, 248, 236, 0.06)');
      curlGrad.addColorStop(0.52, 'rgba(255, 250, 240, 0.18)');
      curlGrad.addColorStop(0.8, 'rgba(0, 0, 0, 0.14)');
      curlGrad.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
    } else {
      curlGrad.addColorStop(0, 'rgba(30, 22, 16, 0.3)');
      curlGrad.addColorStop(0.16, 'rgba(255, 255, 255, 0.28)');
      curlGrad.addColorStop(0.42, 'rgba(255, 253, 248, 0.62)');
      curlGrad.addColorStop(0.76, 'rgba(202, 192, 178, 0.24)');
      curlGrad.addColorStop(1, 'rgba(42, 32, 24, 0.22)');
    }
    ctx.fillStyle = curlGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle curled edge stroke for crisp paper thickness
    tracePoly(ctx, backfacePoly);
    ctx.strokeStyle = palette.isDark
      ? 'rgba(255, 245, 230, 0.2)'
      : 'rgba(110, 96, 80, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
  }

  return true;
}
