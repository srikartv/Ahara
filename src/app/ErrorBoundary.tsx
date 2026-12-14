import React from 'react'
import { logger } from '../lib/logger'

interface State {
  hasError: boolean
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Silent background logging to browser DevTools console only
    logger.error('Crash', `React component crash: ${error.message}`, {
      stack: error.stack,
      componentStack: info.componentStack,
    })
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#2D4A3E',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          color: '#fff',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '400px',
            background: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.2)',
            borderRadius: '18px',
            padding: '28px',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '32px', marginBottom: '10px' }}>🌿</div>
          <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '22px', margin: '0 0 8px' }}>
            Something went wrong
          </h2>
          <p
            style={{
              fontSize: '13px',
              color: 'rgba(255,255,255,0.75)',
              lineHeight: 1.5,
              marginBottom: '18px',
            }}
          >
            Please refresh the page to continue.
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              width: '100%',
              padding: '12px 16px',
              background: '#fff',
              color: '#2D4A3E',
              border: 'none',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            Reload App
          </button>
        </div>
      </div>
    )
  }
}
