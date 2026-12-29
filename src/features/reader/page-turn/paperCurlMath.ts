export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface CurlGeometry {
  /** Which corner is being peeled (bottom-right / top-right for forward; mirrored for backward). */
  readonly corner: Point;
  /** Spine-clamped dragged position of that corner. */
  readonly target: Point;
  /** Midpoint of segment corner -> target (lies on the fold line). */
  readonly foldMid: Point;
  /** Unit normal pointing from the fold line toward the peeled corner (removed side). */
  readonly normalX: number;
  readonly normalY: number;
  /** Distance from corner to target (0 = flat). */
  readonly pullDist: number;
  /**
   * 2D affine reflection matrix [a, b, c, d, e, f] mapping points on the
   * peeled sheet across the fold line onto the curled backface position.
   */
  readonly reflect: readonly [number, number, number, number, number, number];
  /** Unpeeled half-plane polygon (clip region for the remaining flat current page). */
  readonly unpeeledPoly: Point[];
  /** Peeled half-plane polygon (clip region before reflecting onto backface). */
  readonly peeledPoly: Point[];
  /** Backface polygon (reflected peeled region where the curled underside sits). */
  readonly backfacePoly: Point[];
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clampToCircle(point: Point, center: Point, radius: number): Point {
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  const d = Math.hypot(dx, dy);
  if (d <= radius || d === 0) {
    return point;
  }
  const scale = radius / d;
  return { x: center.x + dx * scale, y: center.y + dy * scale };
}

/**
 * Clips a convex polygon against the half-plane:
 *   dot(P - mid, n) <= 0  (when keepNegative is true)
 *   dot(P - mid, n) >= 0  (when keepNegative is false)
 */
function clipPolygonHalfPlane(
  poly: readonly Point[],
  mid: Point,
  nx: number,
  ny: number,
  keepNegative: boolean,
): Point[] {
  if (poly.length === 0) {
    return [];
  }
  const signedDist = (p: Point) => {
    const val = (p.x - mid.x) * nx + (p.y - mid.y) * ny;
    return keepNegative ? -val : val;
  };

  const out: Point[] = [];
  for (let i = 0; i < poly.length; i += 1) {
    const curr = poly[i]!;
    const prev = poly[(i + poly.length - 1) % poly.length]!;
    const currD = signedDist(curr);
    const prevD = signedDist(prev);
    const currIn = currD >= 0;
    const prevIn = prevD >= 0;

    if (currIn !== prevIn) {
      const denom = prevD - currD;
      const t = denom === 0 ? 0 : prevD / denom;
      out.push({
        x: prev.x + (curr.x - prev.x) * t,
        y: prev.y + (curr.y - prev.y) * t,
      });
    }
    if (currIn) {
      out.push(curr);
    }
  }
  return out;
}

/**
 * Reflects a point across the line passing through `mid` with unit normal `(nx, ny)`.
 */
export function reflectPoint(
  p: Point,
  mid: Point,
  nx: number,
  ny: number,
): Point {
  const d = (p.x - mid.x) * nx + (p.y - mid.y) * ny;
  return {
    x: p.x - 2 * d * nx,
    y: p.y - 2 * d * ny,
  };
}

/**
 * Constrains the dragged corner `rawTarget` so a physical page bound along
 * `spineX` (0 for left-bound forward turn, width for right-bound backward turn)
 * never detaches from the book spine.
 */
export function clampCornerToSpine(
  rawTarget: Point,
  width: number,
  height: number,
  cornerY: number,
  spineX: number,
): Point {
  const cornerIsBottom = cornerY > height * 0.5;
  const sameEdgeSpine: Point = { x: spineX, y: cornerY };
  const oppEdgeSpine: Point = { x: spineX, y: cornerIsBottom ? 0 : height };
  const diagonal = Math.hypot(width, height);

  // Two passes satisfy both spine-radius constraints tightly.
  let p = clampToCircle(rawTarget, sameEdgeSpine, width);
  p = clampToCircle(p, oppEdgeSpine, diagonal);
  p = clampToCircle(p, sameEdgeSpine, width);
  return p;
}

/**
 * Computes exact mathematical fold-line geometry for a physical paper corner curl.
 * Returns `null` when the page is essentially flat (`pullDist < 1.5`).
 */
export function computeCurlGeometry(
  width: number,
  height: number,
  rawTarget: Point,
  corner: Point,
  spineX: number,
): CurlGeometry | null {
  if (width <= 0 || height <= 0) {
    return null;
  }
  const target = clampCornerToSpine(rawTarget, width, height, corner.y, spineX);
  const dx = corner.x - target.x;
  const dy = corner.y - target.y;
  const pullDist = Math.hypot(dx, dy);
  if (pullDist < 1.5) {
    return null;
  }

  const normalX = dx / pullDist;
  const normalY = dy / pullDist;
  const foldMid: Point = {
    x: (corner.x + target.x) * 0.5,
    y: (corner.y + target.y) * 0.5,
  };

  // Reflection matrix across line (P - mid) · n = 0:
  //   x' = (1 - 2nx^2)x + (-2nx*ny)y + 2*(mid·n)*nx
  //   y' = (-2nx*ny)x   + (1 - 2ny^2)y + 2*(mid·n)*ny
  const midDotN = foldMid.x * normalX + foldMid.y * normalY;
  const reflect: [number, number, number, number, number, number] = [
    1 - 2 * normalX * normalX,
    -2 * normalX * normalY,
    -2 * normalX * normalY,
    1 - 2 * normalY * normalY,
    2 * midDotN * normalX,
    2 * midDotN * normalY,
  ];

  const pageRect: Point[] = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];

  const unpeeledPoly = clipPolygonHalfPlane(pageRect, foldMid, normalX, normalY, true);
  const peeledPoly = clipPolygonHalfPlane(pageRect, foldMid, normalX, normalY, false);
  const backfacePoly = peeledPoly.map((p) => reflectPoint(p, foldMid, normalX, normalY));

  return {
    corner,
    target,
    foldMid,
    normalX,
    normalY,
    pullDist,
    reflect,
    unpeeledPoly,
    peeledPoly,
    backfacePoly,
  };
}

/**
 * Generates a natural lifted diagonal corner path for automated tap/button
 * curls (`t` in `[0, 1]`). The corner lifts gently upward while sweeping across
 * the fixed spine so you visibly see the triangular fold & curled underside.
 */
export function sampleNaturalCurlTarget(
  width: number,
  height: number,
  t: number,
  direction: 'forward' | 'backward',
  liftRatio: number = 0.24,
  fromTop: boolean = false,
): { readonly corner: Point; readonly target: Point; readonly spineX: number } {
  const clamped = Math.max(0, Math.min(1, t));
  // Smooth ease-in-out curve that lingers slightly mid-turn so the curl reads clearly.
  const eased =
    clamped < 0.5
      ? 2 * clamped * clamped
      : 1 - Math.pow(-2 * clamped + 2, 2) / 2;

  const arcLift = Math.sin(eased * Math.PI) * height * Math.abs(liftRatio);
  const cornerY = fromTop ? 0 : height;
  const targetY = fromTop ? arcLift : height - arcLift;

  if (direction === 'forward') {
    const corner: Point = { x: width, y: cornerY };
    const target: Point = {
      x: width - eased * width * 2.02,
      y: targetY,
    };
    return { corner, target, spineX: 0 };
  }

  // Backward turn: peel from the left edge back to the right edge over fixed right spine.
  const corner: Point = { x: 0, y: cornerY };
  const target: Point = {
    x: eased * width * 2.02,
    y: targetY,
  };
  return { corner, target, spineX: width };
}

export function polygonArea(poly: readonly Point[]): number {
  let sum = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

export function distanceBetween(a: Point, b: Point): number {
  return dist(a, b);
}
