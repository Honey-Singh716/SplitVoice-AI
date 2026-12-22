import { Component, type ReactNode } from "react";

/** Top-level error boundary — shows a recoverable fallback instead of a
 *  white screen when a page crashes. */
export default class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
          <h1 className="text-xl font-bold">Something went wrong</h1>
          <p className="max-w-md text-sm text-mist-400">
            An unexpected error occurred. Your data is safe — try reloading the page.
          </p>
          <button
            className="btn-primary"
            onClick={() => {
              this.setState({ error: null });
              window.location.reload();
            }}
          >
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
