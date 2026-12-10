import { useState } from 'react'
import { activeRules, fmtNum, ruleState, VOTE_DAYS, XP_RULES, LIMITS } from '../game'
import { uid } from '../storage'
import type { Member, RuleProposal } from '../types'
import type { Player } from '../useGroup'

const ICONS = ['📚', '🧘', '🚶', '💧', '😴', '🥗', '🧠', '🎸', '🚭', '🏊', '🚲', '✍️']

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

export default function Rules({ me, members, rules, onClose, onPropose, onVote }: {
  me: Player; members: Member[]; rules: RuleProposal[]
  onClose: () => void
  onPropose: (r: RuleProposal) => Promise<void>
  onVote: (ruleId: string, yes: boolean) => Promise<void>
}) {
  const [proposing, setProposing] = useState(false)
  const [name, setName] = useState('Leitura')
  const [icon, setIcon] = useState('📚')
  const [unit, setUnit] = useState('min')
  const [unitsPerXp, setUnitsPerXp] = useState(2)
  const [dailyCap, setDailyCap] = useState(30)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const byId = new Map(members.map((m) => [m.id, m]))
  const active = activeRules(rules, members).filter((a) => !a.until)
  const pendingOrDone = [...rules].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  async function propose(r: Omit<RuleProposal, 'id' | 'proposedBy' | 'createdAt' | 'votes'>) {
    setBusy(true)
    setError('')
    try {
      const now = new Date().toISOString()
      await onPropose({ ...r, id: uid(), proposedBy: me.profile.id, createdAt: now, votes: { [me.profile.id]: { yes: true, at: now } } })
      setProposing(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao propor.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Regras do grupo</h2>
          <button className="icon-btn" onClick={onClose}>✕</button>
        </div>

        <section className="rule-block">
          <h4>Pontuação base (fixa)</h4>
          <ul className="rule-list">
            <li>+{XP_RULES.base} XP por treino · +{XP_RULES.perMinute} XP/min (até {LIMITS.durationXpCap} min)</li>
            <li>+1 XP a cada {XP_RULES.perCalories} kcal · +1 XP a cada {XP_RULES.perVolume} kg levantados · +1 XP a cada {XP_RULES.perReps} reps</li>
            <li>Sequência: +{XP_RULES.streakBonusPerDay * 100}% por dia seguido (até +{XP_RULES.streakBonusMax * XP_RULES.streakBonusPerDay * 100}%)</li>
          </ul>
        </section>

        <section className="rule-block">
          <h4>Regras extras em vigor</h4>
          {!active.length && <p className="muted">Nenhuma ainda. Proponha uma abaixo.</p>}
          {active.map(({ rule, from }) => {
            const removal = rules.find((x) => x.kind === 'remove' && x.targetId === rule.id && ruleState(x, members).status === 'pending')
            return (
              <div className="rule-card" key={rule.id}>
                <span className="rule-icon">{rule.icon}</span>
                <div className="grow">
                  <b>{rule.name}</b>
                  <small className="muted">1 XP a cada {fmtNum(rule.unitsPerXp)} {rule.unit} · até {rule.dailyCap} XP/dia · desde {fmtDate(from)}</small>
                </div>
                {!removal && (
                  <button className="btn small" disabled={busy} onClick={() => propose({ kind: 'remove', targetId: rule.id, name: rule.name, icon: rule.icon, unit: rule.unit, unitsPerXp: rule.unitsPerXp, dailyCap: rule.dailyCap })}>
                    Propor remoção
                  </button>
                )}
              </div>
            )
          })}
        </section>

        {!proposing ? (
          <button className="btn primary block" onClick={() => setProposing(true)}>+ Propor regra nova</button>
        ) : (
          <section className="rule-block card-inner">
            <h4>Nova regra</h4>
            <label htmlFor="rname">Atividade</label>
            <input id="rname" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
            <label>Ícone</label>
            <div className="icon-row">
              {ICONS.map((i) => <button key={i} className={`avatar-opt ${i === icon ? 'sel' : ''}`} onClick={() => setIcon(i)}>{i}</button>)}
            </div>
            <div className="row3">
              <div>
                <label htmlFor="runit">Unidade</label>
                <input id="runit" value={unit} maxLength={12} onChange={(e) => setUnit(e.target.value)} placeholder="min, páginas…" />
              </div>
              <div>
                <label htmlFor="rper">1 XP a cada</label>
                <input id="rper" type="number" min={0.1} step={0.5} value={unitsPerXp} onChange={(e) => setUnitsPerXp(+e.target.value)} />
              </div>
              <div>
                <label htmlFor="rcap">Máx. XP/dia</label>
                <input id="rcap" type="number" min={1} max={100} value={dailyCap} onChange={(e) => setDailyCap(+e.target.value)} />
              </div>
            </div>
            <small className="muted">Um treino comum dá 150 a 250 XP. Regras extras não contam para a sequência.</small>
            <button
              className="btn primary block"
              disabled={busy || !name.trim() || !unit.trim() || unitsPerXp <= 0 || dailyCap < 1 || dailyCap > 100}
              onClick={() => propose({ kind: 'add', name: name.trim(), icon, unit: unit.trim(), unitsPerXp, dailyCap: Math.round(dailyCap) })}
            >
              Enviar para votação
            </button>
            <button className="btn ghost block" onClick={() => setProposing(false)}>Cancelar</button>
          </section>
        )}
        {error && <p className="error-text">{error}</p>}

        <section className="rule-block">
          <h4>Votações</h4>
          <p className="muted small">Precisa de todos. Um "não" barra. Quem não votar em {VOTE_DAYS} dias conta como "sim".</p>
          {!pendingOrDone.length && <p className="muted">Nenhuma proposta ainda.</p>}
          {pendingOrDone.map((r) => {
            const st = ruleState(r, members)
            const myVote = r.votes?.[me.profile.id]
            const canVote = st.status === 'pending' && st.voters.includes(me.profile.id)
            return (
              <div className={`rule-card vote ${st.status}`} key={r.id}>
                <span className="rule-icon">{r.icon}</span>
                <div className="grow">
                  <b>{r.kind === 'remove' ? `Remover regra: ${r.name}` : r.kind === 'remove-trophy' ? `Remover troféu: ${r.name}` : r.name}</b>
                  {r.kind === 'add' && <small className="muted">1 XP a cada {fmtNum(r.unitsPerXp)} {r.unit} · até {r.dailyCap} XP/dia</small>}
                  <small className="muted">
                    Proposta de {byId.get(r.proposedBy)?.name ?? '—'} · {fmtDate(r.createdAt)}
                  </small>
                  <div className="voters">
                    {st.voters.map((v) => {
                      const vote = r.votes?.[v]
                      return (
                        <span key={v} className={`voter ${vote ? (vote.yes ? 'yes' : 'no') : ''}`} title={byId.get(v)?.name}>
                          {byId.get(v)?.avatar ?? '?'}{vote ? (vote.yes ? '✓' : '✗') : '…'}
                        </span>
                      )
                    })}
                  </div>
                  <span className={`status-pill ${st.status}`}>
                    {st.status === 'approved' ? `Aprovada em ${fmtDate(st.decidedAt!)}` : st.status === 'rejected' ? 'Recusada' : `Aberta até ${fmtDate(st.deadline)}`}
                  </span>
                </div>
                {canVote && (
                  <div className="vote-btns">
                    <button className={`btn small ${myVote?.yes ? 'primary' : ''}`} disabled={busy} onClick={() => onVote(r.id, true)}>Sim</button>
                    <button className={`btn small ${myVote && !myVote.yes ? 'danger' : ''}`} disabled={busy} onClick={() => onVote(r.id, false)}>Não</button>
                  </div>
                )}
              </div>
            )
          })}
        </section>
      </div>
    </div>
  )
}
