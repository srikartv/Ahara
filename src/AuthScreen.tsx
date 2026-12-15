import { useState, useEffect } from 'react'
import { useAuth } from './hooks/useAuth'
import { logger } from './lib/logger'

interface AuthScreenProps {
  recoveryMode?: boolean
  onRecoveryComplete?: () => void
}

function formatAuthError(raw: string): string {
  const lower = raw.toLowerCase()
  if (lower.includes('rate limit') || lower.includes('over_email_send_rate_limit')) {
    return 'Email sending limit reached (Supabase free tier allows ~4 emails/hour). Please wait a little while or ask the admin to temporarily disable email confirmation.'
  }
  return raw
}

export default function AuthScreen({ recoveryMode = false, onRecoveryComplete }: AuthScreenProps) {
  const { signIn, signUp, resendVerification, requestPasswordReset, updatePassword } = useAuth()
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot' | 'recovery'>(
    recoveryMode ? 'recovery' : 'login'
  )
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [loading, setLoading] = useState(false)
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false)
  const [resending, setResending] = useState(false)

  useEffect(() => {
    if (recoveryMode) {
      setMode('recovery')
      setError('')
      setMsg('Enter a new password for your Āhāra account.')
    }
  }, [recoveryMode])

  // Check URL hash for expired/invalid email confirmation or reset link errors
  useEffect(() => {
    if (typeof window === 'undefined') return
    const hash = window.location.hash
    if (hash.includes('error_description=')) {
      const params = new URLSearchParams(hash.replace(/^#/, ''))
      const desc = params.get('error_description')
      if (desc) {
        logger.warn('Auth', `URL auth error: ${desc}`)
        setError(decodeURIComponent(desc.replace(/\+/g, ' ')))
        window.history.replaceState(null, '', window.location.pathname)
      }
    }
  }, [])

  const switchMode = (next: 'login' | 'signup' | 'forgot') => {
    setMode(next)
    setError('')
    setMsg('')
    setNeedsEmailConfirm(false)
  }

  const handleResend = async () => {
    if (!email.trim()) {
      setError('Enter your email above first so we can resend the link.')
      return
    }
    setResending(true)
    setError('')
    const { error } = await resendVerification(email.trim())
    if (error) setError(formatAuthError(error.message))
    else setMsg(`Verification email resent to ${email.trim()}. Please check your inbox and spam folder.`)
    setResending(false)
  }

  const handle = async () => {
    setError('')
    setMsg('')
    setNeedsEmailConfirm(false)

    const cleanEmail = email.trim()

    if (mode === 'forgot') {
      if (!cleanEmail) {
        setError('Please enter your email address.')
        return
      }
      setLoading(true)
      const { error } = await requestPasswordReset(cleanEmail)
      if (error) {
        setError(formatAuthError(error.message))
      } else {
        setMsg(
          `Password reset link sent to ${cleanEmail}! Open the link in your email to set a new password.`
        )
      }
      setLoading(false)
      return
    }

    if (mode === 'recovery') {
      if (!password || password.length < 6) {
        setError('New password must be at least 6 characters.')
        return
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.')
        return
      }
      setLoading(true)
      const { error } = await updatePassword(password)
      if (error) {
        setError(error.message)
      } else {
        setMsg('Password updated! Redirecting...')
        setTimeout(() => {
          onRecoveryComplete?.()
        }, 600)
      }
      setLoading(false)
      return
    }

    if (!cleanEmail || !password) {
      setError('Please enter both email and password.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    if (mode === 'signup') {
      if (password !== confirmPassword) {
        setError('Passwords do not match.')
        return
      }
      setLoading(true)
      const { data, error } = await signUp(cleanEmail, password)
      if (error) {
        setError(formatAuthError(error.message))
      } else if (data?.user?.identities && data.user.identities.length === 0) {
        setError('An account with this email already exists. Try signing in or click "Forgot password?".')
      } else if (data?.user && !data?.session) {
        setMsg(
          `Verify your email! We sent a confirmation link to ${cleanEmail}. Click the link in your inbox (or spam folder) to activate your account.`
        )
        setPassword('')
        setConfirmPassword('')
      } else {
        setMsg('Account created! Signing you in...')
      }
      setLoading(false)
      return
    }

    // Login mode
    setLoading(true)
    const { error } = await signIn(cleanEmail, password)
    if (error) {
      if (error.message.toLowerCase().includes('email not confirmed')) {
        setNeedsEmailConfirm(true)
        setError('Your email is not verified yet. Please click the confirmation link sent to your inbox.')
      } else {
        setError(error.message)
      }
    }
    setLoading(false)
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    background: 'rgba(255,255,255,0.1)',
    border: '1px solid rgba(255,255,255,0.22)',
    borderRadius: '10px',
    padding: '11px 14px',
    color: '#fff',
    fontSize: '14px',
    outline: 'none',
    boxSizing: 'border-box',
  }

  const titles = {
    login: 'Sign in',
    signup: 'Create your account',
    forgot: 'Reset your password',
    recovery: 'Set a new password',
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#2D4A3E',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
    >
      <div style={{ width: '100%', maxWidth: '390px' }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '30px' }}>
          <div
            style={{
              width: '64px',
              height: '64px',
              background: 'rgba(255,255,255,0.12)',
              borderRadius: '18px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '32px',
              marginBottom: '12px',
            }}
          >
            🌿
          </div>
          <div
            style={{
              fontFamily: 'Georgia, serif',
              fontSize: '32px',
              color: '#fff',
              letterSpacing: '-0.5px',
            }}
          >
            Āhāra
          </div>
          <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: '13px', marginTop: '4px' }}>
            Know what you eat. Know what it does.
          </div>
        </div>

        {/* Card */}
        <div
          style={{
            background: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.18)',
            borderRadius: '18px',
            padding: '26px',
          }}
        >
          <div style={{ color: '#fff', fontWeight: 600, fontSize: '16px', marginBottom: '18px' }}>
            {titles[mode]}
          </div>

          {/* Email field (shown for login, signup, forgot) */}
          {mode !== 'recovery' && (
            <div style={{ marginBottom: '12px' }}>
              <div
                style={{
                  color: 'rgba(255,255,255,0.7)',
                  fontSize: '12px',
                  marginBottom: '6px',
                  fontWeight: 500,
                }}
              >
                Email
              </div>
              <input
                type="email"
                value={email}
                placeholder="you@example.com"
                onChange={e => setEmail(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handle()}
                style={inputStyle}
              />
            </div>
          )}

          {/* Password field (shown for login, signup, recovery) */}
          {mode !== 'forgot' && (
            <div style={{ marginBottom: mode === 'login' ? '8px' : '12px' }}>
              <div
                style={{
                  color: 'rgba(255,255,255,0.7)',
                  fontSize: '12px',
                  marginBottom: '6px',
                  fontWeight: 500,
                }}
              >
                {mode === 'recovery' ? 'New Password' : 'Password'}
              </div>
              <input
                type="password"
                value={password}
                placeholder="Min. 6 characters"
                onChange={e => setPassword(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handle()}
                style={inputStyle}
              />
            </div>
          )}

          {/* Forgot password link under password on login */}
          {mode === 'login' && (
            <div style={{ textAlign: 'right', marginBottom: '16px' }}>
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'rgba(255,255,255,0.65)',
                  fontSize: '12px',
                  cursor: 'pointer',
                  padding: 0,
                  textDecoration: 'underline',
                }}
              >
                Forgot password?
              </button>
            </div>
          )}

          {/* Confirm Password field (signup & recovery) */}
          {(mode === 'signup' || mode === 'recovery') && (
            <div style={{ marginBottom: '18px' }}>
              <div
                style={{
                  color: 'rgba(255,255,255,0.7)',
                  fontSize: '12px',
                  marginBottom: '6px',
                  fontWeight: 500,
                }}
              >
                Confirm Password
              </div>
              <input
                type="password"
                value={confirmPassword}
                placeholder="Re-enter password"
                onChange={e => setConfirmPassword(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handle()}
                style={inputStyle}
              />
            </div>
          )}

          {error && (
            <div
              style={{
                background: 'rgba(220,38,38,0.18)',
                border: '1px solid rgba(248,113,113,0.4)',
                borderRadius: '10px',
                padding: '10px 12px',
                color: '#fecaca',
                fontSize: '12px',
                lineHeight: 1.45,
                marginBottom: '14px',
              }}
            >
              <div>{error}</div>
              {needsEmailConfirm && (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  style={{
                    marginTop: '8px',
                    background: 'rgba(255,255,255,0.16)',
                    border: '1px solid rgba(255,255,255,0.3)',
                    color: '#fff',
                    borderRadius: '8px',
                    padding: '6px 10px',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {resending ? 'Sending...' : 'Resend verification email'}
                </button>
              )}
            </div>
          )}

          {msg && (
            <div
              style={{
                background: 'rgba(34,197,94,0.18)',
                border: '1px solid rgba(134,239,172,0.4)',
                borderRadius: '10px',
                padding: '11px 13px',
                color: '#bbf7d0',
                fontSize: '12.5px',
                lineHeight: 1.5,
                marginBottom: '14px',
              }}
            >
              {msg}
            </div>
          )}

          {/* Submit */}
          <button
            type="button"
            onClick={handle}
            disabled={loading}
            style={{
              width: '100%',
              padding: '13px',
              background: '#fff',
              color: '#2D4A3E',
              border: 'none',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '14px',
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.7 : 1,
              marginBottom: '12px',
            }}
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign in'
              : mode === 'signup'
              ? 'Create account'
              : mode === 'forgot'
              ? 'Send password reset link'
              : 'Save new password'}
          </button>

          {/* Footer navigation links */}
          {mode === 'login' && (
            <button
              type="button"
              onClick={() => switchMode('signup')}
              style={{
                background: 'none',
                border: 'none',
                color: 'rgba(255,255,255,0.6)',
                fontSize: '12.5px',
                cursor: 'pointer',
                width: '100%',
              }}
            >
              Don&apos;t have an account? <strong style={{ color: '#fff' }}>Sign up</strong>
            </button>
          )}

          {(mode === 'signup' || mode === 'forgot') && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              style={{
                background: 'none',
                border: 'none',
                color: 'rgba(255,255,255,0.6)',
                fontSize: '12.5px',
                cursor: 'pointer',
                width: '100%',
              }}
            >
              ← Back to sign in
            </button>
          )}
        </div>

        <div
          style={{
            color: 'rgba(255,255,255,0.28)',
            fontSize: '11px',
            textAlign: 'center',
            marginTop: '18px',
          }}
        >
          Stage 1 — Āhāra Preview
        </div>
      </div>
    </div>
  )
}
