import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  activeRules, computeKingdoms, computeStats, earnedMedals, levelFromXP, scoreActivities, scoreWorkouts,
  tierFor, weeklyChampions, type ActiveRule, type Kingdom, type Medal, type ScoredActivity,
  type ScoredWorkout, type UserStats,
} from './game'
import { store } from './storage'
import type { Activity, CustomExercise, Group, Member, Reaction, RuleProposal, Workout } from './types'

export interface Player {
  profile: Member
  scored: ScoredWorkout[]
  activities: ScoredActivity[]
  stats: UserStats
  level: ReturnType<typeof levelFromXP>
  tier: ReturnType<typeof tierFor>
  medals: Medal[]
  kingdoms: Kingdom[]
}

export interface GroupData {
  members: Member[]
  workouts: Workout[]
  rules: RuleProposal[]
  activities: Activity[]
}

export function buildPlayers(d: GroupData): { players: Player[]; kingdoms: Kingdom[]; active: ActiveRule[] } {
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
  const players = d.members.map((profile) => {
    const scored = byUser.get(profile.id) ?? []
    const activities = actsByUser.get(profile.id) ?? []
    const mine = kingdoms.filter((k) => k.userId === profile.id)
    const stats = computeStats(scored, {
      member: profile, activities, weeklyWins: wins.get(profile.id) ?? 0, kingdoms: mine.length,
    })
    const level = levelFromXP(stats.xp)
    return {
      profile, scored, activities, stats, level, tier: tierFor(level.level),
      medals: earnedMedals(stats), kingdoms: mine,
    }
  })
  return { players, kingdoms, active }
}

export function useGroup(groupCode: string) {
  const [group, setGroup] = useState<Group | null>(null)
  const [data, setData] = useState<GroupData>({ members: [], workouts: [], rules: [], activities: [] })
  const [reactions, setReactions] = useState<Reaction[]>([])
  const [customExercises, setCustom] = useState<CustomExercise[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const [g, members, workouts, reacts, rules, activities, custom] = await Promise.all([
        store.getGroup(groupCode),
        store.getMembers(groupCode),
        store.getWorkouts(groupCode),
        store.getReactions(groupCode),
        store.getRules(groupCode),
        store.getActivities(groupCode),
        store.getCustomExercises(groupCode),
      ])
      const d = { members, workouts, rules, activities }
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
