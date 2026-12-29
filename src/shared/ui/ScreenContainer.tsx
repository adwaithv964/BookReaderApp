import type { ReactNode } from 'react';

interface ScreenContainerProps {
  readonly children: ReactNode;
  readonly wide?: boolean;
  readonly id?: string;
  readonly ariaLabel?: string;
}

export function ScreenContainer({
  children,
  wide = false,
  id,
  ariaLabel,
}: ScreenContainerProps) {
  return (
    <main
      id={id}
      tabIndex={id ? -1 : undefined}
      aria-label={ariaLabel}
      className={wide ? 'br-container br-container--wide' : 'br-container'}
    >
      {children}
    </main>
  );
}
