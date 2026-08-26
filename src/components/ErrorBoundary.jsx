import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

// Catches render crashes anywhere below it and offers recovery instead of a white screen.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Hook a real error tracker (Sentry etc.) in here.
    console.error('Render error:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="pageHero notFound">
        <span className="eyebrow"><AlertTriangle size={14} /> Something went wrong</span>
        <h1>This section hit an unexpected error.</h1>
        <p style={{ color: 'var(--muted)', fontFamily: 'monospace', fontSize: 13 }}>
          {String(this.state.error.message || this.state.error)}
        </p>
        <div className="actions" style={{ justifyContent: 'center' }}>
          <button className="button" onClick={() => this.setState({ error: null })}>
            <RotateCcw size={16} /> Try again
          </button>
          <a className="button secondary" href="/">Reload app</a>
        </div>
      </section>
    );
  }
}
