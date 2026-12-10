import { useEffect, useState } from 'react'
import { AVATARS, WEEKDAYS } from '../constants'
import { authErrorMessage, newGroupCode, seedDemo, store, type AuthUser } from '../storage'
import type { Group } from '../types'

export default function Onboarding({ user, onDone }: { user: AuthUser; onDone: (groupCode: string) => Promise<void> }) {
  const urlCode = new URLSearchParams(location.search).get('g')?.toUpperCase() ?? ''
  const [step, setStep] = useState<'start' | 'create' | 'join' | 'profile'>(urlCode ? 'join' : 'start')
  const [groupName, setGroupName] = useState('')
  const [code, setCode] = useState(urlCode)
  const [group, setGroup] = useState<Group | null>(null)
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState(AVATARS[0])
  const [days, setDays] = useState<number[]>([1, 3, 5])
  const [demo, setDemo] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function joinGroup(c: string) {
    setError('')
    setBusy(true)
    try {
      const g = await store.getGroup(c.trim().toUpperCase())
      if (!g) return setError('Grupo não encontrado. Confira o código.')
      setGroup(g)
      setStep('profile')
    } catch (e) {
      setError(authErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (urlCode) joinGroup(urlCode)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function createGroup() {
    if (!groupName.trim()) return setError('Dê um nome para o grupo.')
    setBusy(true)
    setError('')
    try {
      let c = newGroupCode()
      while (await store.getGroup(c)) c = newGroupCode()
      const g: Group = { code: c, name: groupName.trim(), createdBy: user.uid, createdAt: new Date().toISOString() }
      await store.createGroup(g)
      setGroup(g)
      setStep('profile')
    } catch (e) {
      setError(authErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function finish() {
    if (!group) return
    if (!name.trim()) return setError('Como seus amigos te chamam?')
    setBusy(true)
    setError('')
    try {
      await store.saveMember(group.code, {
        id: user.uid, name: name.trim(), avatar, trainingDays: [...days].sort(), joinedAt: new Date().toISOString(),
      })
      if (demo) await seedDemo(group.code)
      history.replaceState(null, '', location.pathname)
      await onDone(group.code)
    } catch (e) {
      setError(authErrorMessage(e))
      setBusy(false)
    }
  }

  return (
    <div className="onboarding">
      <div className="hero">
        <div className="hero-logo">⚡</div>
        <h1>LevelUp</h1>
        <p>{user.email}</p>
      </div>

      <div className="card">
        {step === 'start' && (
          <>
            <button className="btn primary block" onClick={() => setStep('create')}>Criar um grupo</button>
            <button className="btn block" onClick={() => setStep('join')}>Entrar com código</button>
            <button className="btn ghost block" onClick={() => store.signOut()}>Sair da conta</button>
          </>
        )}

        {step === 'create' && (
          <>
            <label htmlFor="gname">Nome do grupo</label>
            <input id="gname" value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Ex.: Os Marombas" autoFocus />
            <button className="btn primary block" disabled={busy} onClick={createGroup}>Criar</button>
            <button className="btn ghost block" onClick={() => setStep('start')}>Voltar</button>
          </>
        )}

        {step === 'join' && (
          <>
            <label htmlFor="gcode">Código do grupo</label>
            <input id="gcode" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC123" maxLength={6} className="code-input" autoFocus />
            <button className="btn primary block" disabled={busy || code.length < 6} onClick={() => joinGroup(code)}>Entrar</button>
            <button className="btn ghost block" onClick={() => setStep('start')}>Voltar</button>
          </>
        )}

        {step === 'profile' && group && (
          <>
            <h2>{group.name}</h2>
            <p className="muted">Código: <b>{group.code}</b></p>

            <label htmlFor="pname">Seu nome no grupo</label>
            <input id="pname" value={name} onChange={(e) => setName(e.target.value)} placeholder="Apelido" maxLength={20} />

            <label>Avatar</label>
            <div className="avatar-grid">
              {AVATARS.map((a) => (
                <button key={a} className={`avatar-opt ${a === avatar ? 'sel' : ''}`} onClick={() => setAvatar(a)}>{a}</button>
              ))}
            </div>

            <label>Dias de treino da sua ficha</label>
            <DayPicker value={days} onChange={setDays} />
            <small className="muted">Serve para as medalhas Semana Perfeita e Hora Extra. Dá para mudar depois.</small>

            {store.mode === 'local' && (
              <label className="check">
                <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
                Adicionar 3 amigos fictícios para testar
              </label>
            )}
            <button className="btn primary block" disabled={busy} onClick={finish}>Bora treinar! 🚀</button>
          </>
        )}

        {error && <p className="error-text">{error}</p>}
      </div>
    </div>
  )
}

export function DayPicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div className="day-picker">
      {[1, 2, 3, 4, 5, 6, 0].map((d) => (
        <button
          key={d}
          type="button"
          className={value.includes(d) ? 'sel' : ''}
          onClick={() => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d])}
        >
          {WEEKDAYS[d]}
        </button>
      ))}
    </div>
  )
}
