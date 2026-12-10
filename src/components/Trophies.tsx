import { useMemo, useState } from 'react'
import { CATALOG_NAMES, canonicalExercise } from '../exercises'
import { ruleState } from '../game'
import { uid } from '../storage'
import {
  describeTrophy, metricById, TROPHY_ICONS, TROPHY_METRICS, trophyStandings, ZOEIRA_MIN_DAYS,
} from '../trophies'
import type { Member, RuleProposal, Trophy, TrophyPeriod } from '../types'
import type { Player } from '../useGroup'

const GROUPS = [
  { id: 'exercicio', label: 'Por exercício' },
  { id: 'geral', label: 'Geral' },
  { id: 'zoeira', label: 'Zoeira' },
] as const

export default function Trophies({ me, players, trophies, members, rules, customExercises, onCreate, onDelete, onProposeRemoval }: {
  me: Player
  players: Player[]
  trophies: Trophy[]
  members: Member[]
  rules: RuleProposal[]
  customExercises: string[]
  onCreate: (t: Trophy) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onProposeRemoval: (t: Trophy) => Promise<void>
}) {
  const [creating, setCreating] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const [confirmDel, setConfirmDel] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const byId = new Map(members.map((m) => [m.id, m]))

  const pendingRemoval = (t: Trophy) =>
    rules.some((r) => r.kind === 'remove-trophy' && r.targetId === t.id && ruleState(r, members).status === 'pending')

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    try { await fn() } finally { setBusy(false) }
  }

  return (
    <section className="card">
      <div className="row-between">
        <h3>🏆 Troféus do grupo</h3>
        {!creating && <button className="btn small" onClick={() => setCreating(true)}>+ Criar</button>}
      </div>
      <small className="muted">Criados pela galera. Ficam com quem lidera e trocam de dono quando alguém supera. Não dão XP.</small>

      {creating && (
        <TrophyForm
          me={me}
          players={players}
          customExercises={customExercises}
          onCancel={() => setCreating(false)}
          onSave={async (t) => {
            await onCreate(t)
            setCreating(false)
          }}
        />
      )}

      {!trophies.length && !creating && <p className="muted">Nenhum troféu ainda. Crie o primeiro, tipo "Aguenta Mais na Rosca".</p>}

      <ul className="trophy-list">
        {trophies.map((t) => {
          const m = metricById(t.metric)
          const { ranking, holders } = trophyStandings(t, players)
          const mine = holders.some((h) => h.profile.id === me.profile.id)
          const expanded = open === t.id
          return (
            <li key={t.id} className={`trophy ${t.zoeira ? 'zoeira' : ''} ${mine ? 'me' : ''}`}>
              <button className="trophy-main" onClick={() => setOpen(expanded ? null : t.id)} aria-expanded={expanded}>
                <span className="trophy-icon">{t.icon}</span>
                <div className="grow">
                  <b>{t.name}</b>
                  <small className="muted">{describeTrophy(t)}</small>
                </div>
                <div className="trophy-holder">
                  {holders.length ? (
                    <>
                      <span>{holders.map((h) => h.profile.avatar).join(' ')}</span>
                      <small>{holders.length > 1 ? 'empate' : holders[0].profile.name}</small>
                      <small className="muted">{m?.fmt(ranking[0].value)}</small>
                    </>
                  ) : (
                    <small className="muted">sem dono</small>
                  )}
                </div>
              </button>
              {expanded && (
                <div className="trophy-detail">
                  {ranking.length ? (
                    <ol>
                      {ranking.slice(0, 5).map((r) => (
                        <li key={r.player.profile.id} className={r.player.profile.id === me.profile.id ? 'me' : ''}>
                          <span>{r.player.profile.avatar} {r.player.profile.name}</span>
                          <b>{m?.fmt(r.value)}</b>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="muted small">Ninguém cumpre a condição ainda.</p>
                  )}
                  <div className="row-between">
                    <small className="muted">Criado por {byId.get(t.createdBy)?.name ?? '—'}</small>
                    {t.createdBy === me.profile.id ? (
                      confirmDel === t.id ? (
                        <span className="confirm-del">
                          <button className="react danger" disabled={busy} onClick={() => run(() => onDelete(t.id))}>Sim, apagar</button>
                          <button className="react" onClick={() => setConfirmDel(null)}>Cancelar</button>
                        </span>
                      ) : (
                        <button className="react del" onClick={() => setConfirmDel(t.id)}>Apagar</button>
                      )
                    ) : pendingRemoval(t) ? (
                      <small className="muted">Remoção em votação</small>
                    ) : (
                      <button className="react del" disabled={busy} onClick={() => run(() => onProposeRemoval(t))}>Propor remoção</button>
                    )}
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function TrophyForm({ me, players, customExercises, onSave, onCancel }: {
  me: Player; players: Player[]; customExercises: string[]
  onSave: (t: Trophy) => Promise<void>; onCancel: () => void
}) {
  const [name, setName] = useState('')
  const [icon, setIcon] = useState(TROPHY_ICONS[0])
  const [metric, setMetric] = useState('ex_max_weight')
  const [exercise, setExercise] = useState('')
  const [period, setPeriod] = useState<TrophyPeriod>('all')
  const [minWorkouts, setMin] = useState(1)
  const [zoeira, setZoeira] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const m = metricById(metric)!
  const isZoeira = zoeira || m.group === 'zoeira'

  const used = useMemo(() => {
    const s = new Set<string>()
    for (const p of players) for (const w of p.scored) for (const e of w.exercises) s.add(e.name)
    return [...s]
  }, [players])
  const suggestions = [...new Set([...used, ...customExercises, ...CATALOG_NAMES])]
  const exName = exercise.trim() ? canonicalExercise(exercise, customExercises) : ''

  const draft = { metric, exercise: m.group === 'exercicio' ? exName : undefined, period, minWorkouts }
  const preview = trophyStandings(draft, players)

  async function submit() {
    setError('')
    if (!name.trim()) return setError('Dê um nome ao troféu.')
    if (m.group === 'exercicio' && !exName) return setError('Escolha o exercício.')
    setBusy(true)
    try {
      await onSave({
        id: uid(), name: name.trim(), icon, metric, exercise: draft.exercise, period,
        minWorkouts, zoeira: isZoeira, createdBy: me.profile.id, createdAt: new Date().toISOString(),
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao criar.')
      setBusy(false)
    }
  }

  return (
    <div className="rule-block card-inner">
      <label htmlFor="tname">Nome do troféu</label>
      <input id="tname" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Aguenta Mais na Rosca" />

      <label>Ícone</label>
      <div className="icon-row">
        {TROPHY_ICONS.map((i) => <button key={i} className={`avatar-opt ${i === icon ? 'sel' : ''}`} onClick={() => setIcon(i)}>{i}</button>)}
      </div>

      <label htmlFor="tmetric">Quem ganha</label>
      <select id="tmetric" value={metric} onChange={(e) => setMetric(e.target.value)}>
        {GROUPS.map((g) => (
          <optgroup key={g.id} label={g.label}>
            {TROPHY_METRICS.filter((x) => x.group === g.id).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </optgroup>
        ))}
      </select>

      {m.group === 'exercicio' && (
        <>
          <label htmlFor="tex">Exercício</label>
          <datalist id="trophy-ex">{suggestions.map((e) => <option key={e} value={e} />)}</datalist>
          <input id="tex" list="trophy-ex" value={exercise} onChange={(e) => setExercise(e.target.value)} placeholder="Ex.: Rosca direta" />
          {exName && exName !== exercise.trim() && <small className="muted">Vai usar <b>{exName}</b></small>}
        </>
      )}

      <div className="row2">
        <div>
          <label htmlFor="tperiod">Período</label>
          <select id="tperiod" value={period} onChange={(e) => setPeriod(e.target.value as TrophyPeriod)}>
            <option value="all">Desde sempre</option>
            <option value="month">Este mês</option>
            <option value="week">Esta semana</option>
          </select>
        </div>
        <div>
          <label htmlFor="tmin">Mínimo de treinos</label>
          <input id="tmin" type="number" min={0} max={10} value={minWorkouts} onChange={(e) => setMin(Math.max(0, Math.min(10, Math.round(+e.target.value || 0))))} />
        </div>
      </div>
      <small className="muted">
        {m.group === 'exercicio' ? 'Treinos com esse exercício, no período, para poder disputar.' : 'Treinos no período para poder disputar.'}
      </small>

      {m.group === 'zoeira' ? (
        <small className="muted">Troféu de zoeira: só vale para quem está no grupo há pelo menos {ZOEIRA_MIN_DAYS} dias.</small>
      ) : (
        <label className="check">
          <input type="checkbox" checked={zoeira} onChange={(e) => setZoeira(e.target.checked)} />
          Visual de zoeira 🤡
        </label>
      )}

      <div className="xp-preview">
        <b>Hoje ficaria com:</b>{' '}
        {preview.holders.length
          ? `${preview.holders.map((h) => `${h.profile.avatar} ${h.profile.name}`).join(', ')} (${m.fmt(preview.ranking[0].value)})`
          : 'ninguém ainda'}
      </div>

      {error && <p className="error-text">{error}</p>}
      <button className="btn primary block" disabled={busy} onClick={submit}>{busy ? 'Criando…' : 'Criar troféu'}</button>
      <button className="btn ghost block" onClick={onCancel}>Cancelar</button>
    </div>
  )
}
