export type PageTransitionMode = 'none' | 'slide' | 'curl';

export type PageTurnDirection = 'forward' | 'backward' | 'jump';

export interface PageTurnEngineState {
  /** 0-indexed active page position. */
  readonly pageIndex: number;
  readonly pageCount: number;
  /** User-selected transition mode. */
  readonly transitionMode: PageTransitionMode;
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
  setReducedMotion(enabled: boolean): void;
  setPageCount(count: number): void;
  getState(): PageTurnEngineState;
  subscribe(listener: (state: PageTurnEngineState) => void): () => void;
}
