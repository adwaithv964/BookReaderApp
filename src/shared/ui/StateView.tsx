import { IonIcon, IonSpinner } from '@ionic/react';
import {
  alertCircleOutline,
  bookOutline,
  lockClosedOutline,
} from 'ionicons/icons';
import type { ReactNode } from 'react';

export type StateViewVariant =
  | 'loading'
  | 'empty'
  | 'error'
  | 'permission-denied';

export interface StateViewProps {
  readonly variant: StateViewVariant;
  readonly title: string;
  readonly message: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  readonly secondaryAction?: ReactNode;
  readonly icon?: ReactNode;
}

export function StateView({
  variant,
  title,
  message,
  actionLabel,
  onAction,
  secondaryAction,
  icon,
}: StateViewProps) {
  const isAlert = variant === 'error' || variant === 'permission-denied';

  const renderIcon = () => {
    if (icon) {
      return icon;
    }
    if (variant === 'loading') {
      return <IonSpinner name="crescent" aria-hidden="true" />;
    }
    if (variant === 'error') {
      return <IonIcon icon={alertCircleOutline} aria-hidden="true" />;
    }
    if (variant === 'permission-denied') {
      return <IonIcon icon={lockClosedOutline} aria-hidden="true" />;
    }
    return <IonIcon icon={bookOutline} aria-hidden="true" />;
  };

  return (
    <section
      className={`br-state br-state--${variant}`}
      role={isAlert ? 'alert' : 'status'}
      aria-live={isAlert ? 'assertive' : 'polite'}
      aria-busy={variant === 'loading' ? true : undefined}
    >
      <div className="br-state__icon-wrap">{renderIcon()}</div>
      <h2 className="br-state__title">{title}</h2>
      <p className="br-state__message">{message}</p>
      {(actionLabel && onAction) || secondaryAction ? (
        <div className="br-state__actions">
          {actionLabel && onAction ? (
            <button
              type="button"
              className="br-btn br-btn--primary"
              onClick={onAction}
            >
              {actionLabel}
            </button>
          ) : null}
          {secondaryAction}
        </div>
      ) : null}
    </section>
  );
}
