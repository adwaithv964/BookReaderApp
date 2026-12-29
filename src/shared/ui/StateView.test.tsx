import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { StateView } from './StateView';

describe('StateView', () => {
  it('renders loading state with polite live region and aria-busy', () => {
    render(
      <StateView
        variant="loading"
        title="Loading books"
        message="Reading local metadata."
      />,
    );
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(status).toHaveAttribute('aria-live', 'polite');
  });

  it('renders empty state with accessible heading and message', () => {
    render(
      <StateView
        variant="empty"
        title="Nothing here"
        message="Import a book to start reading."
      />,
    );
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Nothing here' })).toBeInTheDocument();
  });

  it('renders error and permission-denied as alert with action callback', () => {
    const onAction = vi.fn();
    const { rerender } = render(
      <StateView
        variant="error"
        title="Failed"
        message="Could not open file."
        actionLabel="Retry"
        onAction={onAction}
      />,
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onAction).toHaveBeenCalledTimes(1);

    rerender(
      <StateView
        variant="permission-denied"
        title="Access denied"
        message="Permission was declined."
        actionLabel="Grant access"
        onAction={onAction}
      />,
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Grant access' }));
    expect(onAction).toHaveBeenCalledTimes(2);
  });
});
