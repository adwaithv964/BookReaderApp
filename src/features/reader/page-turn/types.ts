export type PageTransitionMode = 'none' | 'slide' | 'curl';
export type PageTransitionSpeed = 'slow' | 'medium' | 'fast';

export const TRANSITION_SPEED_MS: Readonly<Record<PageTransitionSpeed, number>> = {
  slow: 680,
  medium: 420,
  fast: 200,
};

export type PageTurnDirection = 'forward' | 'backward' | 'jump';

export interface PageTurnEngineState {
  /** 0-indexed active page position. */
  readonly pageIndex: number;
  readonly pageCount: number;
  /** User-selected transition mode. */
  readonly transitionMode: PageTransitionMode;
  /** User-selected transition speed tier. */
  readonly transitionSpeed: PageTransitionSpeed;
  /** Computed duration in milliseconds (0 when effectiveMode is 'none'). */
  readonly durationMs: number;
  /** Effective mode after applying reduced-motion override. */
  readonly effectiveMode: PageTransitionMode;
  readonly reducedMotion: boolean;
  readonly lastDirection: PageTurnDirection;
  /** Monotonic counter incremented on each accepted navigation event. */
  readonly turnToken: number;
}

export interface PageTurnController {
  goToPage(index: number): boolean;
  nextPage(): boolean;
  previousPage(): boolean;
  setTransitionMode(mode: PageTransitionMode): void;
  setTransitionSpeed(speed: PageTransitionSpeed): void;
  setReducedMotion(enabled: boolean): void;
  setPageCount(count: number): void;
  getState(): PageTurnEngineState;
  subscribe(listener: (state: PageTurnEngineState) => void): () => void;
}
