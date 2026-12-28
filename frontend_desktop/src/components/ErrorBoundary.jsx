import { Component } from 'react';
import PropTypes from 'prop-types';
import { Card, primary } from './kit';

// Keeps a crash inside one page, so the menu around it still works.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mx-auto max-w-lg py-8">
        <Card title="This page hit a problem">
          <p className="text-sm">Reload to try again, or pick another screen from the menu.</p>
          <button type="button" className={`${primary} mt-3`} onClick={() => window.location.reload()}>Reload</button>
        </Card>
      </div>
    );
  }
}

ErrorBoundary.propTypes = { children: PropTypes.node };
