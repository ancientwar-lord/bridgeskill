import { Component, type ReactNode } from 'react';

interface OpenUIErrorBoundaryProps {
  resetKey: string;
  onCrash: (error: Error) => void;
  fallback?: ReactNode;
  children: ReactNode;
}

interface OpenUIErrorBoundaryState {
  hasError: boolean;
}

/**
 * Pure React ErrorBoundary for OpenUI <Renderer>.
 * Never triggers network requests inside render(); delegates crash reporting
 * cleanly to componentDidCatch so the parent can clear broken cache and start fallback.
 */
export class OpenUIErrorBoundary extends Component<
  OpenUIErrorBoundaryProps,
  OpenUIErrorBoundaryState
> {
  state: OpenUIErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): OpenUIErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    this.props.onCrash(error);
  }

  componentDidUpdate(prevProps: OpenUIErrorBoundaryProps): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback ?? null;
    }
    return this.props.children;
  }
}
