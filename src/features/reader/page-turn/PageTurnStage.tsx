import { useRef, type PointerEvent, type ReactNode } from 'react';
import { classifySwipeGesture, classifyTapZone } from './gestures';
import type { PageTransitionMode, PageTurnDirection } from './types';

export interface PageTurnStageProps {
  readonly effectiveMode: PageTransitionMode;
  readonly direction: PageTurnDirection;
  readonly turnToken: number;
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
}

/**
 * Renderer-independent page-turn container supporting tap zones, horizontal
 * swipe gestures, slide fallback, simulated curl with shadow/edge lighting,
 * and instant reduced-motion swaps without distorting text at rest.
 */
export function PageTurnStage({
  effectiveMode,
  direction,
  turnToken,
  onNext,
  onPrevious,
  onToggleControls,
  children,
}: PageTurnStageProps) {
  const originRef = useRef<PointerOrigin | null>(null);
  const swipeHandledRef = useRef(false);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    swipeHandledRef.current = false;
    originRef.current = {
      x: event.clientX,
      y: event.clientY,
      time: Date.now(),
      pointerId: event.pointerId,
    };
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const origin = originRef.current;
    originRef.current = null;
    if (!origin || origin.pointerId !== event.pointerId) {
      return;
    }

    const deltaX = event.clientX - origin.x;
    const deltaY = event.clientY - origin.y;
    const elapsedMs = Date.now() - origin.time;
    const swipe = classifySwipeGesture(deltaX, deltaY, elapsedMs);

    if (swipe === 'next') {
      swipeHandledRef.current = true;
      onNext();
      return;
    }
    if (swipe === 'prev') {
      swipeHandledRef.current = true;
      onPrevious();
      return;
    }

    // Small movement (< 10px) counts as a tap zone press.
    if (Math.hypot(deltaX, deltaY) < 10) {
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
  };

  const animationClass =
    effectiveMode === 'none' || turnToken === 0
      ? 'br-page-turn'
      : `br-page-turn br-page-turn--${effectiveMode}-${direction}`;

  return (
    <div
      className="br-page-turn-viewport"
      data-transition-mode={effectiveMode}
      data-turn-direction={direction}
      data-turn-token={turnToken}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onClick={(event) => {
        // Prevent bubbling into the outer reader surface toggle when handled.
        if (swipeHandledRef.current) {
          event.stopPropagation();
          swipeHandledRef.current = false;
        }
      }}
    >
      <div key={turnToken} className={animationClass}>
        {children}
        {effectiveMode === 'curl' && turnToken > 0 ? (
          <div className="br-page-curl-sheen" aria-hidden="true" />
        ) : null}
      </div>
    </div>
  );
}
