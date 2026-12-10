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
  kind: 'add' | 'remove'
  targetId?: string // quando kind = 'remove'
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
