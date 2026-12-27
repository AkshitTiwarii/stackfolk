/* eslint-disable react/prop-types */
import { Component } from 'react'

/** Shows a message instead of an empty page when something on it breaks. */
export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  // Another page may work fine
  componentDidUpdate(before) {
    if (this.state.failed && before.route !== this.props.route) this.setState({ failed: false })
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" style={{ display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 18, minHeight: '100vh', padding: 20, textAlign: 'center' }}>
        <h1 style={{ fontSize: 28 }}>This page could not be shown</h1>
        <p>Load it again. If that does not help, try once more in a few minutes.</p>
        <button type="button" className="btn btn--accent" onClick={() => window.location.reload()}>Load again</button>
      </div>
    )
  }
}
