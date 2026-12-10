import { initializeApp } from 'firebase/app'
import {
  connectAuthEmulator, createUserWithEmailAndPassword, getAuth, onAuthStateChanged, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut as fbSignOut,
} from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, setDoc, updateDoc,
} from 'firebase/firestore/lite'
import { FIREBASE_CONFIG } from './firebaseConfig'
import type {
  Account, Activity, CustomExercise, Group, Member, Reaction, RuleProposal, Trophy, Workout,
} from './types'

/* ============================================================
 * Camada de dados.
 * - Padrão: Firebase (login por e-mail/senha + Firestore).
 *   Privado:  usuarios/{uid}/levelup/conta
 *   Arena:    grupos/{código}/{membros|treinos|reacoes|regras|atividades|exercicios}
 * - VITE_LOCAL=1: modo local (localStorage), usado na pré-visualização.
 * ============================================================ */

export interface AuthUser {
  uid: string
  email: string | null
}

export interface Store {
  mode: 'firebase' | 'local'
  onAuth(cb: (u: AuthUser | null) => void): () => void
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  resetPassword(email: string): Promise<void>

  getAccount(uid: string): Promise<Account>
  saveAccount(uid: string, a: Account): Promise<void>

  getGroup(code: string): Promise<Group | null>
  createGroup(g: Group): Promise<void>
  getMembers(code: string): Promise<Member[]>
  saveMember(code: string, m: Member): Promise<void>

  getWorkouts(code: string): Promise<Workout[]>
  saveWorkout(code: string, w: Workout): Promise<void>
  deleteWorkout(code: string, id: string): Promise<void>

  getReactions(code: string): Promise<Reaction[]>
  toggleReaction(code: string, r: Reaction, on: boolean): Promise<void>

  getRules(code: string): Promise<RuleProposal[]>
  saveRule(code: string, r: RuleProposal): Promise<void>
  vote(code: string, ruleId: string, uid: string, yes: boolean): Promise<void>

  getActivities(code: string): Promise<Activity[]>
  saveActivity(code: string, a: Activity): Promise<void>
  deleteActivity(code: string, id: string): Promise<void>

  getCustomExercises(code: string): Promise<CustomExercise[]>
  addCustomExercise(code: string, e: CustomExercise): Promise<void>

  getTrophies(code: string): Promise<Trophy[]>
  saveTrophy(code: string, t: Trophy): Promise<void>
  deleteTrophy(code: string, id: string): Promise<void>
}

export const uid = () =>
  crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

const reactionId = (r: Reaction) => `${r.workoutId}_${r.userId}_${[...r.emoji].map((c) => c.codePointAt(0)!.toString(16)).join('-')}`

/** Firestore não aceita `undefined` */
function clean<T extends object>(o: T): T {
  return JSON.parse(JSON.stringify(o))
}

/* ---------------- Firebase ---------------- */

function firebaseStore(): Store {
  const app = initializeApp(FIREBASE_CONFIG)
  const auth = getAuth(app)
  const db = getFirestore(app)
  if (import.meta.env.VITE_EMULATOR === '1') {
    // Testes locais com o Firebase Emulator
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8085)
  }
  const g = (code: string, ...path: string[]) => collection(db, 'grupos', code, ...path)
  const list = async <T>(code: string, sub: string) =>
    (await getDocs(g(code, sub))).docs.map((d) => d.data() as T)

  return {
    mode: 'firebase',
    onAuth(cb) {
      return onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email } : null))
    },
    async signIn(email, password) {
      await signInWithEmailAndPassword(auth, email, password)
    },
    async signUp(email, password) {
      await createUserWithEmailAndPassword(auth, email, password)
    },
    async signOut() {
      await fbSignOut(auth)
    },
    async resetPassword(email) {
      await sendPasswordResetEmail(auth, email)
    },

    async getAccount(u) {
      const s = await getDoc(doc(db, 'usuarios', u, 'levelup', 'conta'))
      return (s.exists() ? s.data() : {}) as Account
    },
    async saveAccount(u, a) {
      await setDoc(doc(db, 'usuarios', u, 'levelup', 'conta'), clean(a), { merge: true })
    },

    async getGroup(code) {
      const s = await getDoc(doc(db, 'grupos', code))
      return s.exists() ? (s.data() as Group) : null
    },
    async createGroup(gr) {
      await setDoc(doc(db, 'grupos', gr.code), clean(gr))
    },
    getMembers: (code) => list<Member>(code, 'membros'),
    async saveMember(code, m) {
      await setDoc(doc(g(code, 'membros'), m.id), clean(m))
    },

    getWorkouts: (code) => list<Workout>(code, 'treinos'),
    async saveWorkout(code, w) {
      await setDoc(doc(g(code, 'treinos'), w.id), clean(w))
    },
    async deleteWorkout(code, id) {
      await deleteDoc(doc(g(code, 'treinos'), id))
    },

    getReactions: (code) => list<Reaction>(code, 'reacoes'),
    async toggleReaction(code, r, on) {
      const ref = doc(g(code, 'reacoes'), reactionId(r))
      if (on) await setDoc(ref, clean(r))
      else await deleteDoc(ref)
    },

    getRules: (code) => list<RuleProposal>(code, 'regras'),
    async saveRule(code, r) {
      await setDoc(doc(g(code, 'regras'), r.id), clean(r))
    },
    async vote(code, ruleId, u, yes) {
      await updateDoc(doc(g(code, 'regras'), ruleId), { [`votes.${u}`]: { yes, at: new Date().toISOString() } })
    },

    getActivities: (code) => list<Activity>(code, 'atividades'),
    async saveActivity(code, a) {
      await setDoc(doc(g(code, 'atividades'), a.id), clean(a))
    },
    async deleteActivity(code, id) {
      await deleteDoc(doc(g(code, 'atividades'), id))
    },

    getCustomExercises: (code) => list<CustomExercise>(code, 'exercicios'),
    async addCustomExercise(code, e) {
      await setDoc(doc(g(code, 'exercicios'), e.id), clean(e))
    },

    getTrophies: (code) => list<Trophy>(code, 'trofeus'),
    async saveTrophy(code, t) {
      await setDoc(doc(g(code, 'trofeus'), t.id), clean(t))
    },
    async deleteTrophy(code, id) {
      await deleteDoc(doc(g(code, 'trofeus'), id))
    },
  }
}

/* ---------------- Local (pré-visualização) ---------------- */

type LocalDB = {
  users: { uid: string; email: string; password: string }[]
  accounts: Record<string, Account>
  groups: Record<string, {
    group: Group
    members: Record<string, Member>
    workouts: Record<string, Workout>
    reactions: Record<string, Reaction>
    rules: Record<string, RuleProposal>
    activities: Record<string, Activity>
    exercises: Record<string, CustomExercise>
    trophies?: Record<string, Trophy>
  }>
}
const KEY = 'levelup-local-v2'
const SESSION = 'levelup-local-session'

function load(): LocalDB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* sem storage */ }
  return { users: [], accounts: {}, groups: {} }
}
function save(db: LocalDB) {
  try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* sem storage */ }
}

function localStore(): Store {
  const listeners = new Set<(u: AuthUser | null) => void>()
  const current = (): AuthUser | null => {
    try {
      const id = localStorage.getItem(SESSION)
      const u = id && load().users.find((x) => x.uid === id)
      return u ? { uid: u.uid, email: u.email } : null
    } catch { return null }
  }
  const emit = () => listeners.forEach((cb) => cb(current()))
  const setSession = (id: string | null) => {
    try { if (id) localStorage.setItem(SESSION, id); else localStorage.removeItem(SESSION) } catch { /* */ }
    emit()
  }
  const grp = (db: LocalDB, code: string) => {
    const x = db.groups[code]
    if (!x) throw new Error('Grupo não encontrado')
    return x
  }
  const mut = (fn: (db: LocalDB) => void) => {
    const db = load()
    fn(db)
    save(db)
  }
  const err = (code: string) => Object.assign(new Error(code), { code })

  return {
    mode: 'local',
    onAuth(cb) {
      listeners.add(cb)
      setTimeout(() => cb(current()))
      return () => listeners.delete(cb)
    },
    async signIn(email, password) {
      const u = load().users.find((x) => x.email === email.toLowerCase())
      if (!u || u.password !== password) throw err('auth/invalid-credential')
      setSession(u.uid)
    },
    async signUp(email, password) {
      if (password.length < 6) throw err('auth/weak-password')
      const db = load()
      if (db.users.some((x) => x.email === email.toLowerCase())) throw err('auth/email-already-in-use')
      const u = { uid: uid(), email: email.toLowerCase(), password }
      db.users.push(u)
      save(db)
      setSession(u.uid)
    },
    async signOut() {
      setSession(null)
    },
    async resetPassword() {
      /* modo local: nada a enviar */
    },

    async getAccount(u) {
      return load().accounts[u] ?? {}
    },
    async saveAccount(u, a) {
      mut((db) => { db.accounts[u] = { ...db.accounts[u], ...clean(a) } })
    },
    async getGroup(code) {
      return load().groups[code]?.group ?? null
    },
    async createGroup(gr) {
      mut((db) => {
        db.groups[gr.code] = { group: gr, members: {}, workouts: {}, reactions: {}, rules: {}, activities: {}, exercises: {} }
      })
    },
    async getMembers(code) { return Object.values(grp(load(), code).members) },
    async saveMember(code, m) { mut((db) => { grp(db, code).members[m.id] = m }) },
    async getWorkouts(code) { return Object.values(grp(load(), code).workouts) },
    async saveWorkout(code, w) { mut((db) => { grp(db, code).workouts[w.id] = clean(w) }) },
    async deleteWorkout(code, id) { mut((db) => { delete grp(db, code).workouts[id] }) },
    async getReactions(code) { return Object.values(grp(load(), code).reactions) },
    async toggleReaction(code, r, on) {
      mut((db) => {
        const x = grp(db, code)
        if (on) x.reactions[reactionId(r)] = r
        else delete x.reactions[reactionId(r)]
      })
    },
    async getRules(code) { return Object.values(grp(load(), code).rules) },
    async saveRule(code, r) { mut((db) => { grp(db, code).rules[r.id] = clean(r) }) },
    async vote(code, ruleId, u, yes) {
      mut((db) => {
        const r = grp(db, code).rules[ruleId]
        r.votes = { ...r.votes, [u]: { yes, at: new Date().toISOString() } }
      })
    },
    async getActivities(code) { return Object.values(grp(load(), code).activities) },
    async saveActivity(code, a) { mut((db) => { grp(db, code).activities[a.id] = clean(a) }) },
    async deleteActivity(code, id) { mut((db) => { delete grp(db, code).activities[id] }) },
    async getCustomExercises(code) { return Object.values(grp(load(), code).exercises) },
    async addCustomExercise(code, e) { mut((db) => { grp(db, code).exercises[e.id] = e }) },
    async getTrophies(code) { return Object.values(grp(load(), code).trophies ?? {}) },
    async saveTrophy(code, t) { mut((db) => { const x = grp(db, code); x.trophies = { ...x.trophies, [t.id]: clean(t) } }) },
    async deleteTrophy(code, id) { mut((db) => { delete grp(db, code).trophies?.[id] }) },
  }
}

export const store: Store = import.meta.env.VITE_LOCAL === '1' ? localStore() : firebaseStore()

/* ---------------- Utilidades ---------------- */

export function newGroupCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

export function authErrorMessage(e: unknown) {
  const code = (e as { code?: string })?.code ?? ''
  const map: Record<string, string> = {
    'auth/invalid-email': 'E-mail inválido.',
    'auth/user-not-found': 'Não existe conta com esse e-mail. Toque em "Criar conta".',
    'auth/wrong-password': 'Senha incorreta.',
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/email-already-in-use': 'Esse e-mail já tem conta. Toque em "Entrar".',
    'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
    'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos e tente de novo.',
    'auth/network-request-failed': 'Sem conexão com a internet.',
    'permission-denied': 'Sem permissão para isso.',
  }
  return map[code] ?? (e instanceof Error ? e.message : 'Algo deu errado.')
}

/* ---------------- Demo (só no modo local) ---------------- */

export async function seedDemo(code: string) {
  const friends = [
    { name: 'Rafa', avatar: '🦁', freq: 0.8, kind: 'musculacao', days: [1, 2, 3, 4, 5] },
    { name: 'Bia', avatar: '🐺', freq: 0.65, kind: 'corrida', days: [1, 3, 5, 6] },
    { name: 'Dudu', avatar: '🐻', freq: 0.35, kind: 'cross', days: [2, 4] },
  ]
  const now = new Date()
  const joined = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 45).toISOString()
  for (const f of friends) {
    const id = uid()
    await store.saveMember(code, { id, name: f.name, avatar: f.avatar, trainingDays: f.days, joinedAt: joined })
    for (let d = 44; d >= 0; d--) {
      if (Math.random() > f.freq) continue
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d, 6 + Math.floor(Math.random() * 15), 0)
      if (date > now) continue
      const strength = f.kind === 'musculacao' || Math.random() < 0.4
      const dur = 40 + Math.floor(Math.random() * 50)
      const kg = (base: number, spread: number) => base + Math.round((Math.random() * spread) / 2.5) * 2.5
      await store.saveWorkout(code, {
        id: uid(), userId: id, performedAt: date.toISOString(),
        type: strength ? 'musculacao' : f.kind, durationMin: dur,
        calories: Math.round(dur * (strength ? 6 : 10)),
        exercises: strength
          ? [
              { name: 'Supino reto', sets: [12, 10, 8].map((r, i) => ({ reps: r, weight: kg(50 + i * 5, 30) })) },
              { name: 'Leg press', sets: [12, 10, 8].map((r, i) => ({ reps: r, weight: kg(140 + i * 20, 80) })) },
              { name: 'Remada curvada', sets: [10, 10, 10].map((r) => ({ reps: r, weight: kg(40, 20) })) },
            ]
          : [],
        origin: 'levelup',
        createdAt: date.toISOString(),
      })
    }
  }
}
