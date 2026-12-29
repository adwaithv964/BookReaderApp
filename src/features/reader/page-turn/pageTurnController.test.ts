import { describe, expect, it, vi } from 'vitest';
import { createPageTurnController } from './pageTurnController';

describe('createPageTurnController', () => {
  it('advances and retreats sequentially without skipping or duplicating pages', () => {
    const controller = createPageTurnController({ pageCount: 5 });
    const history: number[] = [];
    controller.subscribe((s) => history.push(s.pageIndex));

    expect(controller.previousPage()).toBe(false);
    expect(controller.nextPage()).toBe(true);
    expect(controller.nextPage()).toBe(true);
    expect(controller.nextPage()).toBe(true);
    expect(controller.nextPage()).toBe(true);
    // Past last page must not emit or wrap.
    expect(controller.nextPage()).toBe(false);

    expect(controller.previousPage()).toBe(true);
    expect(controller.previousPage()).toBe(true);

    expect(history).toEqual([1, 2, 3, 4, 3, 2]);
    expect(controller.getState().turnToken).toBe(6);
    expect(controller.getState().lastDirection).toBe('backward');
  });

  it('handles rapid sequential jumps and bounds safely', () => {
    const controller = createPageTurnController({ pageCount: 10 });
    expect(controller.goToPage(999)).toBe(true);
    expect(controller.getState().pageIndex).toBe(9);
    expect(controller.getState().lastDirection).toBe('jump');

    // Same clamped page returns false and does not bump turnToken.
    expect(controller.goToPage(1200)).toBe(false);
    expect(controller.getState().turnToken).toBe(1);

    expect(controller.goToPage(-5)).toBe(true);
    expect(controller.getState().pageIndex).toBe(0);
    expect(controller.goToPage(Number.NaN)).toBe(false);
  });

  it('forces effectiveMode to none when reducedMotion is enabled', () => {
    const controller = createPageTurnController({
      pageCount: 3,
      transitionMode: 'curl',
      reducedMotion: false,
    });
    expect(controller.getState().effectiveMode).toBe('curl');

    controller.setReducedMotion(true);
    expect(controller.getState().transitionMode).toBe('curl');
    expect(controller.getState().effectiveMode).toBe('none');

    controller.setTransitionMode('slide');
    expect(controller.getState().effectiveMode).toBe('none');

    controller.setReducedMotion(false);
    expect(controller.getState().effectiveMode).toBe('slide');
    expect(controller.getState().durationMs).toBe(950);

    controller.setTransitionSpeed('medium');
    expect(controller.getState().transitionSpeed).toBe('medium');
    expect(controller.getState().durationMs).toBe(580);

    controller.setTransitionSpeed('slow');
    expect(controller.getState().transitionSpeed).toBe('slow');
    expect(controller.getState().durationMs).toBe(950);

    controller.setTransitionSpeed('fast');
    expect(controller.getState().durationMs).toBe(280);

    controller.setReducedMotion(true);
    expect(controller.getState().durationMs).toBe(0);
  });

  it('supports unsubscribe and empty pageCount safely', () => {
    const controller = createPageTurnController({ pageCount: 0 });
    const listener = vi.fn();
    const unsub = controller.subscribe(listener);

    expect(controller.nextPage()).toBe(false);
    expect(controller.goToPage(0)).toBe(false);

    controller.setPageCount(4);
    expect(listener).toHaveBeenCalledTimes(1);

    unsub();
    controller.nextPage();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(controller.getState().pageIndex).toBe(1);
  });
});
