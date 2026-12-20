import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error_message: "" };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error_message: error?.message || "" };
  }

  componentDidCatch(error, info) {
    console.error("Lahori Bites UI error:", error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center px-4">
        <div className="card-surface max-w-lg w-full p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-danger-soft text-danger flex items-center justify-center mx-auto mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 9v4M12 17h.01" />
              <path d="M10.3 3.9 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-ink">Something went wrong</h1>
          <p className="text-sm text-muted mt-2">
            The page could not be displayed. Your data is safe — try reloading or return to the start page.
          </p>
          {this.state.error_message && (
            <p className="mt-4 text-xs text-danger bg-danger-soft rounded-lg px-3 py-2 break-words">
              {this.state.error_message}
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => this.setState({ hasError: false, error_message: "" })}
              className="px-5 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-hover"
            >
              Try again
            </button>
            <button
              onClick={() => window.location.assign("/")}
              className="px-5 py-2.5 rounded-xl border border-border bg-white text-ink text-sm font-semibold hover:bg-cream"
            >
              Go to start
            </button>
          </div>
        </div>
      </div>
    );
  }
}
