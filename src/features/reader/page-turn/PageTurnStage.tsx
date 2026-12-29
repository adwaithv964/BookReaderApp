import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';
import type { PdfPageFilter } from '../../settings/readerSettings';
import { drawPaperCurl } from './drawPaperCurl';
import { classifySwipeGesture, classifyTapZone } from './gestures';
import { sampleNaturalCurlTarget, type Point } from './paperCurlMath';
import type { PageTransitionMode, PageTurnDirection } from './types';

export interface PageTurnStageHandle {
  /** Triggers a real animated curl/slide from the current page to next/prev before committing. */
  triggerTurn(dir: 'forward' | 'backward'): void;
}

export interface PageTurnStageProps {
  readonly effectiveMode: PageTransitionMode;
  readonly durationMs: number;
  readonly direction: PageTurnDirection;
  readonly turnToken: number;
  readonly canGoNext: boolean;
  readonly canGoPrevious: boolean;
  /** Active PDF page tone filter (matches paper color during curl without inverting shadows). */
  readonly pageFilter?: PdfPageFilter;
  readonly darkMode?: boolean;
  /** Returns the currently displayed crisp PDF canvas node. */
  readonly getCurrentCanvas?: () => HTMLCanvasElement | null;
  /** Returns a cached adjacent PDF canvas node (`next` or `prev`). */
  readonly getPreviewCanvas?: (dir: 'next' | 'prev') => HTMLCanvasElement | null;
  readonly onNext: () => void;
  readonly onPrevious: () => void;
  readonly onToggleControls: () => void;
  readonly children: ReactNode;
}

interface PointerOrigin {
  readonly x: number;
  readonly y: number;
  readonly time: number;
  readonly pointerId: number;
  readonly width: number;
  readonly height: number;
  readonly startCorner: Point;
  readonly dir: 'forward' | 'backward' | null;
}

interface CurlSession {
  readonly dir: 'forward' | 'backward';
  readonly topCanvas: HTMLCanvasElement;
  readonly underCanvas: HTMLCanvasElement | null;
  readonly corner: Point;
  readonly spineX: number;
  readonly width: number;
  readonly height: number;
}

function snapshotCanvas(source: HTMLCanvasElement | null): HTMLCanvasElement | null {
  if (!source || source.width <= 0 || source.height <= 0) {
    return null;
  }
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  const ctx = copy.getContext('2d');
  if (!ctx) {
    return null;
  }
  ctx.drawImage(source, 0, 0);
  return copy;
}

function releaseCanvas(canvas: HTMLCanvasElement | null): void {
  if (canvas) {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Physical-book page-turn stage featuring:
 *  - True Canvas 2D corner-curl engine (fixed spine, diagonal fold bisector,
 *    curved paper backface with mirrored bleed-through text, fast gradient cast shadows)
 *  - Live 1-finger interactive peeling from top/bottom corners without reallocating
 *    GPU buffers on every touch-move frame
 *  - Smooth animated curl arc for tap-zone & button turns at Slow/Normal/Fast
 *  - Rapid double-tap never drops a turn (flushes pending turn + applies next)
 *  - Zero idle RAM/GPU overhead: curl overlay canvas is cleared & zeroed when idle.
 */
export const PageTurnStage = forwardRef<PageTurnStageHandle, PageTurnStageProps>(
  function PageTurnStage(
    {
      effectiveMode,
      durationMs,
      direction,
      turnToken,
      canGoNext,
      canGoPrevious,
      pageFilter = 'original',
      darkMode,
      getCurrentCanvas,
      getPreviewCanvas,
      onNext,
      onPrevious,
      onToggleControls,
      children,
    },
    ref,
  ) {
    const viewportRef = useRef<HTMLDivElement | null>(null);
    const curlCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const originRef = useRef<PointerOrigin | null>(null);
    const swipeHandledRef = useRef(false);
    const isDraggingRef = useRef(false);
    const rafRef = useRef<number | null>(null);
    const curlSessionRef = useRef<CurlSession | null>(null);
    const pendingCommitDirRef = useRef<'forward' | 'backward' | null>(null);
    const [curlActive, setCurlActive] = useState(false);
    const [slideDragX, setSlideDragX] = useState<number | null>(null);

    const stopAnimationAndCleanup = useCallback(() => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      pendingCommitDirRef.current = null;
      const overlay = curlCanvasRef.current;
      if (overlay) {
        overlay.width = 0;
        overlay.height = 0;
      }
      const session = curlSessionRef.current;
      curlSessionRef.current = null;
      if (session) {
        releaseCanvas(session.topCanvas);
        releaseCanvas(session.underCanvas);
      }
      setCurlActive(false);
    }, []);

    useEffect(() => stopAnimationAndCleanup, [stopAnimationAndCleanup]);

    const getCanvasMetrics = useCallback(() => {
      const current = getCurrentCanvas?.();
      if (current) {
        const rect = current.getBoundingClientRect();
        if (rect.width > 10 && rect.height > 10) {
          return { rect, current };
        }
      }
      const vp = viewportRef.current;
      if (vp) {
        return { rect: vp.getBoundingClientRect(), current: current ?? null };
      }
      return null;
    }, [getCurrentCanvas]);

    const prepareCurlOverlay = useCallback((width: number, height: number) => {
      const overlay = curlCanvasRef.current;
      if (!overlay) {
        return null;
      }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = Math.round(width);
      const cssH = Math.round(height);
      const pxW = Math.max(1, Math.round(width * dpr));
      const pxH = Math.max(1, Math.round(height * dpr));
      // Only reallocate backing buffer when dimensions actually change.
      if (overlay.width !== pxW || overlay.height !== pxH) {
        overlay.width = pxW;
        overlay.height = pxH;
        overlay.style.width = `${cssW}px`;
        overlay.style.height = `${cssH}px`;
      }
      const ctx = overlay.getContext('2d');
      if (!ctx) {
        overlay.width = 0;
        overlay.height = 0;
        return null;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return ctx;
    }, []);

    const startCurlSession = useCallback(
      (dir: 'forward' | 'backward', cornerYRatio: number): CurlSession | null => {
        const metrics = getCanvasMetrics();
        if (!metrics || !metrics.current) {
          return null;
        }
        const width = metrics.rect.width;
        const height = metrics.rect.height;
        const currentSnap = snapshotCanvas(metrics.current);
        if (!currentSnap) {
          return null;
        }
        const neighborSnap = snapshotCanvas(
          getPreviewCanvas?.(dir === 'forward' ? 'next' : 'prev') ?? null,
        );

        // Snap corner naturally: near top -> top corner, otherwise bottom corner.
        const useTopCorner = cornerYRatio < 0.36;
        const cornerY = useTopCorner ? 0 : height;

        // Forward: peel current page from right corner over fixed left spine to reveal next page.
        // Backward: peel previous page back from left corner over fixed right spine to cover current page.
        const session: CurlSession =
          dir === 'forward'
            ? {
                dir,
                topCanvas: currentSnap,
                underCanvas: neighborSnap,
                corner: { x: width, y: cornerY },
                spineX: 0,
                width,
                height,
              }
            : {
                dir,
                topCanvas: neighborSnap ?? currentSnap,
                underCanvas: currentSnap,
                corner: { x: 0, y: cornerY },
                spineX: width,
                width,
                height,
              };

        curlSessionRef.current = session;
        return session;
      },
      [getCanvasMetrics, getPreviewCanvas],
    );

    const animateCurlToFinish = useCallback(
      (
        session: CurlSession,
        fromTarget: Point,
        commit: boolean,
        customDurationMs: number,
      ) => {
        const ctx = prepareCurlOverlay(session.width, session.height);
        if (!ctx) {
          stopAnimationAndCleanup();
          if (commit) {
            if (session.dir === 'forward') {
              onNext();
            } else {
              onPrevious();
            }
          }
          return;
        }

        pendingCommitDirRef.current = commit ? session.dir : null;
        setCurlActive(true);
        const dur = Math.max(120, customDurationMs);
        let startTime: number | null = null;
        const useArc = commit && Math.abs(fromTarget.x - session.corner.x) < 2;
        const fromTop = session.corner.y === 0;

        // Forward curl finishes past the left edge (-width), backward past right edge (2*width).
        const endTarget: Point = commit
          ? {
              x: session.dir === 'forward' ? -session.width * 1.05 : session.width * 2.05,
              y: session.corner.y,
            }
          : { ...session.corner };

        const frame = (now: number) => {
          if (startTime === null) {
            startTime = now;
          }
          const rawT = Math.max(0, Math.min(1, (now - startTime) / dur));
          // Smooth cubic ease-out so the falling page settles gently like paper.
          const eased = 1 - Math.pow(1 - rawT, 3);

          let tx: number;
          let ty: number;
          if (useArc) {
            const sample = sampleNaturalCurlTarget(
              session.width,
              session.height,
              rawT,
              session.dir,
              0.24,
              fromTop,
            );
            tx = sample.target.x;
            ty = sample.target.y;
          } else {
            tx = fromTarget.x + (endTarget.x - fromTarget.x) * eased;
            const lift = commit ? Math.sin(rawT * Math.PI) * session.height * 0.08 : 0;
            const liftSign = fromTop ? 1 : -1;
            ty = fromTarget.y + (endTarget.y - fromTarget.y) * eased + lift * liftSign;
          }

          drawPaperCurl({
            ctx,
            width: session.width,
            height: session.height,
            underCanvas: session.underCanvas,
            topCanvas: session.topCanvas,
            target: { x: tx, y: ty },
            corner: session.corner,
            spineX: session.spineX,
            pageFilter,
            darkMode,
          });

          if (rawT < 1) {
            rafRef.current = requestAnimationFrame(frame);
          } else {
            pendingCommitDirRef.current = null;
            if (commit) {
              if (session.dir === 'forward') {
                onNext();
              } else {
                onPrevious();
              }
            }
            // Wait one paint frame so the newly committed page replaces seamlessly with zero flash.
            requestAnimationFrame(() => {
              stopAnimationAndCleanup();
            });
          }
        };

        rafRef.current = requestAnimationFrame(frame);
      },
      [darkMode, onNext, onPrevious, pageFilter, prepareCurlOverlay, stopAnimationAndCleanup],
    );

    const triggerTurn = useCallback(
      (dir: 'forward' | 'backward') => {
        if (dir === 'forward' && !canGoNext) return;
        if (dir === 'backward' && !canGoPrevious) return;

        // Instant swap for None/reduced-motion or Slide (CSS handles slide cleanly).
        if (effectiveMode !== 'curl') {
          if (dir === 'forward') onNext();
          else onPrevious();
          return;
        }

        // If already curling, flush pending turn cleanly without dropping rapid taps.
        if (rafRef.current !== null || curlSessionRef.current) {
          const pending = pendingCommitDirRef.current;
          stopAnimationAndCleanup();
          if (pending === dir) {
            // Double-tap in same direction: commit both pending and new tap.
            if (dir === 'forward') {
              onNext();
              onNext();
            } else {
              onPrevious();
              onPrevious();
            }
            return;
          }
          if (pending && pending !== dir) {
            // Reversed direction mid-turn: cancel pending turn cleanly (lands back on current page).
            return;
          }
          if (dir === 'forward') onNext();
          else onPrevious();
          return;
        }

        const session = startCurlSession(dir, 0.85);
        if (!session) {
          if (dir === 'forward') onNext();
          else onPrevious();
          return;
        }

        animateCurlToFinish(session, { ...session.corner }, true, durationMs);
      },
      [
        animateCurlToFinish,
        canGoNext,
        canGoPrevious,
        durationMs,
        effectiveMode,
        onNext,
        onPrevious,
        startCurlSession,
        stopAnimationAndCleanup,
      ],
    );

    useImperativeHandle(ref, () => ({ triggerTurn }), [triggerTurn]);

    const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0 && event.pointerType === 'mouse') {
        return;
      }
      if (rafRef.current !== null) {
        return;
      }
      swipeHandledRef.current = false;
      isDraggingRef.current = false;
      const metrics = getCanvasMetrics();
      const width = Math.max(240, metrics?.rect.width || 360);
      const height = Math.max(320, metrics?.rect.height || 520);
      const relY = metrics ? event.clientY - metrics.rect.top : height * 0.8;
      const useTop = relY < height * 0.36;

      originRef.current = {
        x: event.clientX,
        y: event.clientY,
        time: Date.now(),
        pointerId: event.pointerId,
        width,
        height,
        startCorner: { x: width, y: useTop ? 0 : height },
        dir: null,
      };
    };

    const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
      const origin = originRef.current;
      if (!origin || origin.pointerId !== event.pointerId) {
        return;
      }
      const deltaX = event.clientX - origin.x;
      const deltaY = event.clientY - origin.y;

      if (!isDraggingRef.current) {
        if (Math.abs(deltaX) < 10 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.15) {
          return;
        }
        isDraggingRef.current = true;
      }

      if (effectiveMode === 'none') {
        return;
      }

      if (effectiveMode === 'slide') {
        const blocked =
          (deltaX < 0 && !canGoNext) || (deltaX > 0 && !canGoPrevious);
        setSlideDragX(blocked ? deltaX * 0.2 : deltaX);
        return;
      }

      // Live mathematical paper-curl tracking!
      const dir: 'forward' | 'backward' = deltaX < 0 ? 'forward' : 'backward';
      if ((dir === 'forward' && !canGoNext) || (dir === 'backward' && !canGoPrevious)) {
        return;
      }

      let session = curlSessionRef.current;
      if (!session || session.dir !== dir) {
        stopAnimationAndCleanup();
        session = startCurlSession(dir, origin.startCorner.y / origin.height);
        if (!session) {
          return;
        }
      }

      const ctx = prepareCurlOverlay(session.width, session.height);
      if (!ctx) {
        return;
      }
      setCurlActive(true);

      const metrics = getCanvasMetrics();
      const targetX = metrics
        ? event.clientX - metrics.rect.left
        : session.corner.x + deltaX;
      const targetY = metrics
        ? event.clientY - metrics.rect.top
        : session.corner.y + deltaY;

      drawPaperCurl({
        ctx,
        width: session.width,
        height: session.height,
        underCanvas: session.underCanvas,
        topCanvas: session.topCanvas,
        target: { x: targetX, y: targetY },
        corner: session.corner,
        spineX: session.spineX,
        pageFilter,
        darkMode,
      });
    };

    const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
      const origin = originRef.current;
      originRef.current = null;
      const wasDragging = isDraggingRef.current;
      isDraggingRef.current = false;
      setSlideDragX(null);

      if (!origin || origin.pointerId !== event.pointerId) {
        stopAnimationAndCleanup();
        return;
      }

      const deltaX = event.clientX - origin.x;
      const deltaY = event.clientY - origin.y;
      const elapsedMs = Date.now() - origin.time;
      const swipe = classifySwipeGesture(deltaX, deltaY, elapsedMs);
      const session = curlSessionRef.current;

      if (session && effectiveMode === 'curl') {
        const metrics = getCanvasMetrics();
        const releaseTarget: Point = {
          x: metrics ? event.clientX - metrics.rect.left : session.corner.x + deltaX,
          y: metrics ? event.clientY - metrics.rect.top : session.corner.y + deltaY,
        };
        const shouldCommit =
          (session.dir === 'forward' && swipe === 'next' && canGoNext) ||
          (session.dir === 'backward' && swipe === 'prev' && canGoPrevious);

        swipeHandledRef.current = true;
        animateCurlToFinish(
          session,
          releaseTarget,
          shouldCommit,
          shouldCommit ? Math.round(durationMs * 0.72) : 260,
        );
        return;
      }

      if (swipe === 'next' && canGoNext) {
        swipeHandledRef.current = true;
        triggerTurn('forward');
        return;
      }
      if (swipe === 'prev' && canGoPrevious) {
        swipeHandledRef.current = true;
        triggerTurn('backward');
        return;
      }

      if (!wasDragging && Math.hypot(deltaX, deltaY) < 10) {
        const rect = event.currentTarget.getBoundingClientRect();
        const zone = classifyTapZone(event.clientX, rect.left, rect.width);
        swipeHandledRef.current = true;
        if (zone === 'next') {
          triggerTurn('forward');
        } else if (zone === 'prev') {
          triggerTurn('backward');
        } else {
          onToggleControls();
        }
      }
    };

    const handlePointerCancel = () => {
      originRef.current = null;
      isDraggingRef.current = false;
      setSlideDragX(null);
      stopAnimationAndCleanup();
    };

    const stageCssVars = {
      '--br-turn-duration': `${durationMs}ms`,
    } as CSSProperties;

    const slideStyle: CSSProperties | undefined =
      slideDragX !== null && effectiveMode === 'slide'
        ? {
            transform: `translate3d(${slideDragX.toFixed(1)}px, 0, 0)`,
            transition: 'none',
            willChange: 'transform',
          }
        : undefined;

    const useCssSlide =
      effectiveMode === 'slide' && slideDragX === null && turnToken > 0;

    return (
      <div
        ref={viewportRef}
        className="br-page-turn-viewport"
        style={stageCssVars}
        data-transition-mode={effectiveMode}
        data-turn-direction={direction}
        data-turn-duration={durationMs}
        data-turn-token={turnToken}
        data-curling={curlActive}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onClick={(event) => {
          if (swipeHandledRef.current) {
            event.stopPropagation();
            swipeHandledRef.current = false;
          }
        }}
      >
        <div
          key={effectiveMode === 'slide' ? turnToken : 'static'}
          className={
            useCssSlide
              ? `br-page-turn br-page-turn--slide-${direction}`
              : 'br-page-turn'
          }
          style={{
            ...slideStyle,
            visibility: curlActive ? 'hidden' : 'visible',
          }}
        >
          {children}
        </div>
        <canvas
          ref={curlCanvasRef}
          className={
            curlActive
              ? 'br-curl-overlay br-curl-overlay--active'
              : 'br-curl-overlay'
          }
          aria-hidden="true"
        />
      </div>
    );
  },
);
