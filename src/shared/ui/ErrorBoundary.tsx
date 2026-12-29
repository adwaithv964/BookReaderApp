import { Component, type ReactNode } from 'react';
import { StateView } from './StateView';

interface ErrorBoundaryProps {
  readonly children: ReactNode;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  private handleReset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="br-container">
          <StateView
            variant="error"
            title="Something went wrong"
            message="This screen encountered an unexpected problem. You can try loading it again."
            actionLabel="Try again"
            onAction={this.handleReset}
          />
        </div>
      );
    }

    return this.props.children;
  }
}
