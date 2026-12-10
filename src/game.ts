import type { Activity, Member, RuleProposal, Workout } from './types'

/* ============================================================
 * REGRAS DO JOGO
 * Tudo que dá XP, níveis, sequência, medalhas, reis e regras extras está aqui.
 * ============================================================ */

export const WORKOUT_TYPES = [
  { id: 'musculacao', label: 'Musculação', icon: '🏋️', met: 5 },
  { id: 'corrida', label: 'Corrida', icon: '🏃', met: 9.8 },
  { id: 'bike', label: 'Bike', icon: '🚴', met: 7.5 },
  { id: 'natacao', label: 'Natação', icon: '🏊', met: 8 },
  { id: 'cross', label: 'Funcional / Cross', icon: '🔥', met: 8 },
  { id: 'luta', label: 'Luta', icon: '🥊', met: 9 },
  { id: 'esporte', label: 'Esporte coletivo', icon: '⚽', met: 7 },
  { id: 'caminhada', label: 'Caminhada', icon: '🚶', met: 3.8 },
  { id: 'yoga', label: 'Yoga / Alongamento', icon: '🧘', met: 3 },
  { id: 'outro', label: 'Outro', icon: '⭐', met: 5 },
] as const

export function workoutType(id: string) {
  return WORKOUT_TYPES.find((t) => t.id === id) ?? WORKOUT_TYPES[WORKOUT_TYPES.length - 1]
}

/** Limites anti-trapaça por treino */
export const LIMITS = { duration: 240, calories: 2000, durationXpCap: 180, backfillDays: 7 }

export const XP_RULES = {
  base: 30, // por treino registrado
  perMinute: 1, // por minuto (até 180 min)
  perCalories: 10, // 1 XP a cada 10 kcal
  perVolume: 250, // 1 XP a cada 250 kg levantados (soma de reps × carga)
  volumeCap: 150,
  perReps: 10, // 1 XP a cada 10 repetições
  repsCap: 100,
  streakBonusPerDay: 0.02, // +2% por dia de sequência
  streakBonusMax: 30, // até +60%
  extraWorkoutSameDay: 0.5, // a partir do 3º treino no mesmo dia vale 50%
}

export const KING_RULES = { minWorkouts: 5, maxRepsForEstimate: 12 }
export const VOTE_DAYS = 3

/* ---------------- Séries ---------------- */

export function workoutVolume(w: Pick<Workout, 'exercises'>) {
  return w.exercises.reduce((s, e) => s + e.sets.reduce((a, x) => a + (x.reps || 0) * (x.weight || 0), 0), 0)
}
export function workoutReps(w: Pick<Workout, 'exercises'>) {
  return w.exercises.reduce((s, e) => s + e.sets.reduce((a, x) => a + (x.reps || 0), 0), 0)
}
/** Carga estimada para 1 repetição (Epley). Reps acima de 12 são tratadas como 12. */
export function oneRepMax(weight: number, reps: number) {
  if (!weight || !reps) return 0
  if (reps === 1) return weight
  return weight * (1 + Math.min(reps, KING_RULES.maxRepsForEstimate) / 30)
}

export interface XPBreakdown {
  base: number
  duration: number
  calories: number
  volume: number
  reps: number
  subtotal: number
  multiplier: number
  total: number
}

export function computeXP(
  w: Pick<Workout, 'durationMin' | 'calories' | 'exercises'>,
  streakDays: number,
  nthOfDay = 1,
): XPBreakdown {
  const base = XP_RULES.base
  const duration = Math.round(Math.min(w.durationMin || 0, LIMITS.durationXpCap) * XP_RULES.perMinute)
  const calories = Math.floor(Math.min(w.calories || 0, LIMITS.calories) / XP_RULES.perCalories)
  const volume = Math.min(Math.floor(workoutVolume(w) / XP_RULES.perVolume), XP_RULES.volumeCap)
  const reps = Math.min(Math.floor(workoutReps(w) / XP_RULES.perReps), XP_RULES.repsCap)
  const subtotal = base + duration + calories + volume + reps
  let multiplier = 1 + Math.min(Math.max(streakDays, 0), XP_RULES.streakBonusMax) * XP_RULES.streakBonusPerDay
  if (nthOfDay > 2) multiplier *= XP_RULES.extraWorkoutSameDay
  return { base, duration, calories, volume, reps, subtotal, multiplier, total: Math.round(subtotal * multiplier) }
}

/* ---------------- Datas ---------------- */

export function dayKey(d: Date | string) {
  const x = typeof d === 'string' ? new Date(d) : d
  const y = x.getFullYear()
  const m = String(x.getMonth() + 1).padStart(2, '0')
  const day = String(x.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
export function keyToDate(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export function addDays(key: string, n: number) {
  const d = keyToDate(key)
  return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))
}
export function startOfWeek(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const dow = (x.getDay() + 6) % 7 // segunda = 0
  x.setDate(x.getDate() - dow)
  return x
}
export function startOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

/* ---------------- Níveis ---------------- */

/** XP total necessário para alcançar o nível L */
export function xpForLevel(level: number) {
  return Math.round(100 * Math.pow(Math.max(level - 1, 0), 1.6))
}
export function levelFromXP(xp: number) {
  let l = 1
  while (xpForLevel(l + 1) <= xp) l++
  const cur = xpForLevel(l)
  const next = xpForLevel(l + 1)
  return { level: l, current: xp - cur, needed: next - cur, progress: (xp - cur) / (next - cur) }
}

export const TIERS = [
  { min: 1, title: 'Sedentário', icon: '🛋️', color: '#8b8b9e' },
  { min: 5, title: 'Iniciante', icon: '🐣', color: '#7dd3fc' },
  { min: 10, title: 'Frango', icon: '🐔', color: '#fde047' },
  { min: 15, title: 'Marombeiro', icon: '💪', color: '#fb923c' },
  { min: 20, title: 'Monstro', icon: '🦍', color: '#f87171' },
  { min: 30, title: 'Titã', icon: '🗿', color: '#c084fc' },
  { min: 40, title: 'Olimpiano', icon: '⚡', color: '#60a5fa' },
  { min: 50, title: 'Lenda', icon: '👑', color: '#facc15' },
]
export function tierFor(level: number) {
  return [...TIERS].reverse().find((t) => level >= t.min) ?? TIERS[0]
}

/* ---------------- Treinos pontuados ---------------- */

export interface ScoredWorkout extends Workout {
  xp: XPBreakdown
  streakAt: number
}

/** Ordena cronologicamente e calcula o XP de cada treino com a sequência daquele dia. */
export function scoreWorkouts(workouts: Workout[]): ScoredWorkout[] {
  const sorted = [...workouts].sort((a, b) => a.performedAt.localeCompare(b.performedAt))
  const perDay = new Map<string, number>()
  let lastDay: string | null = null
  let streak = 0
  return sorted.map((w) => {
    const k = dayKey(w.performedAt)
    if (k !== lastDay) {
      streak = lastDay && addDays(lastDay, 1) === k ? streak + 1 : 1
      lastDay = k
    }
    const nth = (perDay.get(k) ?? 0) + 1
    perDay.set(k, nth)
    return { ...w, streakAt: streak, xp: computeXP(w, streak - 1, nth) }
  })
}

/** Sequência = dias seguidos com treino. Faltou um dia, zera. */
export function streaks(workouts: Pick<Workout, 'performedAt'>[], today = new Date()) {
  const days = [...new Set(workouts.map((w) => dayKey(w.performedAt)))].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  const set = new Set(days)
  const t = dayKey(today)
  let cursor = set.has(t) ? t : addDays(t, -1)
  let current = 0
  while (set.has(cursor)) {
    current++
    cursor = addDays(cursor, -1)
  }
  return { current, best, trainedToday: set.has(t), atRisk: !set.has(t) && current > 0 }
}

/* ---------------- Regras extras (votadas) ---------------- */

export interface RuleState {
  status: 'pending' | 'approved' | 'rejected'
  decidedAt?: string
  deadline: string
  voters: string[] // quem tem direito a voto
  missing: string[] // quem ainda não votou
}

/** Unanimidade entre quem já era membro quando a proposta foi feita.
 *  Um "não" barra. Quem não votar em 3 dias conta como "sim". */
export function ruleState(r: RuleProposal, members: Member[], now = new Date()): RuleState {
  const deadline = new Date(new Date(r.createdAt).getTime() + VOTE_DAYS * 86400000).toISOString()
  const voters = members.filter((m) => m.joinedAt <= r.createdAt || m.id === r.proposedBy).map((m) => m.id)
  const votes = Object.entries(r.votes ?? {}).filter(([uid]) => voters.includes(uid))
  const no = votes.filter(([, v]) => !v.yes)
  if (no.length) {
    return { status: 'rejected', decidedAt: no.map(([, v]) => v.at).sort()[0], deadline, voters, missing: [] }
  }
  const missing = voters.filter((uid) => !r.votes?.[uid])
  if (!missing.length) {
    const last = votes.map(([, v]) => v.at).sort().at(-1) ?? r.createdAt
    return { status: 'approved', decidedAt: last, deadline, voters, missing }
  }
  if (now.toISOString() >= deadline) return { status: 'approved', decidedAt: deadline, deadline, voters, missing }
  return { status: 'pending', deadline, voters, missing }
}

export interface ActiveRule {
  rule: RuleProposal
  from: string
  until?: string
}

/** Regras "add" aprovadas, com o período em que valem (até uma remoção aprovada). */
export function activeRules(rules: RuleProposal[], members: Member[], now = new Date()): ActiveRule[] {
  const states = new Map(rules.map((r) => [r.id, ruleState(r, members, now)]))
  return rules
    .filter((r) => r.kind === 'add' && states.get(r.id)!.status === 'approved')
    .map((r) => {
      const removal = rules
        .filter((x) => x.kind === 'remove' && x.targetId === r.id && states.get(x.id)!.status === 'approved')
        .map((x) => states.get(x.id)!.decidedAt!)
        .sort()[0]
      return { rule: r, from: states.get(r.id)!.decidedAt!, until: removal }
    })
}

export interface ScoredActivity extends Activity {
  xp: number
  rule?: RuleProposal
}

/** XP das atividades extras: 1 XP a cada N unidades, com teto diário por regra. Só vale no período ativo. */
export function scoreActivities(acts: Activity[], rules: ActiveRule[]): ScoredActivity[] {
  const byRule = new Map(rules.map((r) => [r.rule.id, r]))
  const usedPerDay = new Map<string, number>()
  return [...acts]
    .sort((a, b) => a.performedAt.localeCompare(b.performedAt))
    .map((a) => {
      const ar = byRule.get(a.ruleId)
      // Vale a partir do dia da aprovação até o dia anterior à remoção
      const d = dayKey(a.performedAt)
      if (!ar || d < dayKey(ar.from) || (ar.until && d >= dayKey(ar.until))) return { ...a, xp: 0, rule: ar?.rule }
      const key = `${a.ruleId}|${dayKey(a.performedAt)}`
      const used = usedPerDay.get(key) ?? 0
      const raw = Math.floor(a.amount / Math.max(ar.rule.unitsPerXp, 0.0001))
      const xp = Math.max(0, Math.min(raw, ar.rule.dailyCap - used))
      usedPerDay.set(key, used + xp)
      return { ...a, xp, rule: ar.rule }
    })
}

/* ---------------- Estatísticas ---------------- */

export interface UserStats {
  xp: number
  workoutXp: number
  extraXp: number
  workouts: number
  minutes: number
  calories: number
  volume: number
  reps: number
  currentStreak: number
  bestStreak: number
  trainedToday: boolean
  streakAtRisk: boolean
  maxCalories: number
  maxDuration: number
  maxVolume: number
  maxRepsSession: number
  heaviest: number
  earlyBird: number
  nightOwl: number
  weekend: number
  types: number
  weeklyWins: number
  kingdoms: number
  perfectWeeks: number
  extraDays: number
  emptyWeeks: number
  longestGap: number
  lazyMonths: number
  prs: Record<string, number>
}

interface StatsCtx {
  member: Member
  activities: ScoredActivity[]
  weeklyWins: number
  kingdoms: number
  today?: Date
}

export function computeStats(scored: ScoredWorkout[], ctx: StatsCtx): UserStats {
  const today = ctx.today ?? new Date()
  const s = streaks(scored, today)
  const prs: Record<string, number> = {}
  let heaviest = 0
  for (const w of scored) {
    for (const e of w.exercises) {
      for (const st of e.sets) {
        if (!st.weight) continue
        prs[e.name] = Math.max(prs[e.name] ?? 0, st.weight)
        heaviest = Math.max(heaviest, st.weight)
      }
    }
  }
  const hour = (w: Workout) => new Date(w.performedAt).getHours()
  const dow = (w: Workout) => new Date(w.performedAt).getDay()
  const workoutXp = scored.reduce((a, w) => a + w.xp.total, 0)
  const extraXp = ctx.activities.reduce((a, x) => a + x.xp, 0)
  const days = new Set(scored.map((w) => dayKey(w.performedAt)))
  const plan = new Set(ctx.member.trainingDays ?? [])
  const todayKey = dayKey(today)
  const joinKey = dayKey(ctx.member.joinedAt)

  // Semanas completas (seg–dom) que começaram depois da entrada no grupo e já terminaram
  let perfectWeeks = 0
  let emptyWeeks = 0
  const firstMonday = dayKey(startOfWeek(keyToDate(addDays(joinKey, 6))))
  for (let wk = firstMonday; addDays(wk, 6) < todayKey; wk = addDays(wk, 7)) {
    const week = Array.from({ length: 7 }, (_, i) => addDays(wk, i))
    const trained = week.filter((d) => days.has(d))
    if (!trained.length) emptyWeeks++
    if (plan.size && week.every((d) => !plan.has(keyToDate(d).getDay()) || days.has(d))) perfectWeeks++
  }

  // Maior intervalo sem treinar (de quando entrou até ontem)
  let longestGap = 0
  let gap = 0
  for (let d = joinKey; d < todayKey; d = addDays(d, 1)) {
    gap = days.has(d) ? 0 : gap + 1
    longestGap = Math.max(longestGap, gap)
  }

  // Meses completos com mais dias de descanso que de treino
  let lazyMonths = 0
  const join = keyToDate(joinKey)
  let m = new Date(join.getFullYear(), join.getMonth() + (join.getDate() > 1 ? 1 : 0), 1)
  while (new Date(m.getFullYear(), m.getMonth() + 1, 1) <= keyToDate(todayKey)) {
    const len = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()
    let t = 0
    for (let i = 1; i <= len; i++) if (days.has(dayKey(new Date(m.getFullYear(), m.getMonth(), i)))) t++
    if (t < len - t) lazyMonths++
    m = new Date(m.getFullYear(), m.getMonth() + 1, 1)
  }

  return {
    xp: workoutXp + extraXp,
    workoutXp,
    extraXp,
    workouts: scored.length,
    minutes: scored.reduce((a, w) => a + w.durationMin, 0),
    calories: scored.reduce((a, w) => a + w.calories, 0),
    volume: scored.reduce((a, w) => a + workoutVolume(w), 0),
    reps: scored.reduce((a, w) => a + workoutReps(w), 0),
    currentStreak: s.current,
    bestStreak: s.best,
    trainedToday: s.trainedToday,
    streakAtRisk: s.atRisk,
    maxCalories: Math.max(0, ...scored.map((w) => w.calories)),
    maxDuration: Math.max(0, ...scored.map((w) => w.durationMin)),
    maxVolume: Math.max(0, ...scored.map(workoutVolume)),
    maxRepsSession: Math.max(0, ...scored.map(workoutReps)),
    heaviest,
    earlyBird: scored.filter((w) => hour(w) < 7).length,
    nightOwl: scored.filter((w) => hour(w) >= 21).length,
    weekend: scored.filter((w) => dow(w) === 0 || dow(w) === 6).length,
    types: new Set(scored.map((w) => w.type)).size,
    weeklyWins: ctx.weeklyWins,
    kingdoms: ctx.kingdoms,
    perfectWeeks,
    extraDays: plan.size ? [...days].filter((d) => !plan.has(keyToDate(d).getDay())).length : 0,
    emptyWeeks,
    longestGap,
    lazyMonths,
    prs,
  }
}

/** Quantas semanas completas cada usuário terminou em 1º no XP do grupo. */
export function weeklyChampions(events: { userId: string; at: string; xp: number }[]) {
  const weekXP = new Map<string, Map<string, number>>()
  const thisWeek = dayKey(startOfWeek())
  for (const e of events) {
    const wk = dayKey(startOfWeek(new Date(e.at)))
    if (wk >= thisWeek) continue
    const m = weekXP.get(wk) ?? new Map<string, number>()
    m.set(e.userId, (m.get(e.userId) ?? 0) + e.xp)
    weekXP.set(wk, m)
  }
  const wins = new Map<string, number>()
  for (const m of weekXP.values()) {
    let best: string | null = null
    let bestXp = 0
    for (const [uid, xp] of m) if (xp > bestXp) { best = uid; bestXp = xp }
    if (best) wins.set(best, (wins.get(best) ?? 0) + 1)
  }
  return wins
}

/* ---------------- Reis dos exercícios ---------------- */

export interface Kingdom {
  exercise: string
  userId: string
  best: number // 1RM estimado
  weight: number
  reps: number
  at: string
  contenders: number
}

/** Rei = maior 1RM estimado entre quem tem pelo menos 5 treinos com o exercício. */
export function computeKingdoms(byUser: Map<string, ScoredWorkout[]>): Kingdom[] {
  type Entry = { ids: Set<string>; best: number; weight: number; reps: number; at: string }
  const table = new Map<string, Map<string, Entry>>()
  for (const [uid, list] of byUser) {
    for (const w of list) {
      for (const e of w.exercises) {
        const ex = table.get(e.name) ?? new Map<string, Entry>()
        const cur = ex.get(uid) ?? { ids: new Set<string>(), best: 0, weight: 0, reps: 0, at: '' }
        cur.ids.add(w.id)
        for (const st of e.sets) {
          const v = oneRepMax(st.weight, st.reps)
          if (v > cur.best) Object.assign(cur, { best: v, weight: st.weight, reps: st.reps, at: w.performedAt })
        }
        ex.set(uid, cur)
        table.set(e.name, ex)
      }
    }
  }
  const out: Kingdom[] = []
  for (const [exercise, users] of table) {
    const eligible = [...users].filter(([, v]) => v.ids.size >= KING_RULES.minWorkouts && v.best > 0)
    if (!eligible.length) continue
    eligible.sort((a, b) => b[1].best - a[1].best || a[1].at.localeCompare(b[1].at))
    const [userId, v] = eligible[0]
    out.push({ exercise, userId, best: v.best, weight: v.weight, reps: v.reps, at: v.at, contenders: eligible.length })
  }
  return out.sort((a, b) => a.exercise.localeCompare(b.exercise))
}

/* ---------------- Medalhas ---------------- */

export type MedalTier = 'bronze' | 'prata' | 'ouro' | 'diamante' | 'zoeira'

export interface Medal {
  id: string
  name: string
  icon: string
  tier: MedalTier
  description: string
  value: (s: UserStats) => number
  goal: number
}

const m = (
  id: string, name: string, icon: string, tier: MedalTier, description: string,
  value: (s: UserStats) => number, goal: number,
): Medal => ({ id, name, icon, tier, description, value, goal })

export const MEDALS: Medal[] = [
  // Constância
  m('first', 'Primeiro Passo', '👟', 'bronze', 'Registre seu primeiro treino', (s) => s.workouts, 1),
  m('w10', 'Pegando o Ritmo', '📅', 'bronze', '10 treinos registrados', (s) => s.workouts, 10),
  m('w50', 'Frequentador', '🎟️', 'prata', '50 treinos registrados', (s) => s.workouts, 50),
  m('w100', 'Centurião', '🛡️', 'ouro', '100 treinos registrados', (s) => s.workouts, 100),
  m('w365', 'Um Ano de Ferro', '🏛️', 'diamante', '365 treinos registrados', (s) => s.workouts, 365),
  // Sequência
  m('s3', 'Aquecendo', '🔥', 'bronze', '3 dias seguidos treinando', (s) => s.bestStreak, 3),
  m('s7', 'Sete Dias de Ferro', '🗓️', 'bronze', '7 dias seguidos treinando', (s) => s.bestStreak, 7),
  m('s14', 'Imparável', '🚂', 'prata', '14 dias seguidos treinando', (s) => s.bestStreak, 14),
  m('s30', 'Rato de Academia', '🐀', 'ouro', 'Não falta nem doente: 30 dias seguidos', (s) => s.bestStreak, 30),
  m('s100', 'Máquina', '🤖', 'diamante', '100 dias seguidos treinando', (s) => s.bestStreak, 100),
  // Ficha
  m('perfect', 'Semana Perfeita', '✅', 'prata', 'Cumpra todos os dias da sua ficha numa semana', (s) => s.perfectWeeks, 1),
  m('perfect4', 'Cumpridor', '📋', 'ouro', '4 semanas perfeitas', (s) => s.perfectWeeks, 4),
  m('extra', 'Hora Extra', '⏰', 'prata', 'Treine em 5 dias que eram de descanso na ficha', (s) => s.extraDays, 5),
  // Calorias
  m('c800', 'Queima Brava', '🌶️', 'prata', '800 kcal em um único treino', (s) => s.maxCalories, 800),
  m('c10k', 'Fornalha', '♨️', 'bronze', '10.000 kcal queimadas no total', (s) => s.calories, 10000),
  m('c50k', 'Vulcão', '🌋', 'ouro', '50.000 kcal queimadas no total', (s) => s.calories, 50000),
  m('c100k', 'Supernova', '☄️', 'diamante', '100.000 kcal queimadas no total', (s) => s.calories, 100000),
  // Tempo
  m('t120', 'Maratonista', '⏱️', 'prata', 'Treino de 2h ou mais', (s) => s.maxDuration, 120),
  m('t50h', 'Tempo é Músculo', '⌛', 'prata', '50 horas de treino no total', (s) => s.minutes, 3000),
  m('t200h', 'Morador da Academia', '🏠', 'ouro', '200 horas de treino no total', (s) => s.minutes, 12000),
  // Carga / volume
  m('h100', 'Clube dos 100', '🏋️', 'prata', 'Use 100 kg ou mais em um exercício', (s) => s.heaviest, 100),
  m('h150', 'Força Bruta', '🦏', 'ouro', 'Use 150 kg ou mais em um exercício', (s) => s.heaviest, 150),
  m('v10t', 'Carregador de Piano', '🎹', 'bronze', '10 toneladas levantadas no total', (s) => s.volume, 10000),
  m('v100t', 'Guindaste', '🏗️', 'prata', '100 toneladas levantadas no total', (s) => s.volume, 100000),
  m('v1000t', 'Atlas', '🌍', 'diamante', '1.000 toneladas levantadas no total', (s) => s.volume, 1000000),
  m('vs10t', 'Dia de Fúria', '😤', 'ouro', '10 toneladas em um único treino', (s) => s.maxVolume, 10000),
  // Repetições
  m('r500', 'Metralhadora', '🔁', 'prata', '500 repetições em um único treino', (s) => s.maxRepsSession, 500),
  m('r10k', 'Dez Mil', '🔟', 'ouro', '10.000 repetições no total', (s) => s.reps, 10000),
  // Estilo
  m('early', 'Madrugador', '🌅', 'prata', '10 treinos antes das 7h', (s) => s.earlyBird, 10),
  m('night', 'Coruja', '🦉', 'prata', '10 treinos depois das 21h', (s) => s.nightOwl, 10),
  m('weekend', 'Sem Folga', '🎉', 'prata', '10 treinos no fim de semana', (s) => s.weekend, 10),
  m('variety', 'Eclético', '🎨', 'bronze', 'Treine 5 modalidades diferentes', (s) => s.types, 5),
  // Competição
  m('champ1', 'Campeão da Semana', '🥇', 'ouro', 'Termine uma semana em 1º no grupo', (s) => s.weeklyWins, 1),
  m('champ5', 'Dinastia', '🏆', 'diamante', 'Seja campeão semanal 5 vezes', (s) => s.weeklyWins, 5),
  m('king', 'Coroado', '👑', 'ouro', 'Seja o Rei de algum exercício', (s) => s.kingdoms, 1),
  m('king3', 'Imperador', '🏰', 'diamante', 'Seja o Rei de 3 exercícios ao mesmo tempo', (s) => s.kingdoms, 3),
  // Zoeira
  m('lazyweek', 'Só Sabe Descansar', '🛋️', 'zoeira', 'Uma semana inteira (seg a dom) sem treinar', (s) => s.emptyWeeks, 1),
  m('vacation', 'De Férias', '🏖️', 'zoeira', 'Mais de 15 dias seguidos sem treinar', (s) => s.longestGap, 16),
  m('restking', 'Rei do Descanso', '😴', 'zoeira', 'Um mês com mais dias de descanso que de treino', (s) => s.lazyMonths, 1),
]

export const TIER_COLORS: Record<MedalTier, string> = {
  bronze: '#cd7f32',
  prata: '#c0c7d2',
  ouro: '#facc15',
  diamante: '#67e8f9',
  zoeira: '#f472b6',
}

export function earnedMedals(s: UserStats) {
  return MEDALS.filter((md) => md.value(s) >= md.goal)
}

/* ---------------- Calorias ---------------- */

export function estimateCalories(typeId: string, minutes: number, bodyWeight = 75) {
  return Math.round(workoutType(typeId).met * bodyWeight * (minutes / 60))
}

export function fmtNum(n: number) {
  return n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
}
export function fmtVolume(kg: number) {
  return kg >= 1000 ? `${fmtNum(kg / 1000)} t` : `${fmtNum(kg)} kg`
}
export function fmtMinutes(min: number) {
  const h = Math.floor(min / 60)
  const mm = Math.round(min % 60)
  return h ? `${h}h${mm ? String(mm).padStart(2, '0') : ''}` : `${mm} min`
}
export function fmtSets(sets: { reps: number; weight: number }[]) {
  // agrupa séries iguais: 3 × 10 × 20 kg
  const parts: string[] = []
  let i = 0
  while (i < sets.length) {
    let j = i
    while (j + 1 < sets.length && sets[j + 1].reps === sets[i].reps && sets[j + 1].weight === sets[i].weight) j++
    const n = j - i + 1
    const s = sets[i]
    parts.push(`${n > 1 ? `${n} × ` : ''}${s.reps}${s.weight ? ` × ${fmtNum(s.weight)} kg` : ' reps'}`)
    i = j + 1
  }
  return parts.join(' · ')
}
