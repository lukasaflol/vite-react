import { useState } from 'react'
import { authErrorMessage, store } from '../storage'

export default function AuthScreen() {
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setMsg('')
    setOk('')
    if (!email.trim()) return setMsg('Digite seu e-mail.')
    if (mode !== 'reset' && !password) return setMsg('Digite sua senha.')
    setBusy(true)
    try {
      if (mode === 'in') await store.signIn(email.trim(), password)
      else if (mode === 'up') await store.signUp(email.trim(), password)
      else {
        await store.resetPassword(email.trim())
        setOk('Enviamos um link para criar uma nova senha. Confira seu e-mail (e o spam).')
      }
    } catch (err) {
      setMsg(authErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="onboarding">
      <div className="hero">
        <div className="hero-logo">⚡</div>
        <h1>LevelUp</h1>
        <p>Treine, ganhe XP, suba de nível e dispute o ranking com os amigos.</p>
      </div>

      <form className="card" onSubmit={submit}>
        {mode !== 'reset' && (
          <div className="segmented">
            <button type="button" className={mode === 'in' ? 'sel' : ''} onClick={() => setMode('in')}>Entrar</button>
            <button type="button" className={mode === 'up' ? 'sel' : ''} onClick={() => setMode('up')}>Criar conta</button>
          </div>
        )}
        {mode === 'reset' && <h2>Esqueci a senha</h2>}

        <label htmlFor="email">E-mail</label>
        <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />

        {mode !== 'reset' && (
          <>
            <label htmlFor="password">Senha</label>
            <input
              id="password"
              type="password"
              autoComplete={mode === 'up' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'up' ? 'mínimo 6 caracteres' : ''}
            />
          </>
        )}

        <button className="btn primary block" disabled={busy} type="submit">
          {busy ? 'Aguarde…' : mode === 'in' ? 'Entrar' : mode === 'up' ? 'Criar conta' : 'Enviar link'}
        </button>

        {mode === 'in' && (
          <button type="button" className="btn ghost block" onClick={() => setMode('reset')}>Esqueci a senha</button>
        )}
        {mode === 'reset' && (
          <button type="button" className="btn ghost block" onClick={() => setMode('in')}>Voltar</button>
        )}
        {mode === 'in' && store.mode === 'firebase' && (
          <p className="muted small center">Já usa o app Saúde & Treino? Entre com o mesmo e-mail e senha.</p>
        )}

        {msg && <p className="error-text">{msg}</p>}
        {ok && <p className="ok-text">{ok}</p>}
      </form>
    </div>
  )
}
