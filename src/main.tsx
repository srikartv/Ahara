import React from 'react'
import ReactDOM from 'react-dom/client'
import App from "./app/App"
import { ErrorBoundary } from "./app/ErrorBoundary"
import { attachGlobalCrashHandlers } from "./lib/logger"
import './styles/index.css'

attachGlobalCrashHandlers()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)
