import { useState } from 'react'
import { fmtNum, KING_RULES, MEDALS, TIER_COLORS, type Kingdom, type MedalTier } from '../game'
import type { Player } from '../useGroup'

const TIERS: MedalTier[] = ['diamante', 'ouro', 'prata', 'bronze', 'zoeira']
const TIER_ICON: Record<MedalTier, string> = { diamante: '💎', ouro: '🥇', prata: '🥈', bronze: '🥉', zoeira: '🤡' }

export default function Medals({ me, players, kingdoms }: { me: Player; players: Player[]; kingdoms: Kingdom[] }) {
  const byId = new Map(players.map((p) => [p.profile.id, p]))
  const [viewId, setViewId] = useState(me.profile.id)
  const view = players.find((p) => p.profile.id === viewId) ?? me
  const earned = new Set(view.medals.map((m) => m.id))

  const board = [...players]
    .map((p) => ({ p, counts: TIERS.map((t) => p.medals.filter((m) => m.tier === t).length) }))
    .sort((a, b) => {
      for (let i = 0; i < TIERS.length - 1; i++) if (b.counts[i] !== a.counts[i]) return b.counts[i] - a.counts[i]
      return 0
    })

  return (
    <div className="stack">
      <section className="card">
        <h3>Quadro de medalhas</h3>
        <table className="medal-table">
          <thead>
            <tr>
              <th />
              {TIERS.map((t) => <th key={t} style={{ color: TIER_COLORS[t] }} title={t}>{TIER_ICON[t]}</th>)}
            </tr>
          </thead>
          <tbody>
            {board.map(({ p, counts }) => (
              <tr key={p.profile.id} className={p.profile.id === viewId ? 'sel' : ''} onClick={() => setViewId(p.profile.id)}>
                <td>{p.profile.avatar} {p.profile.name}</td>
                {counts.map((c, i) => <td key={i}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        <small className="muted">Toque em alguém para ver as medalhas dessa pessoa.</small>
      </section>

      <section className="card">
        <h3>👑 Reis dos exercícios</h3>
        <small className="muted">
          Maior carga estimada para 1 repetição (fórmula de Epley). Para disputar, é preciso ter pelo menos {KING_RULES.minWorkouts} treinos com o exercício.
        </small>
        {!kingdoms.length && <p className="muted">Ninguém tem coroa ainda. Quem fizer {KING_RULES.minWorkouts} treinos com o mesmo exercício já disputa.</p>}
        <ul className="king-list">
          {kingdoms.map((k) => {
            const p = byId.get(k.userId)
            return (
              <li key={k.exercise} className={k.userId === me.profile.id ? 'me' : ''}>
                <div className="grow">
                  <b>Rei do {k.exercise}</b>
                  <small className="muted">{k.reps} × {fmtNum(k.weight)} kg ≈ {fmtNum(Math.round(k.best))} kg em 1 rep · {k.contenders} na disputa</small>
                </div>
                <span className="king-who">{p?.profile.avatar} {p?.profile.name}</span>
              </li>
            )
          })}
        </ul>
      </section>

      <h3 className="section-title">
        {view.profile.avatar} {view.profile.id === me.profile.id ? 'Suas medalhas' : `Medalhas de ${view.profile.name}`} · {view.medals.length}/{MEDALS.length}
      </h3>
      <div className="medal-grid">
        {MEDALS.map((m) => {
          const got = earned.has(m.id)
          const v = m.value(view.stats)
          const p = Math.min(v / m.goal, 1)
          return (
            <div key={m.id} className={`medal ${got ? 'got' : 'locked'} ${m.tier === 'zoeira' ? 'zoeira' : ''}`} style={{ ['--tc' as string]: TIER_COLORS[m.tier] }}>
              <div className="medal-icon">{m.icon}</div>
              <b>{m.name}</b>
              <small>{m.description}</small>
              {!got && (
                <>
                  <div className="mini-bar"><div style={{ width: `${p * 100}%`, background: TIER_COLORS[m.tier] }} /></div>
                  <small className="muted">{fmtNum(Math.min(v, m.goal))} / {fmtNum(m.goal)}</small>
                </>
              )}
              <span className="tier-tag">{m.tier}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
