import { useMemo, useState } from 'react'
import { CATALOG_NAMES, canonicalExercise, isKnownExercise } from '../exercises'
import {
  computeXP, dayKey, estimateCalories, fmtNum, fmtVolume, LIMITS, WORKOUT_TYPES, workoutVolume,
} from '../game'
import { uid } from '../storage'
import type { Workout } from '../types'
import type { Player } from '../useGroup'

interface DraftSet { reps: string; weight: string }
interface DraftExercise { name: string; sets: DraftSet[] }

function localInputValue(d: Date) {
  const off = d.getTimezoneOffset()
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16)
}
const num = (s: string) => {
  const n = parseFloat(s.replace(',', '.'))
  return isFinite(n) && n > 0 ? n : 0
}

export default function WorkoutForm({ me, bodyWeight, customExercises, onSave, onCancel }: {
  me: Player; bodyWeight?: number; customExercises: string[]
  onSave: (w: Workout) => Promise<void>; onCancel: () => void
}) {
  const [type, setType] = useState('musculacao')
  const [when, setWhen] = useState(localInputValue(new Date()))
  const [duration, setDuration] = useState(60)
  const [calories, setCalories] = useState<number | ''>('')
  const [exercises, setExercises] = useState<DraftExercise[]>([{ name: '', sets: [{ reps: '', weight: '' }] }])
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const cleanExercises = exercises
    .filter((e) => e.name.trim())
    .map((e) => ({
      name: canonicalExercise(e.name, customExercises),
      sets: e.sets.map((s) => ({ reps: Math.round(num(s.reps)), weight: num(s.weight) })).filter((s) => s.reps > 0),
    }))
    .filter((e) => e.sets.length)
  const draft = { durationMin: duration || 0, calories: Number(calories) || 0, exercises: cleanExercises }

  const preview = useMemo(() => {
    const d = new Date(when)
    const k = dayKey(d)
    const sameDay = me.scored.filter((w) => dayKey(w.performedAt) === k)
    const yesterday = dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1))
    const prevStreak = sameDay.length
      ? sameDay[0].streakAt - 1
      : me.scored.filter((w) => dayKey(w.performedAt) === yesterday).at(-1)?.streakAt ?? 0
    return computeXP(draft, prevStreak, sameDay.length + 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [when, duration, calories, exercises, me.scored])

  // "Última vez" por exercício (do próprio histórico)
  const last = useMemo(() => {
    const m = new Map<string, Workout['exercises'][number]>()
    for (const w of me.scored) for (const e of w.exercises) m.set(e.name, e)
    return m
  }, [me.scored])

  const setEx = (i: number, patch: Partial<DraftExercise>) =>
    setExercises((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const setSet = (i: number, k: number, patch: Partial<DraftSet>) =>
    setEx(i, { sets: exercises[i].sets.map((s, j) => (j === k ? { ...s, ...patch } : s)) })

  async function submit() {
    setError('')
    const d = new Date(when)
    if (isNaN(d.getTime())) return setError('Data inválida.')
    if (d.getTime() > Date.now() + 5 * 60000) return setError('Não dá para registrar treino no futuro.')
    if (Date.now() - d.getTime() > LIMITS.backfillDays * 86400000) return setError(`Só dá para registrar treinos dos últimos ${LIMITS.backfillDays} dias.`)
    if (!duration || duration < 5) return setError('Duração mínima: 5 minutos.')
    if (duration > LIMITS.duration) return setError(`Duração máxima: ${LIMITS.duration} minutos.`)
    if (Number(calories) > LIMITS.calories) return setError(`Máximo de ${LIMITS.calories} kcal por treino.`)
    setBusy(true)
    try {
      await onSave({
        id: uid(),
        userId: me.profile.id,
        performedAt: d.toISOString(),
        type,
        durationMin: Math.round(duration),
        calories: Math.round(Number(calories) || 0),
        exercises: cleanExercises,
        notes: notes.trim() || undefined,
        origin: 'levelup',
        createdAt: new Date().toISOString(),
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar.')
      setBusy(false)
    }
  }

  const suggestions = [...new Set([...Object.keys(me.stats.prs), ...customExercises, ...CATALOG_NAMES])]

  return (
    <div className="modal-bg" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Registrar treino</h2>
          <button className="icon-btn" onClick={onCancel}>✕</button>
        </div>

        <label>Modalidade</label>
        <div className="type-grid">
          {WORKOUT_TYPES.map((t) => (
            <button key={t.id} className={`type-opt ${t.id === type ? 'sel' : ''}`} onClick={() => setType(t.id)}>
              <span>{t.icon}</span>
              <small>{t.label}</small>
            </button>
          ))}
        </div>

        <div className="row2">
          <div>
            <label htmlFor="when">Quando</label>
            <input id="when" type="datetime-local" value={when} max={localInputValue(new Date())} onChange={(e) => setWhen(e.target.value)} />
          </div>
          <div>
            <label htmlFor="dur">Duração (min)</label>
            <input id="dur" type="number" inputMode="numeric" min={5} max={LIMITS.duration} value={duration || ''} onChange={(e) => setDuration(+e.target.value)} />
          </div>
        </div>

        <label htmlFor="kcal">Calorias (kcal)</label>
        <div className="input-with-btn">
          <input id="kcal" type="number" inputMode="numeric" min={0} max={LIMITS.calories} value={calories} placeholder="do relógio" onChange={(e) => setCalories(e.target.value === '' ? '' : +e.target.value)} />
          <button className="btn small" onClick={() => setCalories(estimateCalories(type, duration, bodyWeight))}>Estimar</button>
        </div>
        {!bodyWeight && <small className="muted">Sem relógio? "Estimar" usa seu peso. Cadastre-o no Perfil para ficar mais preciso (hoje usa 75 kg).</small>}

        <label>Exercícios <small className="muted">(uma linha por série)</small></label>
        <datalist id="exercises">{suggestions.map((e) => <option key={e} value={e} />)}</datalist>
        <div className="exercises">
          {exercises.map((ex, i) => {
            const name = ex.name.trim() ? canonicalExercise(ex.name, customExercises) : ''
            const pr = name ? me.stats.prs[name] : undefined
            const top = Math.max(0, ...ex.sets.map((s) => num(s.weight)))
            const prev = name ? last.get(name) : undefined
            const isNew = name && !isKnownExercise(ex.name, customExercises)
            return (
              <div className="exercise" key={i}>
                <div className="ex-head">
                  <input list="exercises" placeholder="Exercício" value={ex.name} onChange={(e) => setEx(i, { name: e.target.value })} />
                  <button className="icon-btn" aria-label="Remover exercício" onClick={() => setExercises((xs) => xs.filter((_, j) => j !== i))}>🗑️</button>
                </div>
                {name && name !== ex.name.trim() && <small className="muted">Vai salvar como <b>{name}</b></small>}
                {isNew && <small className="muted">Exercício novo: entra na lista do grupo.</small>}
                {prev && <small className="muted">Última vez: {prev.sets.map((s) => `${s.reps}×${fmtNum(s.weight)}`).join(' · ')}</small>}
                <div className="sets">
                  {ex.sets.map((st, k) => (
                    <div className="set-row" key={k}>
                      <span className="set-n">{k + 1}</span>
                      <input type="number" inputMode="numeric" min={0} placeholder="reps" value={st.reps} onChange={(e) => setSet(i, k, { reps: e.target.value })} />
                      <span>×</span>
                      <input type="number" inputMode="decimal" min={0} step={0.5} placeholder="kg" value={st.weight} onChange={(e) => setSet(i, k, { weight: e.target.value })} />
                      <button className="icon-btn" aria-label="Remover série" disabled={ex.sets.length === 1} onClick={() => setEx(i, { sets: ex.sets.filter((_, j) => j !== k) })}>✕</button>
                    </div>
                  ))}
                </div>
                <button className="btn small ghost" onClick={() => setEx(i, { sets: [...ex.sets, { ...ex.sets[ex.sets.length - 1] }] })}>+ série</button>
                {pr !== undefined && top > 0 && (
                  <small className={top > pr ? 'pr-hit' : 'muted'}>{top > pr ? `🎯 NOVO RECORDE! (antes ${fmtNum(pr)} kg)` : `Seu recorde: ${fmtNum(pr)} kg`}</small>
                )}
              </div>
            )
          })}
        </div>
        <button className="btn ghost block" onClick={() => setExercises((xs) => [...xs, { name: '', sets: [{ reps: '', weight: '' }] }])}>
          + Adicionar exercício
        </button>

        <label htmlFor="notes">Notas</label>
        <textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Como foi?" />

        <div className="xp-preview">
          <div className="row-between">
            <b>XP previsto</b>
            <b className="xp-total">+{fmtNum(preview.total)} XP</b>
          </div>
          <div className="xp-lines">
            <span>Treino +{preview.base}</span>
            <span>Tempo +{preview.duration}</span>
            <span>Calorias +{preview.calories}</span>
            <span>Volume +{preview.volume} <small>({fmtVolume(workoutVolume(draft))})</small></span>
            <span>Reps +{preview.reps}</span>
            <span className={preview.multiplier > 1 ? 'bonus' : preview.multiplier < 1 ? 'malus' : ''}>
              × {preview.multiplier.toFixed(2)} {preview.multiplier >= 1 ? 'sequência' : '(3º+ treino do dia)'}
            </span>
          </div>
        </div>

        {error && <p className="error-text">{error}</p>}
        <button className="btn primary block big" disabled={busy} onClick={submit}>
          {busy ? 'Salvando…' : 'Salvar e ganhar XP ⚡'}
        </button>
      </div>
    </div>
  )
}
