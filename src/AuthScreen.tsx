import { useState } from 'react'
import { useAuth } from './hooks/useAuth'

export default function AuthScreen() {
  const { signIn, signUp } = useAuth()
  const [mode,     setMode]     = useState<'login' | 'signup'>('login')
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [error,    setError]    = useState('')
  const [msg,      setMsg]      = useState('')
  const [loading,  setLoading]  = useState(false)

  const handle = async () => {
    setError(''); setMsg(''); setLoading(true)
    if (!email || !password) { setError('Enter email and password.'); setLoading(false); return }
    if (password.length < 6) { setError('Password needs 6+ characters.'); setLoading(false); return }

    if (mode === 'signup') {
      const { error } = await signUp(email, password)
      if (error) setError(error.message)
      else setMsg('Account created! You can now sign in.')
    } else {
      const { error } = await signIn(email, password)
      if (error) setError(error.message)
    }
    setLoading(false)
  }

  return (
    <div style={{
      minHeight:'100vh', background:'#2D4A3E',
      display:'flex', alignItems:'center', justifyContent:'center', padding:'24px'
    }}>
      <div style={{ width:'100%', maxWidth:'380px' }}>

        {/* Logo */}
        <div style={{ textAlign:'center', marginBottom:'36px' }}>
          <div style={{
            width:'64px', height:'64px', background:'rgba(255,255,255,0.12)',
            borderRadius:'18px', display:'inline-flex', alignItems:'center',
            justifyContent:'center', fontSize:'32px', marginBottom:'14px'
          }}>🌿</div>
          <div style={{ fontFamily:'Georgia,serif', fontSize:'32px', color:'#fff', letterSpacing:'-0.5px' }}>
            Āhāra
          </div>
          <div style={{ color:'rgba(255,255,255,0.45)', fontSize:'13px', marginTop:'4px' }}>
            Know what you eat. Know what it does.
          </div>
        </div>

        {/* Card */}
        <div style={{
          background:'rgba(255,255,255,0.1)', border:'1px solid rgba(255,255,255,0.18)',
          borderRadius:'18px', padding:'28px'
        }}>
          <div style={{ color:'#fff', fontWeight:600, fontSize:'15px', marginBottom:'20px' }}>
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </div>

          {/* Email */}
          <div style={{ marginBottom:'12px' }}>
            <div style={{ color:'rgba(255,255,255,0.6)', fontSize:'12px', marginBottom:'6px', fontWeight:500 }}>Email</div>
            <input
              type="email" value={email} placeholder="you@example.com"
              onChange={e => setEmail(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handle()}
              style={{
                width:'100%', background:'rgba(255,255,255,0.1)',
                border:'1px solid rgba(255,255,255,0.2)', borderRadius:'10px',
                padding:'11px 14px', color:'#fff', fontSize:'14px',
                outline:'none', boxSizing:'border-box'
              }}
            />
          </div>

          {/* Password */}
          <div style={{ marginBottom:'18px' }}>
            <div style={{ color:'rgba(255,255,255,0.6)', fontSize:'12px', marginBottom:'6px', fontWeight:500 }}>Password</div>
            <input
              type="password" value={password} placeholder="Min. 6 characters"
              onChange={e => setPassword(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handle()}
              style={{
                width:'100%', background:'rgba(255,255,255,0.1)',
                border:'1px solid rgba(255,255,255,0.2)', borderRadius:'10px',
                padding:'11px 14px', color:'#fff', fontSize:'14px',
                outline:'none', boxSizing:'border-box'
              }}
            />
          </div>

          {error && (
            <div style={{ background:'rgba(220,38,38,0.15)', border:'1px solid rgba(220,38,38,0.3)', borderRadius:'8px', padding:'10px 12px', color:'#fca5a5', fontSize:'12px', marginBottom:'14px' }}>
              {error}
            </div>
          )}
          {msg && (
            <div style={{ background:'rgba(43,104,73,0.2)', border:'1px solid rgba(43,104,73,0.4)', borderRadius:'8px', padding:'10px 12px', color:'#86efac', fontSize:'12px', marginBottom:'14px' }}>
              {msg}
            </div>
          )}

          {/* Submit */}
          <button onClick={handle} disabled={loading} style={{
            width:'100%', padding:'13px', background:'#fff', color:'#2D4A3E',
            border:'none', borderRadius:'10px', fontWeight:700, fontSize:'14px',
            cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1,
            marginBottom:'12px'
          }}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>

          {/* Toggle */}
          <button onClick={() => { setMode(m => m === 'login' ? 'signup' : 'login'); setError(''); setMsg('') }}
            style={{ background:'none', border:'none', color:'rgba(255,255,255,0.45)', fontSize:'12px', cursor:'pointer', width:'100%' }}>
            {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>
        </div>

        <div style={{ color:'rgba(255,255,255,0.2)', fontSize:'11px', textAlign:'center', marginTop:'20px' }}>
          Stage 1 — dev build
        </div>
      </div>
    </div>
  )
}
