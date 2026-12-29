export type TapZone = 'prev' | 'toggle' | 'next';
export type SwipeAction = 'prev' | 'next' | null;

export const DEFAULT_SWIPE_THRESHOLD_PX = 48;
export const FAST_FLICK_THRESHOLD_PX = 24;
export const FAST_FLICK_MAX_MS = 250;
export const HORIZONTAL_DOMINANCE_RATIO = 1.25;

/**
 * Splits the reading viewport horizontally into three tap zones:
 * left 25% = previous page, center 50% = toggle controls, right 25% = next page.
 */
export function classifyTapZone(
  clientX: number,
  rectLeft: number,
  rectWidth: number,
): TapZone {
  if (!Number.isFinite(rectWidth) || rectWidth <= 0) {
    return 'toggle';
  }
  const ratio = (clientX - rectLeft) / rectWidth;
  if (ratio < 0.25) {
    return 'prev';
  }
  if (ratio > 0.75) {
    return 'next';
  }
  return 'toggle';
}

/**
 * Classifies a pointer drag as a previous/next page swipe or ignores it when
 * vertical movement dominates or distance/velocity is below threshold.
 */
export function classifySwipeGesture(
  deltaX: number,
  deltaY: number,
  elapsedMs: number,
  thresholdPx: number = DEFAULT_SWIPE_THRESHOLD_PX,
): SwipeAction {
  if (
    !Number.isFinite(deltaX) ||
    !Number.isFinite(deltaY) ||
    !Number.isFinite(elapsedMs)
  ) {
    return null;
  }
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);
  if (absX <= absY * HORIZONTAL_DOMINANCE_RATIO) {
    return null;
  }
  const isFastFlick =
    elapsedMs > 0 &&
    elapsedMs <= FAST_FLICK_MAX_MS &&
    absX >= FAST_FLICK_THRESHOLD_PX;
  if (absX < thresholdPx && !isFastFlick) {
    return null;
  }
  // Swiping left (negative deltaX) advances to the next page.
  return deltaX < 0 ? 'next' : 'prev';
}

/**
 * Parses a 1-indexed page number entered by the user and returns a clamped
 * 0-indexed page index, or null when the input is invalid.
 */
export function parseJumpPageInput(
  rawValue: string,
  pageCount: number,
): number | null {
  if (pageCount <= 0) {
    return null;
  }
  const trimmed = rawValue.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const oneIndexed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(oneIndexed) || oneIndexed < 1 || oneIndexed > pageCount) {
    return null;
  }
  return oneIndexed - 1;
}
