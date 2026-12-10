import {
  addDays, dayKey, fmtMinutes, fmtNum, fmtVolume, oneRepMax, startOfMonth, startOfWeek, streaks,
  workoutReps, workoutVolume, type ScoredWorkout,
} from './game'
import type { Trophy, TrophyPeriod } from './types'

/* ============================================================
 * TROFÉUS DO GRUPO
 * Cada troféu tem uma condição calculada a partir dos treinos.
 * Fica com quem lidera; troca de dono quando alguém supera.
 * ============================================================ */

export const ZOEIRA_MIN_DAYS = 7 // troféus de zoeira só para quem está há 7+ dias no grupo
export const TROPHY_ICONS = ['🏆', '💪', '🦾', '🔥', '⚡', '🐂', '🦍', '🐢', '🛋️', '🍕', '🥱', '🤡', '🌅', '🦉', '🏃', '🎯']

interface Ctx {
  from: Date
  today: Date
  joinedAt: string
}
interface Result {
  value: number
  count: number // treinos que contam para o mínimo
}
export interface TrophyMetric {
  id: string
  label: string
  group: 'exercicio' | 'geral' | 'zoeira'
  lower?: boolean // menor vence
  fmt: (n: number) => string
  compute: (ws: ScoredWorkout[], ex: string | undefined, ctx: Ctx) => Result
}

const kg = (n: number) => `${fmtNum(Math.round(n * 10) / 10)} kg`
const times = (n: number) => `${fmtNum(n)}×`
const daysTxt = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`
const withEx = (ws: ScoredWorkout[], ex?: string) => ws.filter((w) => w.exercises.some((e) => e.name === ex))
const setsOf = (ws: ScoredWorkout[], ex?: string) => ws.flatMap((w) => w.exercises.filter((e) => e.name === ex).flatMap((e) => e.sets))
const max = (xs: number[]) => Math.max(0, ...xs)

/** Dias sem treino entre max(início do período, entrada) e ontem */
function restRange(ws: ScoredWorkout[], ctx: Ctx) {
  const days = new Set(ws.map((w) => dayKey(w.performedAt)))
  const start = [dayKey(ctx.from), dayKey(ctx.joinedAt)].sort().at(-1)!
  const end = addDays(dayKey(ctx.today), -1)
  let rest = 0
  let gap = 0
  let longest = 0
  for (let d = start; d <= end; d = addDays(d, 1)) {
    if (days.has(d)) gap = 0
    else {
      rest++
      gap++
      longest = Math.max(longest, gap)
    }
  }
  return { rest, longest }
}

export const TROPHY_METRICS: TrophyMetric[] = [
  // Por exercício
  { id: 'ex_max_weight', label: 'Maior carga no exercício', group: 'exercicio', fmt: kg,
    compute: (ws, ex) => ({ value: max(setsOf(ws, ex).map((s) => s.weight)), count: withEx(ws, ex).length }) },
  { id: 'ex_1rm', label: 'Maior carga estimada para 1 rep', group: 'exercicio', fmt: kg,
    compute: (ws, ex) => ({ value: max(setsOf(ws, ex).map((s) => oneRepMax(s.weight, s.reps))), count: withEx(ws, ex).length }) },
  { id: 'ex_max_reps', label: 'Mais repetições numa série', group: 'exercicio', fmt: (n) => `${n} reps`,
    compute: (ws, ex) => ({ value: max(setsOf(ws, ex).map((s) => s.reps)), count: withEx(ws, ex).length }) },
  { id: 'ex_volume', label: 'Mais kg levantados no exercício', group: 'exercicio', fmt: fmtVolume,
    compute: (ws, ex) => ({ value: setsOf(ws, ex).reduce((a, s) => a + s.reps * s.weight, 0), count: withEx(ws, ex).length }) },
  { id: 'ex_count', label: 'Mais vezes fez o exercício', group: 'exercicio', fmt: times,
    compute: (ws, ex) => { const n = withEx(ws, ex).length; return { value: n, count: n } } },
  // Geral
  { id: 'workouts', label: 'Mais treinos', group: 'geral', fmt: (n) => `${n} treinos`,
    compute: (ws) => ({ value: ws.length, count: ws.length }) },
  { id: 'xp', label: 'Mais XP de treino', group: 'geral', fmt: (n) => `${fmtNum(n)} XP`,
    compute: (ws) => ({ value: ws.reduce((a, w) => a + w.xp.total, 0), count: ws.length }) },
  { id: 'calories', label: 'Mais calorias queimadas', group: 'geral', fmt: (n) => `${fmtNum(n)} kcal`,
    compute: (ws) => ({ value: ws.reduce((a, w) => a + w.calories, 0), count: ws.length }) },
  { id: 'minutes', label: 'Mais tempo de treino', group: 'geral', fmt: fmtMinutes,
    compute: (ws) => ({ value: ws.reduce((a, w) => a + w.durationMin, 0), count: ws.length }) },
  { id: 'volume', label: 'Mais kg levantados (total)', group: 'geral', fmt: fmtVolume,
    compute: (ws) => ({ value: ws.reduce((a, w) => a + workoutVolume(w), 0), count: ws.length }) },
  { id: 'reps', label: 'Mais repetições (total)', group: 'geral', fmt: (n) => `${fmtNum(n)} reps`,
    compute: (ws) => ({ value: ws.reduce((a, w) => a + workoutReps(w), 0), count: ws.length }) },
  { id: 'longest', label: 'Treino mais longo', group: 'geral', fmt: fmtMinutes,
    compute: (ws) => ({ value: max(ws.map((w) => w.durationMin)), count: ws.length }) },
  { id: 'streak', label: 'Maior sequência de dias', group: 'geral', fmt: daysTxt,
    compute: (ws) => ({ value: streaks(ws).best, count: ws.length }) },
  { id: 'early', label: 'Mais treinos antes das 7h', group: 'geral', fmt: (n) => `${n} treinos`,
    compute: (ws) => ({ value: ws.filter((w) => new Date(w.performedAt).getHours() < 7).length, count: ws.length }) },
  { id: 'night', label: 'Mais treinos depois das 21h', group: 'geral', fmt: (n) => `${n} treinos`,
    compute: (ws) => ({ value: ws.filter((w) => new Date(w.performedAt).getHours() >= 21).length, count: ws.length }) },
  // Zoeira
  { id: 'rest_days', label: 'Mais dias sem treinar', group: 'zoeira', fmt: daysTxt,
    compute: (ws, _ex, ctx) => ({ value: restRange(ws, ctx).rest, count: ws.length }) },
  { id: 'longest_gap', label: 'Maior tempo parado', group: 'zoeira', fmt: daysTxt,
    compute: (ws, _ex, ctx) => ({ value: restRange(ws, ctx).longest, count: ws.length }) },
  { id: 'fewest', label: 'Menos treinos', group: 'zoeira', lower: true, fmt: (n) => `${n} treinos`,
    compute: (ws) => ({ value: ws.length, count: ws.length }) },
  { id: 'shortest', label: 'Treino mais curto', group: 'zoeira', lower: true, fmt: fmtMinutes,
    compute: (ws) => ({ value: ws.length ? Math.min(...ws.map((w) => w.durationMin)) : 0, count: ws.length }) },
]

export const metricById = (id: string) => TROPHY_METRICS.find((m) => m.id === id)

export const PERIOD_LABEL: Record<TrophyPeriod, string> = { all: 'desde sempre', month: 'este mês', week: 'esta semana' }

export function periodStart(p: TrophyPeriod, today = new Date()) {
  return p === 'week' ? startOfWeek(today) : p === 'month' ? startOfMonth(today) : new Date(0)
}

export function describeTrophy(t: Pick<Trophy, 'metric' | 'exercise' | 'period' | 'minWorkouts'>) {
  const m = metricById(t.metric)
  if (!m) return 'Condição desconhecida'
  const base = m.group === 'exercicio' ? `${m.label}: ${t.exercise}` : m.label
  const min = t.minWorkouts
    ? ` · mínimo de ${t.minWorkouts} ${t.minWorkouts === 1 ? 'treino' : 'treinos'}${m.group === 'exercicio' ? ' com ele' : ''}`
    : ''
  return `${base} · ${PERIOD_LABEL[t.period]}${min}`
}

export interface Standing<P> {
  player: P
  value: number
}

/** Classificação de um troféu. holders = todos empatados no topo. */
export function trophyStandings<P extends { profile: { id: string; joinedAt: string }; scored: ScoredWorkout[] }>(
  t: Pick<Trophy, 'metric' | 'exercise' | 'period' | 'minWorkouts'>,
  players: P[],
  today = new Date(),
): { ranking: Standing<P>[]; holders: P[] } {
  const m = metricById(t.metric)
  if (!m) return { ranking: [], holders: [] }
  const from = periodStart(t.period, today)
  const zoeiraCutoff = new Date(today.getTime() - ZOEIRA_MIN_DAYS * 86400000).toISOString()
  const ranking: Standing<P>[] = []
  for (const p of players) {
    if (m.group === 'zoeira' && p.profile.joinedAt > zoeiraCutoff) continue
    const ws = p.scored.filter((w) => new Date(w.performedAt) >= from)
    const r = m.compute(ws, t.exercise, { from, today, joinedAt: p.profile.joinedAt })
    const needed = Math.max(t.minWorkouts, m.group === 'exercicio' || m.id === 'shortest' ? 1 : 0)
    if (r.count < needed) continue
    if (!m.lower && r.value <= 0) continue
    ranking.push({ player: p, value: r.value })
  }
  ranking.sort((a, b) => (m.lower ? a.value - b.value : b.value - a.value))
  const top = ranking[0]?.value
  const holders = ranking.filter((r) => r.value === top).map((r) => r.player)
  return { ranking, holders }
}
