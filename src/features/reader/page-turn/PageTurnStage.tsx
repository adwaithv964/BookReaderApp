import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { classifySwipeGesture, classifyTapZone } from './gestures';
import type { PageTransitionMode, PageTurnDirection } from './types';

export interface PageTurnStageProps {
  readonly effectiveMode: PageTransitionMode;
  readonly durationMs: number;
  readonly direction: PageTurnDirection;
  readonly turnToken: number;
  readonly canGoNext: boolean;
  readonly canGoPrevious: boolean;
  /** Optional cached neighbor canvases shown underneath during drag/turn. */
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
}

interface DragState {
  readonly offsetX: number;
  readonly progress: number; // [-1, 1] negative = dragging toward next
  readonly width: number;
}

/**
 * Interactive 1-finger physical-book page-turn stage.
 * - Live finger tracking during horizontal drag (slide or 3D curl with dynamic
 *   spine shadow & edge highlight sheen).
 * - Smooth reveal of the cached adjacent page underneath when available.
 * - Smooth spring-back on short drags; completes at user-selected durationMs
 *   (Slow / Normal / Fast) on swipe, flick, tap zone, or button turn.
 * - Zero idle GPU layers: completely flat (`transform: none`) at rest.
 */
export function PageTurnStage({
  effectiveMode,
  durationMs,
  direction,
  turnToken,
  canGoNext,
  canGoPrevious,
  getPreviewCanvas,
  onNext,
  onPrevious,
  onToggleControls,
  children,
}: PageTurnStageProps) {
  const originRef = useRef<PointerOrigin | null>(null);
  const swipeHandledRef = useRef(false);
  const isDraggingRef = useRef(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const previewHostRef = useRef<HTMLDivElement | null>(null);
  const activePreviewDirRef = useRef<'next' | 'prev' | null>(null);

  const clearPreview = () => {
    if (activePreviewDirRef.current !== null) {
      activePreviewDirRef.current = null;
      previewHostRef.current?.replaceChildren();
    }
  };

  const syncPreview = (dir: 'next' | 'prev' | null) => {
    if (!previewHostRef.current || !getPreviewCanvas || effectiveMode === 'none') {
      clearPreview();
      return;
    }
    if (dir === null) {
      clearPreview();
      return;
    }
    if (activePreviewDirRef.current === dir) {
      return;
    }
    const source = getPreviewCanvas(dir);
    if (!source || source.width <= 0 || source.height <= 0) {
      clearPreview();
      return;
    }
    // Draw a lightweight cloned preview so we never steal the cached canvas node.
    const clone = document.createElement('canvas');
    clone.width = source.width;
    clone.height = source.height;
    clone.style.width = source.style.width;
    clone.style.height = source.style.height;
    clone.className = source.className;
    clone.setAttribute('aria-hidden', 'true');
    const ctx = clone.getContext('2d');
    if (ctx) {
      ctx.drawImage(source, 0, 0);
    }
    previewHostRef.current.replaceChildren(clone);
    activePreviewDirRef.current = dir;
  };

  // Clear preview after a programmatic/completed page turn settles.
  useEffect(() => {
    if (turnToken === 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      clearPreview();
    }, Math.max(0, durationMs) + 40);
    return () => window.clearTimeout(timer);
  }, [durationMs, turnToken]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    swipeHandledRef.current = false;
    isDraggingRef.current = false;
    const rect = event.currentTarget.getBoundingClientRect();
    originRef.current = {
      x: event.clientX,
      y: event.clientY,
      time: Date.now(),
      pointerId: event.pointerId,
      width: Math.max(240, rect.width || 360),
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const origin = originRef.current;
    if (!origin || origin.pointerId !== event.pointerId) {
      return;
    }
    const deltaX = event.clientX - origin.x;
    const deltaY = event.clientY - origin.y;

    // Wait for slight horizontal intent before hijacking vertical scrolling.
    if (!isDraggingRef.current) {
      if (Math.abs(deltaX) < 10 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.15) {
        return;
      }
      isDraggingRef.current = true;
    }

    if (effectiveMode === 'none') {
      return;
    }

    // Add gentle rubber-band resistance at first/last page boundaries.
    const blockedForward = deltaX < 0 && !canGoNext;
    const blockedBackward = deltaX > 0 && !canGoPrevious;
    const dampenedX = blockedForward || blockedBackward ? deltaX * 0.2 : deltaX;
    const progress = Math.max(-1, Math.min(1, dampenedX / origin.width));

    if (deltaX < 0 && canGoNext) {
      syncPreview('next');
    } else if (deltaX > 0 && canGoPrevious) {
      syncPreview('prev');
    } else {
      syncPreview(null);
    }

    setDrag({ offsetX: dampenedX, progress, width: origin.width });
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const origin = originRef.current;
    originRef.current = null;
    const wasDragging = isDraggingRef.current;
    isDraggingRef.current = false;

    if (!origin || origin.pointerId !== event.pointerId) {
      setDrag(null);
      clearPreview();
      return;
    }

    const deltaX = event.clientX - origin.x;
    const deltaY = event.clientY - origin.y;
    const elapsedMs = Date.now() - origin.time;
    const swipe = classifySwipeGesture(deltaX, deltaY, elapsedMs);

    setDrag(null);

    if (swipe === 'next' && canGoNext) {
      swipeHandledRef.current = true;
      onNext();
      return;
    }
    if (swipe === 'prev' && canGoPrevious) {
      swipeHandledRef.current = true;
      onPrevious();
      return;
    }

    clearPreview();

    if (!wasDragging && Math.hypot(deltaX, deltaY) < 10) {
      const rect = event.currentTarget.getBoundingClientRect();
      const zone = classifyTapZone(event.clientX, rect.left, rect.width);
      swipeHandledRef.current = true;
      if (zone === 'next') {
        onNext();
      } else if (zone === 'prev') {
        onPrevious();
      } else {
        onToggleControls();
      }
    }
  };

  const handlePointerCancel = () => {
    originRef.current = null;
    isDraggingRef.current = false;
    setDrag(null);
    clearPreview();
  };

  const isDragging = drag !== null;
  const absProgress = drag ? Math.abs(drag.progress) : 0;

  let dragStyle: CSSProperties | undefined;
  let dragSheenStyle: CSSProperties | undefined;
  if (drag && effectiveMode === 'slide') {
    dragStyle = {
      transform: `translate3d(${drag.offsetX.toFixed(1)}px, 0, 0)`,
      transition: 'none',
      willChange: 'transform',
    };
  } else if (drag && effectiveMode === 'curl') {
    // Hinge on left edge when peeling forward (negative), right edge when pulling back.
    const angle = drag.progress * 68;
    const liftX = drag.offsetX * 0.32;
    const origin = drag.progress < 0 ? 'left center' : 'right center';
    const shadowSide = drag.progress < 0 ? 1 : -1;
    const shadowBlur = Math.round(14 + absProgress * 26);
    const shadowAlpha = Math.min(0.38, 0.08 + absProgress * 0.3).toFixed(2);
    dragStyle = {
      transformOrigin: origin,
      transform: `perspective(1800px) translate3d(${liftX.toFixed(1)}px, 0, 0) rotateY(${angle.toFixed(2)}deg)`,
      boxShadow: `${shadowSide * Math.round(8 + absProgress * 18)}px 6px ${shadowBlur}px rgba(24, 16, 10, ${shadowAlpha})`,
      transition: 'none',
      willChange: 'transform',
    };
    const sheenAlpha = Math.min(0.45, absProgress * 0.5).toFixed(2);
    dragSheenStyle = {
      opacity: 1,
      background:
        drag.progress < 0
          ? `linear-gradient(90deg, rgba(20,14,10,${(absProgress * 0.16).toFixed(2)}) 0%, rgba(255,250,242,0) 35%, rgba(255,248,236,${sheenAlpha}) 82%, rgba(20,14,10,${(absProgress * 0.28).toFixed(2)}) 100%)`
          : `linear-gradient(270deg, rgba(20,14,10,${(absProgress * 0.16).toFixed(2)}) 0%, rgba(255,250,242,0) 35%, rgba(255,248,236,${sheenAlpha}) 82%, rgba(20,14,10,${(absProgress * 0.28).toFixed(2)}) 100%)`,
    };
  }

  const stageCssVars = {
    '--br-turn-duration': `${durationMs}ms`,
  } as CSSProperties;

  const animationClass =
    isDragging || effectiveMode === 'none' || turnToken === 0
      ? 'br-page-turn'
      : `br-page-turn br-page-turn--${effectiveMode}-${direction}`;

  const showAnimatedSheen =
    !isDragging && effectiveMode === 'curl' && turnToken > 0;

  return (
    <div
      className="br-page-turn-viewport"
      style={stageCssVars}
      data-transition-mode={effectiveMode}
      data-turn-direction={direction}
      data-turn-duration={durationMs}
      data-turn-token={turnToken}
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
      {/* Cached adjacent page revealed smoothly underneath while dragging/curling */}
      <div
        ref={previewHostRef}
        className="br-page-turn-preview"
        aria-hidden="true"
      />
      <div
        key={turnToken}
        className={animationClass}
        style={dragStyle}
      >
        {children}
        {dragSheenStyle ? (
          <div
            className="br-page-curl-sheen br-page-curl-sheen--drag"
            style={dragSheenStyle}
            aria-hidden="true"
          />
        ) : showAnimatedSheen ? (
          <div className="br-page-curl-sheen" aria-hidden="true" />
        ) : null}
      </div>
    </div>
  );
}
