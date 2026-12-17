import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button, SurfaceCard } from '../design-system/index.ts';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Sar Lote ErrorBoundary caught error:', error, info);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen desk-dot-grid flex items-center justify-center p-6">
          <SurfaceCard
            title="Something interrupted your desk"
            subtitle="Your local changes are safe. Try reloading this view."
            elevation="raised"
            className="max-w-md w-full"
            footer="If the problem persists, please sign out and sign back in."
          >
            <p className="text-sm text-[var(--text-muted)] break-words mb-4">
              {this.state.message}
            </p>
            <Button variant="primary" onClick={this.handleReset}>
              Reload workspace
            </Button>
          </SurfaceCard>
        </div>
      );
    }

    return this.props.children;
  }
}
