import { describe, expect, it } from 'vitest';
import {
  clampCornerToSpine,
  computeCurlGeometry,
  polygonArea,
  reflectPoint,
  sampleNaturalCurlTarget,
} from './paperCurlMath';

describe('paperCurlMath (physical page-curl geometry)', () => {
  it('returns null when the page is essentially flat', () => {
    expect(
      computeCurlGeometry(400, 600, { x: 400, y: 600 }, { x: 400, y: 600 }, 0),
    ).toBeNull();
  });

  it('keeps the peeling corner tethered to the fixed left spine', () => {
    // Attempt to drag way past left edge (cannot detach from spine x=0).
    const clamped = clampCornerToSpine({ x: -1000, y: 600 }, 400, 600, 600, 0);
    expect(Math.hypot(clamped.x - 0, clamped.y - 600)).toBeLessThanOrEqual(400.01);
  });

  it('conserves page area across unpeeled + peeled polygons', () => {
    const w = 400;
    const h = 600;
    const geo = computeCurlGeometry(w, h, { x: 180, y: 470 }, { x: w, y: h }, 0);
    expect(geo).not.toBeNull();
    if (!geo) return;

    const unpeeledArea = polygonArea(geo.unpeeledPoly);
    const peeledArea = polygonArea(geo.peeledPoly);
    const backfaceArea = polygonArea(geo.backfacePoly);

    expect(unpeeledArea).toBeGreaterThan(0);
    expect(peeledArea).toBeGreaterThan(0);
    expect(unpeeledArea + peeledArea).toBeCloseTo(w * h, 1);
    expect(backfaceArea).toBeCloseTo(peeledArea, 1);
  });

  it('reflects the peeled corner onto the dragged target accurately', () => {
    const geo = computeCurlGeometry(400, 600, { x: 220, y: 480 }, { x: 400, y: 600 }, 0);
    expect(geo).not.toBeNull();
    if (!geo) return;

    const mapped = reflectPoint(geo.corner, geo.foldMid, geo.normalX, geo.normalY);
    expect(mapped.x).toBeCloseTo(geo.target.x, 3);
    expect(mapped.y).toBeCloseTo(geo.target.y, 3);
  });

  it('samples natural diagonal lifting arc for forward and backward turns', () => {
    const fwdStart = sampleNaturalCurlTarget(400, 600, 0, 'forward');
    const fwdMid = sampleNaturalCurlTarget(400, 600, 0.5, 'forward');
    expect(fwdStart.target.y).toBe(600);
    expect(fwdMid.target.y).toBeLessThan(500);
    expect(fwdMid.spineX).toBe(0);

    const backMid = sampleNaturalCurlTarget(400, 600, 0.5, 'backward');
    expect(backMid.spineX).toBe(400);
    expect(backMid.target.x).toBeGreaterThan(300);

    const topFwdStart = sampleNaturalCurlTarget(400, 600, 0, 'forward', 0.22, true);
    const topFwdMid = sampleNaturalCurlTarget(400, 600, 0.5, 'forward', 0.22, true);
    expect(topFwdStart.corner.y).toBe(0);
    expect(topFwdStart.target.y).toBe(0);
    expect(topFwdMid.target.y).toBeGreaterThan(80);
  });
});
