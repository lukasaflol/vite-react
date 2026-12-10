export interface WorkSet {
  reps: number
  weight: number // kg
}

export interface Exercise {
  name: string
  sets: WorkSet[]
}

export interface Workout {
  id: string
  userId: string
  performedAt: string // ISO datetime
  type: string
  durationMin: number
  calories: number
  exercises: Exercise[]
  notes?: string
  /** 'levelup' = registrado aqui; 'saude' = publicado pelo app Saúde & Treino */
  origin?: 'levelup' | 'saude'
  createdAt: string
}

/** Perfil público dentro do grupo */
export interface Member {
  id: string
  name: string
  avatar: string
  /** dias de treino da ficha (0 = domingo … 6 = sábado) */
  trainingDays: number[]
  joinedAt: string
}

/** Dados privados da conta (só o dono lê) */
export interface Account {
  groupCode?: string
  bodyWeight?: number
}

export interface Group {
  code: string
  name: string
  createdBy: string
  createdAt: string
}

export interface Reaction {
  workoutId: string
  userId: string
  emoji: string
}

export interface Vote {
  yes: boolean
  at: string
}

/** Proposta de regra extra (ou de remoção de uma regra) votada pelo grupo */
export interface RuleProposal {
  id: string
  kind: 'add' | 'remove' | 'remove-trophy'
  targetId?: string // regra (remove) ou troféu (remove-trophy) a remover
  name: string
  icon: string
  unit: string // ex.: 'min', 'páginas'
  unitsPerXp: number // ex.: 2 → 1 XP a cada 2 min
  dailyCap: number // XP máximo por dia
  proposedBy: string
  createdAt: string
  votes: Record<string, Vote>
}

export interface Activity {
  id: string
  userId: string
  ruleId: string
  amount: number
  performedAt: string
  createdAt: string
}

export interface CustomExercise {
  id: string
  name: string
  createdBy: string
}

export type TrophyPeriod = 'all' | 'month' | 'week'

/** Troféu criado pelo grupo: fica com quem lidera a condição. Não dá XP. */
export interface Trophy {
  id: string
  name: string
  icon: string
  metric: string // id em TROPHY_METRICS
  exercise?: string // para condições por exercício
  period: TrophyPeriod
  minWorkouts: number // 0 a 10
  zoeira: boolean
  createdBy: string
  createdAt: string
}
