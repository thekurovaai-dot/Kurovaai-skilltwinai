import { Component, type ReactNode } from 'react';

/**
 * If the WebGL stage fails (no context, a lost GPU, a driver error), show the
 * static backdrop instead of letting the error take down the page. The text
 * of the About section never depends on the 3D stage.
 */
export class StageBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('3D stage unavailable; showing the static fallback.', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
