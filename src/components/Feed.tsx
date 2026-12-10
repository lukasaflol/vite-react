import { useState } from 'react'
import {
  fmtMinutes, fmtNum, fmtSets, fmtVolume, workoutType, workoutVolume, type ScoredActivity, type ScoredWorkout,
} from '../game'
import type { Reaction } from '../types'
import type { Player } from '../useGroup'
import { LevelBadge } from './Home'

const EMOJIS = ['🔥', '💪', '👏', '😱']

function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60) return 'agora'
  if (diff < 3600) return `${Math.floor(diff / 60)} min`
  if (diff < 86400) return `${Math.floor(diff / 3600)} h`
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)} d`
  return new Date(iso).toLocaleDateString('pt-BR')
}

type Item = { p: Player; at: string } & ({ kind: 'w'; w: ScoredWorkout } | { kind: 'a'; a: ScoredActivity })

export default function Feed({ me, players, reactions, onReact, onDelete, onDeleteActivity }: {
  me: Player
  players: Player[]
  reactions: Reaction[]
  onReact: (workoutId: string, emoji: string, on: boolean) => void
  onDelete: (id: string) => void
  onDeleteActivity: (id: string) => void
}) {
  const items: Item[] = players
    .flatMap((p) => [
      ...p.scored.map((w): Item => ({ p, at: w.performedAt, kind: 'w', w })),
      ...p.activities.map((a): Item => ({ p, at: a.performedAt, kind: 'a', a })),
    ])
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 150)

  if (!items.length) return <div className="empty">Nenhum treino ainda. Seja o primeiro! 🏁</div>

  return (
    <div className="stack">
      {items.map((it) =>
        it.kind === 'w' ? (
          <FeedItem
            key={it.w.id}
            p={it.p}
            w={it.w}
            mine={it.p.profile.id === me.profile.id}
            meId={me.profile.id}
            reactions={reactions.filter((r) => r.workoutId === it.w.id)}
            onReact={(e, on) => onReact(it.w.id, e, on)}
            onDelete={() => onDelete(it.w.id)}
          />
        ) : (
          <ActivityItem key={it.a.id} p={it.p} a={it.a} mine={it.p.profile.id === me.profile.id} onDelete={() => onDeleteActivity(it.a.id)} />
        ),
      )}
    </div>
  )
}

function DeleteButton({ onDelete, what }: { onDelete: () => void; what: string }) {
  const [confirming, setConfirming] = useState(false)
  if (!confirming) return <button className="react del" onClick={() => setConfirming(true)}>Apagar</button>
  return (
    <span className="confirm-del">
      <small>Apagar {what} e remover o XP?</small>
      <button className="react danger" onClick={onDelete}>Sim, apagar</button>
      <button className="react" onClick={() => setConfirming(false)}>Cancelar</button>
    </span>
  )
}

function FeedItem({ p, w, mine, meId, reactions, onReact, onDelete }: {
  p: Player; w: ScoredWorkout; mine: boolean; meId: string; reactions: Reaction[]
  onReact: (e: string, on: boolean) => void; onDelete: () => void
}) {
  const t = workoutType(w.type)
  const vol = workoutVolume(w)
  return (
    <article className="card feed-item">
      <div className="feed-head">
        <div className="avatar">{p.profile.avatar}</div>
        <div className="grow">
          <b>{p.profile.name}</b> <LevelBadge player={p} size="sm" />
          <div className="muted small">
            {t.icon} {t.label} · {timeAgo(w.performedAt)}
            {w.streakAt > 1 && <> · 🔥 {w.streakAt}</>}
            {w.origin === 'saude' && <> · via Saúde & Treino</>}
          </div>
        </div>
        <div className="xp-chip">+{fmtNum(w.xp.total)} XP</div>
      </div>

      <div className="feed-stats">
        <span>⏱️ {fmtMinutes(w.durationMin)}</span>
        {w.calories > 0 && <span>🔥 {fmtNum(w.calories)} kcal</span>}
        {vol > 0 && <span>⚖️ {fmtVolume(vol)}</span>}
      </div>

      {w.exercises.length > 0 && (
        <ul className="ex-list">
          {w.exercises.map((e, i) => (
            <li key={i}>
              <span>{e.name}</span>
              <span className="muted">{fmtSets(e.sets)}</span>
            </li>
          ))}
        </ul>
      )}
      {w.notes && <p className="notes">“{w.notes}”</p>}

      <div className="reactions">
        {EMOJIS.map((e) => {
          const list = reactions.filter((r) => r.emoji === e)
          const pressed = list.some((r) => r.userId === meId)
          return (
            <button key={e} className={`react ${pressed ? 'on' : ''}`} onClick={() => onReact(e, !pressed)}>
              {e} {list.length > 0 && <small>{list.length}</small>}
            </button>
          )
        })}
        {mine && <DeleteButton onDelete={onDelete} what="o treino" />}
      </div>
    </article>
  )
}

function ActivityItem({ p, a, mine, onDelete }: { p: Player; a: ScoredActivity; mine: boolean; onDelete: () => void }) {
  return (
    <article className="card feed-item compact">
      <div className="feed-head">
        <div className="avatar sm">{p.profile.avatar}</div>
        <div className="grow">
          <b>{p.profile.name}</b>{' '}
          <span className="muted">{a.rule?.icon} {a.rule?.name ?? 'Atividade'}: {fmtNum(a.amount)} {a.rule?.unit}</span>
          <div className="muted small">{timeAgo(a.performedAt)}</div>
        </div>
        <div className="xp-chip">+{a.xp} XP</div>
      </div>
      {mine && <div className="reactions"><DeleteButton onDelete={onDelete} what="a atividade" /></div>}
    </article>
  )
}
