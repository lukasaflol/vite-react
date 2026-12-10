import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  activeRules, computeKingdoms, ruleState, computeStats, earnedMedals, levelFromXP, scoreActivities, scoreWorkouts,
  tierFor, weeklyChampions, type ActiveRule, type Kingdom, type Medal, type ScoredActivity,
  type ScoredWorkout, type UserStats,
} from './game'
import { store } from './storage'
import { trophyStandings } from './trophies'
import type { Activity, CustomExercise, Group, Member, Reaction, RuleProposal, Trophy, Workout } from './types'

export interface Player {
  profile: Member
  scored: ScoredWorkout[]
  activities: ScoredActivity[]
  stats: UserStats
  level: ReturnType<typeof levelFromXP>
  tier: ReturnType<typeof tierFor>
  medals: Medal[]
  kingdoms: Kingdom[]
  trophies: Trophy[] // troféus que a pessoa tem agora
}

export interface GroupData {
  members: Member[]
  workouts: Workout[]
  rules: RuleProposal[]
  activities: Activity[]
  trophies: Trophy[]
}

/** Troféus visíveis: some os que tiveram remoção aprovada em votação */
export function liveTrophies(d: GroupData) {
  const removed = new Set(
    d.rules.filter((r) => r.kind === 'remove-trophy' && ruleState(r, d.members).status === 'approved').map((r) => r.targetId),
  )
  return d.trophies.filter((t) => !removed.has(t.id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export function buildPlayers(d: GroupData): { players: Player[]; kingdoms: Kingdom[]; active: ActiveRule[]; trophies: Trophy[] } {
  const active = activeRules(d.rules, d.members)
  const byUser = new Map<string, ScoredWorkout[]>()
  const actsByUser = new Map<string, ScoredActivity[]>()
  for (const m of d.members) {
    byUser.set(m.id, scoreWorkouts(d.workouts.filter((w) => w.userId === m.id)))
    actsByUser.set(m.id, scoreActivities(d.activities.filter((a) => a.userId === m.id), active))
  }
  const events = [
    ...[...byUser.values()].flat().map((w) => ({ userId: w.userId, at: w.performedAt, xp: w.xp.total })),
    ...[...actsByUser.values()].flat().map((a) => ({ userId: a.userId, at: a.performedAt, xp: a.xp })),
  ]
  const wins = weeklyChampions(events)
  const kingdoms = computeKingdoms(byUser)
  const players: Player[] = d.members.map((profile) => {
    const scored = byUser.get(profile.id) ?? []
    const activities = actsByUser.get(profile.id) ?? []
    const mine = kingdoms.filter((k) => k.userId === profile.id)
    const stats = computeStats(scored, {
      member: profile, activities, weeklyWins: wins.get(profile.id) ?? 0, kingdoms: mine.length,
    })
    const level = levelFromXP(stats.xp)
    return {
      profile, scored, activities, stats, level, tier: tierFor(level.level),
      medals: earnedMedals(stats), kingdoms: mine, trophies: [],
    }
  })
  const trophies = liveTrophies(d)
  for (const t of trophies) {
    for (const h of trophyStandings(t, players).holders) h.trophies.push(t)
  }
  return { players, kingdoms, active, trophies }
}

export function useGroup(groupCode: string) {
  const [group, setGroup] = useState<Group | null>(null)
  const [data, setData] = useState<GroupData>({ members: [], workouts: [], rules: [], activities: [], trophies: [] })
  const [reactions, setReactions] = useState<Reaction[]>([])
  const [customExercises, setCustom] = useState<CustomExercise[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const [g, members, workouts, reacts, rules, activities, custom, trophies] = await Promise.all([
        store.getGroup(groupCode),
        store.getMembers(groupCode),
        store.getWorkouts(groupCode),
        store.getReactions(groupCode),
        store.getRules(groupCode),
        store.getActivities(groupCode),
        store.getCustomExercises(groupCode),
        store.getTrophies(groupCode),
      ])
      const d = { members, workouts, rules, activities, trophies }
      setGroup(g)
      setData(d)
      setReactions(reacts)
      setCustom(custom)
      setError(null)
      return d
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar dados')
      return null
    } finally {
      setLoading(false)
    }
  }, [groupCode])

  useEffect(() => {
    reload()
    const t = setInterval(reload, 30_000)
    const onFocus = () => reload()
    window.addEventListener('focus', onFocus)
    return () => {
      clearInterval(t)
      window.removeEventListener('focus', onFocus)
    }
  }, [reload])

  const built = useMemo(() => buildPlayers(data), [data])

  return { group, data, reactions, customExercises, ...built, loading, error, reload }
}
