// Structured browser diagnostic logger for Stage 1 testing.
// Logs to DevTools console AND stores the last 120 events in memory/sessionStorage
// so mobile testers (without F12 DevTools) can copy logs in 1 tap if anything fails.

export type LogCategory = 'Auth' | 'DB' | 'UI' | 'Search' | 'Crash' | 'System'
export type LogLevel = 'info' | 'warn' | 'error'

export interface DiagnosticEntry {
  ts: string
  level: LogLevel
  category: LogCategory
  message: string
  detail?: unknown
}

const MAX_LOGS = 120
const STORAGE_KEY = 'ahara_diag_logs'
const buffer: DiagnosticEntry[] = []

function safeSerialize(val: unknown): unknown {
  if (val === undefined) return undefined
  if (val instanceof Error) {
    return { name: val.name, message: val.message, stack: val.stack }
  }
  try {
    return JSON.parse(JSON.stringify(val))
  } catch {
    return String(val)
  }
}

function persistBuffer() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(buffer.slice(-MAX_LOGS)))
  } catch {
    // ignore storage quota issues
  }
}

// Hydrate existing session logs on reload
try {
  const existing = sessionStorage.getItem(STORAGE_KEY)
  if (existing) {
    const parsed = JSON.parse(existing)
    if (Array.isArray(parsed)) buffer.push(...parsed.slice(-MAX_LOGS))
  }
} catch {
  // ignore
}

function record(level: LogLevel, category: LogCategory, message: string, detail?: unknown) {
  const entry: DiagnosticEntry = {
    ts: new Date().toISOString(),
    level,
    category,
    message,
    ...(detail !== undefined ? { detail: safeSerialize(detail) } : {}),
  }

  buffer.push(entry)
  if (buffer.length > MAX_LOGS) buffer.splice(0, buffer.length - MAX_LOGS)
  persistBuffer()

  const prefix = `[Āhāra:${category}]`
  const time = entry.ts.split('T')[1]?.replace('Z', '') || entry.ts

  if (level === 'error') {
    if (detail !== undefined) console.error(`${prefix} ${time} ❌ ${message}`, detail)
    else console.error(`${prefix} ${time} ❌ ${message}`)
  } else if (level === 'warn') {
    if (detail !== undefined) console.warn(`${prefix} ${time} ⚠️ ${message}`, detail)
    else console.warn(`${prefix} ${time} ⚠️ ${message}`)
  } else {
    if (detail !== undefined) console.log(`${prefix} ${time} ℹ️ ${message}`, detail)
    else console.log(`${prefix} ${time} ℹ️ ${message}`)
  }
}

export const logger = {
  info: (category: LogCategory, message: string, detail?: unknown) =>
    record('info', category, message, detail),
  warn: (category: LogCategory, message: string, detail?: unknown) =>
    record('warn', category, message, detail),
  error: (category: LogCategory, message: string, detail?: unknown) =>
    record('error', category, message, detail),
  getEntries: (): DiagnosticEntry[] => [...buffer],
  formatReport: (): string => {
    const header = [
      `=== Āhāra Stage 1 Diagnostic Log ===`,
      `Exported: ${new Date().toISOString()}`,
      `URL: ${typeof window !== 'undefined' ? window.location.href : 'N/A'}`,
      `UserAgent: ${typeof navigator !== 'undefined' ? navigator.userAgent : 'N/A'}`,
      `Total Events: ${buffer.length}`,
      `====================================`,
    ].join('\n')

    const lines = buffer.map(e => {
      const d = e.detail !== undefined ? ` | ${JSON.stringify(e.detail)}` : ''
      return `[${e.ts}] [${e.level.toUpperCase()}] [${e.category}] ${e.message}${d}`
    })

    return `${header}\n${lines.join('\n')}`
  },
  clear: () => {
    buffer.length = 0
    try { sessionStorage.removeItem(STORAGE_KEY) } catch {}
  },
}

let globalsAttached = false

export function attachGlobalCrashHandlers() {
  if (globalsAttached || typeof window === 'undefined') return
  globalsAttached = true

  // Expose helper on window for quick inspection in browser DevTools
  ;(window as any).__aharaLogs = {
    get: logger.getEntries,
    print: () => console.table(logger.getEntries()),
    exportText: logger.formatReport,
    clear: logger.clear,
  }

  logger.info('System', 'App initialized — diagnostic logging active (inspect window.__aharaLogs)')

  window.addEventListener('error', event => {
    logger.error('Crash', `Uncaught runtime error: ${event.message}`, {
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
      error: event.error,
    })
  })

  window.addEventListener('unhandledrejection', event => {
    logger.error('Crash', 'Unhandled promise rejection', event.reason)
  })
}
