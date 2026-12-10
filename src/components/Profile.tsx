import { useState } from 'react'
import { AVATARS, WEEKDAYS } from '../constants'
import { fmtMinutes, fmtNum, fmtVolume, KING_RULES, LIMITS, TIERS, XP_RULES, xpForLevel } from '../game'
import type { Account, Group, Member } from '../types'
import type { Player } from '../useGroup'
import { Stat, XPBar } from './Home'
import { DayPicker } from './Onboarding'

export default function ProfileView({ me, group, email, account, onSave, onRules, onLogout }: {
  me: Player; group: Group | null; email: string | null; account: Account
  onSave: (m: Member, a: Account) => Promise<void>; onRules: () => void; onLogout: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(me.profile.name)
  const [avatar, setAvatar] = useState(me.profile.avatar)
  const [days, setDays] = useState<number[]>(me.profile.trainingDays ?? [])
  const [bw, setBw] = useState<number | ''>(account.bodyWeight ?? '')
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const s = me.stats
  const inviteUrl = `${location.origin}${location.pathname}?g=${account.groupCode}`
  const inviteText = `Bora competir no LevelUp! Entra no grupo "${group?.name}" com o código ${account.groupCode}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${inviteText}\n${inviteUrl}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* sem clipboard: o link fica visível para copiar à mão */
    }
  }
  async function share() {
    if (navigator.share) {
      try { await navigator.share({ title: 'LevelUp', text: inviteText, url: inviteUrl }) } catch { /* cancelado */ }
    } else copy()
  }

  const prs = Object.entries(s.prs).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const plan = me.profile.trainingDays ?? []

  return (
    <div className="stack">
      <section className="card">
        <div className="hero-row">
          <div className="avatar lg">{me.profile.avatar}</div>
          <div className="grow">
            <h2>{me.profile.name}</h2>
            <div style={{ color: me.tier.color }}>{me.tier.icon} {me.tier.title} · Nível {me.level.level}</div>
            <small className="muted">{email}</small>
          </div>
          <button className="btn small" onClick={() => setEditing(!editing)}>{editing ? 'Fechar' : 'Editar'}</button>
        </div>
        <XPBar player={me} />
        {(me.kingdoms.length > 0 || me.trophies.length > 0) && (
          <div className="crowns">
            {me.kingdoms.map((k) => <span key={k.exercise} className="crown-pill">👑 Rei do {k.exercise}</span>)}
            {me.trophies.map((t) => <span key={t.id} className={`crown-pill ${t.zoeira ? 'zoeira' : ''}`}>{t.icon} {t.name}</span>)}
          </div>
        )}

        {editing && (
          <div className="edit-box">
            <label htmlFor="ename">Nome</label>
            <input id="ename" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} />
            <label>Avatar</label>
            <div className="avatar-grid">
              {AVATARS.map((a) => (
                <button key={a} className={`avatar-opt ${a === avatar ? 'sel' : ''}`} onClick={() => setAvatar(a)}>{a}</button>
              ))}
            </div>
            <label>Dias de treino da ficha</label>
            <DayPicker value={days} onChange={setDays} />
            <label htmlFor="ebw">Peso corporal (kg) <small className="muted">· privado, só para estimar calorias</small></label>
            <input id="ebw" type="number" inputMode="decimal" value={bw} onChange={(e) => setBw(e.target.value === '' ? '' : +e.target.value)} />
            <button
              className="btn primary block"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                try {
                  await onSave(
                    { ...me.profile, name: name.trim() || me.profile.name, avatar, trainingDays: [...days].sort() },
                    { ...account, bodyWeight: bw === '' ? undefined : bw },
                  )
                  setEditing(false)
                } finally {
                  setBusy(false)
                }
              }}
            >
              Salvar
            </button>
          </div>
        )}
      </section>

      <section className="card">
        <div className="row-between">
          <h3>Minha ficha</h3>
          <small className="muted">{plan.length ? `${plan.length} dias/semana` : 'sem dias marcados'}</small>
        </div>
        <div className="day-picker readonly">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => <span key={d} className={plan.includes(d) ? 'sel' : ''}>{WEEKDAYS[d]}</span>)}
        </div>
      </section>

      <section className="card invite">
        <h3>Convide a galera</h3>
        <div className="invite-code">{account.groupCode}</div>
        <p className="muted small break">{inviteUrl}</p>
        <button className="btn primary block" onClick={share}>Compartilhar convite 📲</button>
        <button className="btn block" onClick={copy}>{copied ? 'Copiado ✅' : 'Copiar link'}</button>
      </section>

      <button className="card clickable rules-link" onClick={onRules}>
        <span>📜</span>
        <div className="grow"><b>Regras do grupo</b><small className="muted">Pontuação, regras extras e votações</small></div>
        <span className="chev">›</span>
      </button>

      <section className="grid-4">
        <Stat icon="🏋️" label="Treinos" value={fmtNum(s.workouts)} />
        <Stat icon="⏱️" label="Tempo total" value={fmtMinutes(s.minutes)} />
        <Stat icon="🔥" label="kcal total" value={fmtNum(s.calories)} />
        <Stat icon="⚖️" label="Volume" value={fmtVolume(s.volume)} />
        <Stat icon="🔁" label="Repetições" value={fmtNum(s.reps)} />
        <Stat icon="📈" label="Melhor sequência" value={`${s.bestStreak} d`} />
        <Stat icon="✅" label="Semanas perfeitas" value={String(s.perfectWeeks)} />
        <Stat icon="🥇" label="Semanas em 1º" value={String(s.weeklyWins)} />
      </section>

      {prs.length > 0 && (
        <section className="card">
          <h3>🎯 Recordes pessoais (carga)</h3>
          <ul className="ex-list">
            {prs.map(([k, v]) => <li key={k}><span>{k}</span><b>{fmtNum(v)} kg</b></li>)}
          </ul>
        </section>
      )}

      <details className="card rules">
        <summary><h3>📖 Como funciona</h3></summary>
        <ul>
          <li><b>+{XP_RULES.base} XP</b> por treino, <b>+{XP_RULES.perMinute} XP</b> por minuto (até {LIMITS.durationXpCap} min)</li>
          <li><b>+1 XP</b> a cada {XP_RULES.perCalories} kcal, a cada {XP_RULES.perVolume} kg levantados (até {XP_RULES.volumeCap}) e a cada {XP_RULES.perReps} reps (até {XP_RULES.repsCap})</li>
          <li><b>Sequência:</b> dias seguidos treinando. Faltou, zera. Cada dia vale +{XP_RULES.streakBonusPerDay * 100}% de XP (até +{XP_RULES.streakBonusMax * XP_RULES.streakBonusPerDay * 100}%)</li>
          <li>A partir do 3º treino no mesmo dia, o XP vale {XP_RULES.extraWorkoutSameDay * 100}%</li>
          <li>Treinos podem ser registrados até {LIMITS.backfillDays} dias para trás</li>
          <li><b>Rei do exercício:</b> maior carga estimada para 1 repetição, entre quem tem {KING_RULES.minWorkouts}+ treinos com ele</li>
        </ul>
        <h4>Títulos</h4>
        <ul className="tiers">
          {TIERS.map((t) => (
            <li key={t.title} style={{ color: t.color }}>
              {t.icon} <b>{t.title}</b>: nível {t.min}+ <small className="muted">({fmtNum(xpForLevel(t.min))} XP)</small>
            </li>
          ))}
        </ul>
      </details>

      <button className="btn ghost block" onClick={onLogout}>Sair da conta</button>
    </div>
  )
}
