import { useState, useEffect } from 'react'
import type { User, Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { logger } from '../lib/logger'

function checkUrlRecovery(): boolean {
  if (typeof window === 'undefined') return false
  const hash = window.location.hash || ''
  const search = window.location.search || ''
  return hash.includes('type=recovery') || search.includes('type=recovery')
}

function getRedirectUrl(): string | undefined {
  const envUrl = import.meta.env.VITE_SITE_URL as string | undefined
  if (envUrl && envUrl.trim()) return envUrl.trim().replace(/\/$/, '')
  if (typeof window !== 'undefined') return window.location.origin
  return undefined
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(checkUrlRecovery)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (error) logger.error('Auth', 'getSession failed', error)
      else logger.info('Auth', session?.user ? `Session restored for ${session.user.email}` : 'No active session')
      setSession(session)
      setUser(session?.user ?? null)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      logger.info('Auth', `Auth event: ${event}`, session?.user ? { email: session.user.email, id: session.user.id } : undefined)
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true)
      }
      setSession(session)
      setUser(session?.user ?? null)
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  const signUp = async (email: string, password: string) => {
    const redirectTo = getRedirectUrl()
    logger.info('Auth', `Attempting signUp for ${email}`, { redirectTo })
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: redirectTo },
    })
    if (error) logger.error('Auth', `signUp error for ${email}`, error)
    else logger.info('Auth', `signUp response for ${email}`, { hasSession: Boolean(data.session), userId: data.user?.id })
    return { data, error }
  }

  const signIn = async (email: string, password: string) => {
    logger.info('Auth', `Attempting signIn for ${email}`)
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) logger.warn('Auth', `signIn failed for ${email}: ${error.message}`)
    else logger.info('Auth', `signIn succeeded for ${email}`)
    return { data, error }
  }

  const resendVerification = async (email: string) => {
    const redirectTo = getRedirectUrl()
    logger.info('Auth', `Resending signup confirmation email to ${email}`)
    const { data, error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: redirectTo },
    })
    if (error) logger.error('Auth', 'resendVerification failed', error)
    return { data, error }
  }

  const requestPasswordReset = async (email: string) => {
    const clean = email.trim()
    const redirectTo = getRedirectUrl()
    logger.info('Auth', `Checking if email exists before password reset: ${clean}`)

    // Check if email actually exists in auth.users (via SQL RPC in supabase_phase1_fixes.sql)
    const check = await supabase.rpc('check_email_exists', { lookup_email: clean })
    if (!check.error && check.data === false) {
      logger.warn('Auth', `Password reset blocked — unregistered email: ${clean}`)
      return {
        data: null,
        error: { message: 'No account found with this email. Please check for typos or sign up.' } as any,
      }
    }

    logger.info('Auth', `Requesting password reset email for ${clean}`, { redirectTo })
    const { data, error } = await supabase.auth.resetPasswordForEmail(clean, {
      redirectTo,
    })
    if (error) logger.error('Auth', 'requestPasswordReset failed', error)
    else logger.info('Auth', `Password reset email dispatched for ${clean}`)
    return { data, error }
  }

  const updatePassword = async (newPassword: string) => {
    logger.info('Auth', 'Updating user password')
    const { data, error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) {
      logger.error('Auth', 'updatePassword failed', error)
    } else {
      logger.info('Auth', 'Password updated successfully')
      setIsPasswordRecovery(false)
      if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
        window.history.replaceState(null, '', window.location.pathname)
      }
    }
    return { data, error }
  }

  const clearRecoveryMode = () => setIsPasswordRecovery(false)

  const signOut = async () => {
    logger.info('Auth', 'Signing out user')
    await supabase.auth.signOut()
  }

  return {
    user,
    session,
    loading,
    isPasswordRecovery,
    clearRecoveryMode,
    signUp,
    signIn,
    resendVerification,
    requestPasswordReset,
    updatePassword,
    signOut,
  }
}
