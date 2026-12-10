import { useState } from 'react'
import { dayKey, fmtNum, LIMITS } from '../game'
import { uid } from '../storage'
import type { Activity, RuleProposal } from '../types'
import type { Player } from '../useGroup'

function localInputValue(d: Date) {
  const off = d.getTimezoneOffset()
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16)
}

export default function ActivityForm({ me, rule, onSave, onCancel }: {
  me: Player; rule: RuleProposal; onSave: (a: Activity) => Promise<void>; onCancel: () => void
}) {
  const [amount, setAmount] = useState<number | ''>('')
  const [when, setWhen] = useState(localInputValue(new Date()))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const day = dayKey(new Date(when))
  const usedToday = me.activities.filter((a) => a.ruleId === rule.id && dayKey(a.performedAt) === day).reduce((s, a) => s + a.xp, 0)
  const raw = Math.floor((Number(amount) || 0) / rule.unitsPerXp)
  const xp = Math.max(0, Math.min(raw, rule.dailyCap - usedToday))

  async function submit() {
    setError('')
    const d = new Date(when)
    if (!amount || amount <= 0) return setError(`Informe quantos ${rule.unit}.`)
    if (d.getTime() > Date.now() + 5 * 60000) return setError('Não dá para registrar no futuro.')
    if (Date.now() - d.getTime() > LIMITS.backfillDays * 86400000) return setError(`Só dá para registrar até ${LIMITS.backfillDays} dias atrás.`)
    setBusy(true)
    try {
      await onSave({ id: uid(), userId: me.profile.id, ruleId: rule.id, amount: Number(amount), performedAt: d.toISOString(), createdAt: new Date().toISOString() })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar.')
      setBusy(false)
    }
  }

  return (
    <div className="modal-bg" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{rule.icon} {rule.name}</h2>
          <button className="icon-btn" onClick={onCancel}>✕</button>
        </div>
        <p className="muted">1 XP a cada {fmtNum(rule.unitsPerXp)} {rule.unit} · até {rule.dailyCap} XP por dia. Não conta para a sequência.</p>
        <div className="row2">
          <div>
            <label htmlFor="amount">Quantidade ({rule.unit})</label>
            <input id="amount" type="number" inputMode="decimal" min={0} value={amount} onChange={(e) => setAmount(e.target.value === '' ? '' : +e.target.value)} autoFocus />
          </div>
          <div>
            <label htmlFor="awhen">Quando</label>
            <input id="awhen" type="datetime-local" value={when} max={localInputValue(new Date())} onChange={(e) => setWhen(e.target.value)} />
          </div>
        </div>
        <div className="xp-preview">
          <div className="row-between">
            <b>XP previsto</b>
            <b className="xp-total">+{xp} XP</b>
          </div>
          <small className="muted">Já ganhou {usedToday} de {rule.dailyCap} XP nesse dia.</small>
        </div>
        {error && <p className="error-text">{error}</p>}
        <button className="btn primary block big" disabled={busy} onClick={submit}>{busy ? 'Salvando…' : 'Salvar'}</button>
      </div>
    </div>
  )
}
