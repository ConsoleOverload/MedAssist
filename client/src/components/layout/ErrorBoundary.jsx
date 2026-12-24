import { Component } from 'react';
import { Button } from '../ui/Button.jsx';
import { Icon } from '../ui/Icon.jsx';

/** Contains a crash to one part of the screen. Give it a `key` that changes on navigation. */
export class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div role="alert" className="flex min-h-[50vh] flex-col items-center justify-center p-6 text-center">
        <Icon name="error" className="mb-3 !text-[40px] text-error" />
        <h1 className="text-lg font-semibold">This page ran into a problem</h1>
        <p className="mt-1 max-w-sm text-sm text-on-surface-variant">
          Your saved work is safe. Reload the page to continue. If it happens again, tell your administrator.
        </p>
        <Button icon="refresh" className="mt-4" onClick={() => window.location.reload()}>
          Reload page
        </Button>
      </div>
    );
  }
}
