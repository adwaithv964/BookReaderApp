import {
  TRANSITION_SPEED_MS,
  type PageTransitionMode,
  type PageTransitionSpeed,
  type PageTurnController,
  type PageTurnDirection,
  type PageTurnEngineState,
} from './types';

export interface CreatePageTurnControllerOptions {
  readonly initialPageIndex?: number;
  readonly pageCount?: number;
  readonly transitionMode?: PageTransitionMode;
  readonly transitionSpeed?: PageTransitionSpeed;
  readonly reducedMotion?: boolean;
}

function clampPageIndex(index: number, pageCount: number): number {
  if (pageCount <= 0) {
    return 0;
  }
  const safe = Number.isFinite(index) ? Math.floor(index) : 0;
  return Math.min(Math.max(0, safe), pageCount - 1);
}

function resolveEffectiveMode(
  mode: PageTransitionMode,
  reducedMotion: boolean,
): PageTransitionMode {
  return reducedMotion ? 'none' : mode;
}

function resolveDurationMs(
  effectiveMode: PageTransitionMode,
  speed: PageTransitionSpeed,
): number {
  return effectiveMode === 'none' ? 0 : TRANSITION_SPEED_MS[speed];
}

/**
 * Renderer-independent page-turn controller enforcing strict 0-indexed page
 * bounds, deterministic rapid navigation, speed control, and reduced-motion
 * fallbacks.
 */
export function createPageTurnController(
  options: CreatePageTurnControllerOptions = {},
): PageTurnController {
  const initialCount = Math.max(0, Math.floor(options.pageCount ?? 0));
  const initialMode: PageTransitionMode = options.transitionMode ?? 'curl';
  const initialSpeed: PageTransitionSpeed = options.transitionSpeed ?? 'medium';
  const initialReduced = Boolean(options.reducedMotion);
  const initialEffective = resolveEffectiveMode(initialMode, initialReduced);

  let state: PageTurnEngineState = {
    pageIndex: clampPageIndex(options.initialPageIndex ?? 0, initialCount),
    pageCount: initialCount,
    transitionMode: initialMode,
    transitionSpeed: initialSpeed,
    durationMs: resolveDurationMs(initialEffective, initialSpeed),
    effectiveMode: initialEffective,
    reducedMotion: initialReduced,
    lastDirection: 'jump',
    turnToken: 0,
  };

  const listeners = new Set<(next: PageTurnEngineState) => void>();

  const emit = (next: PageTurnEngineState) => {
    state = next;
    for (const listener of listeners) {
      listener(state);
    }
  };

  const goToPage = (index: number): boolean => {
    if (state.pageCount <= 0 || !Number.isFinite(index)) {
      return false;
    }
    const target = clampPageIndex(index, state.pageCount);
    if (target === state.pageIndex) {
      return false;
    }
    let direction: PageTurnDirection = 'jump';
    if (target === state.pageIndex + 1) {
      direction = 'forward';
    } else if (target === state.pageIndex - 1) {
      direction = 'backward';
    }
    emit({
      ...state,
      pageIndex: target,
      lastDirection: direction,
      turnToken: state.turnToken + 1,
    });
    return true;
  };

  return {
    goToPage,

    nextPage(): boolean {
      if (state.pageIndex >= state.pageCount - 1) {
        return false;
      }
      return goToPage(state.pageIndex + 1);
    },

    previousPage(): boolean {
      if (state.pageIndex <= 0) {
        return false;
      }
      return goToPage(state.pageIndex - 1);
    },

    setTransitionMode(mode: PageTransitionMode): void {
      if (state.transitionMode === mode) {
        return;
      }
      const effectiveMode = resolveEffectiveMode(mode, state.reducedMotion);
      emit({
        ...state,
        transitionMode: mode,
        effectiveMode,
        durationMs: resolveDurationMs(effectiveMode, state.transitionSpeed),
      });
    },

    setTransitionSpeed(speed: PageTransitionSpeed): void {
      if (state.transitionSpeed === speed) {
        return;
      }
      emit({
        ...state,
        transitionSpeed: speed,
        durationMs: resolveDurationMs(state.effectiveMode, speed),
      });
    },

    setReducedMotion(enabled: boolean): void {
      const nextReduced = Boolean(enabled);
      if (state.reducedMotion === nextReduced) {
        return;
      }
      const effectiveMode = resolveEffectiveMode(state.transitionMode, nextReduced);
      emit({
        ...state,
        reducedMotion: nextReduced,
        effectiveMode,
        durationMs: resolveDurationMs(effectiveMode, state.transitionSpeed),
      });
    },

    setPageCount(count: number): void {
      const safeCount = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
      const nextIndex = clampPageIndex(state.pageIndex, safeCount);
      if (safeCount === state.pageCount && nextIndex === state.pageIndex) {
        return;
      }
      emit({
        ...state,
        pageCount: safeCount,
        pageIndex: nextIndex,
      });
    },

    getState(): PageTurnEngineState {
      return state;
    },

    subscribe(listener: (next: PageTurnEngineState) => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
