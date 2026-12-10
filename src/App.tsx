import { useEffect, useState } from 'react'
import { earnedMedals, type Medal } from './game'
import { isKnownExercise } from './exercises'
import { store, uid, type AuthUser } from './storage'
import type { Account, Activity, Workout } from './types'
import { buildPlayers, useGroup } from './useGroup'
import AuthScreen from './components/AuthScreen'
import Onboarding from './components/Onboarding'
import Home from './components/Home'
import Feed from './components/Feed'
import Ranking from './components/Ranking'
import Medals from './components/Medals'
import ProfileView from './components/Profile'
import WorkoutForm from './components/WorkoutForm'
import ActivityForm from './components/ActivityForm'
import Rules from './components/Rules'
import Trophies from './components/Trophies'
import Celebration, { type CelebrationData } from './components/Celebration'

export type Tab = 'home' | 'feed' | 'ranking' | 'medals' | 'profile'

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'home', icon: '🏠', label: 'Início' },
  { id: 'feed', icon: '📣', label: 'Feed' },
  { id: 'ranking', icon: '🏆', label: 'Ranking' },
  { id: 'medals', icon: '🎖️', label: 'Medalhas' },
  { id: 'profile', icon: '👤', label: 'Perfil' },
]

export default function App() {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined)
  const [account, setAccount] = useState<Account | null>(null)
  const [error, setError] = useState('')

  useEffect(() => store.onAuth(setUser), [])

  useEffect(() => {
    setAccount(null)
    setError('')
    if (!user) return
    store.getAccount(user.uid).then(setAccount).catch((e) => setError(e instanceof Error ? e.message : String(e)))
  }, [user])

  if (user === undefined) return <div className="splash">Carregando… 💪</div>
  if (!user) return <AuthScreen />
  if (error) {
    return (
      <div className="splash">
        <p>Não deu para carregar sua conta.</p>
        <p className="muted">{error}</p>
        <button className="btn" onClick={() => store.signOut()}>Sair</button>
      </div>
    )
  }
  if (!account) return <div className="splash">Carregando… 💪</div>
  if (!account.groupCode) {
    return (
      <Onboarding
        user={user}
        onDone={async (groupCode) => {
          const a = { ...account, groupCode }
          await store.saveAccount(user.uid, a)
          setAccount(a)
        }}
      />
    )
  }
  return (
    <Main
      key={account.groupCode}
      user={user}
      account={account}
      onAccount={async (a) => {
        await store.saveAccount(user.uid, a)
        setAccount(a)
      }}
    />
  )
}

function Main({ user, account, onAccount }: { user: AuthUser; account: Account; onAccount: (a: Account) => Promise<void> }) {
  const code = account.groupCode!
  const data = useGroup(code)
  const [tab, setTab] = useState<Tab>('home')
  const [logging, setLogging] = useState<null | 'choose' | 'workout' | string>(null)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [celebration, setCelebration] = useState<CelebrationData | null>(null)
  const userId = user.uid

  const me = data.players.find((p) => p.profile.id === userId)

  if (data.loading) return <div className="splash">Carregando… 💪</div>
  if (!me) {
    if (!data.loaded) {
      return (
        <div className="splash">
          <p>Não deu para carregar o grupo {code}.</p>
          {data.error && <p className="muted">{data.error}</p>}
          <button className="btn primary" onClick={() => data.reload()}>Tentar de novo</button>
          <button className="btn ghost" onClick={() => store.signOut()}>Sair</button>
        </div>
      )
    }
    return (
      <div className="splash">
        <p>Você não faz parte do grupo {code}.</p>
        <button className="btn" onClick={() => onAccount({ ...account, groupCode: undefined })}>Entrar em outro grupo</button>
        <button className="btn ghost" onClick={() => store.signOut()}>Sair</button>
      </div>
    )
  }

  async function celebrate(save: () => Promise<void>, find: (p: NonNullable<typeof me>) => number) {
    const before = me!
    await save()
    const res = await data.reload()
    if (!res) return
    const after = buildPlayers(res).players.find((p) => p.profile.id === userId)
    if (!after) return
    const prev = new Set(before.medals.map((m) => m.id))
    const newMedals: Medal[] = earnedMedals(after.stats).filter((m) => !prev.has(m.id))
    const prs = Object.entries(after.stats.prs)
      .filter(([k, v]) => before.stats.prs[k] !== undefined && v > before.stats.prs[k])
      .map(([k, v]) => ({ name: k, weight: v }))
    const oldKings = new Set(before.kingdoms.map((k) => k.exercise))
    const oldTrophies = new Set(before.trophies.map((t) => t.id))
    setLogging(null)
    setCelebration({
      xp: find(after),
      levelBefore: before.level.level,
      levelAfter: after.level.level,
      tierAfter: after.tier,
      tierChanged: after.tier.title !== before.tier.title,
      newMedals,
      prs,
      newKingdoms: after.kingdoms.filter((k) => !oldKings.has(k.exercise)).map((k) => k.exercise),
      newTrophies: after.trophies.filter((t) => !oldTrophies.has(t.id)).map((t) => `${t.icon} ${t.name}`),
      streak: after.stats.currentStreak,
    })
  }

  const saveWorkout = (w: Workout) =>
    celebrate(async () => {
      const custom = data.customExercises.map((c) => c.name)
      for (const e of w.exercises) {
        if (!custom.includes(e.name) && !isKnownExercise(e.name, custom)) {
          await store.addCustomExercise(code, { id: uid(), name: e.name, createdBy: userId })
          custom.push(e.name)
        }
      }
      await store.saveWorkout(code, w)
    }, (p) => p.scored.find((s) => s.id === w.id)?.xp.total ?? 0)

  const saveActivity = (a: Activity) =>
    celebrate(() => store.saveActivity(code, a), (p) => p.activities.find((x) => x.id === a.id)?.xp ?? 0)

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">⚡</span> LevelUp
        </div>
        <div className="group-pill" title="Código do grupo">
          {data.group?.name ?? 'Grupo'} · <b>{code}</b>
        </div>
      </header>

      {store.mode === 'local' && (
        <div className="banner">Pré-visualização: os dados ficam só neste navegador.</div>
      )}
      {data.error && <div className="banner error">{data.error}</div>}

      <main className="content">
        {tab === 'home' && (
          <Home
            me={me}
            players={data.players}
            rules={data.data.rules}
            members={data.data.members}
            onLog={() => setLogging(data.active.length ? 'choose' : 'workout')}
            onGo={setTab}
            onRules={() => setRulesOpen(true)}
          />
        )}
        {tab === 'feed' && (
          <Feed
            me={me}
            players={data.players}
            reactions={data.reactions}
            onReact={async (workoutId, emoji, on) => {
              await store.toggleReaction(code, { workoutId, userId, emoji }, on)
              data.reload()
            }}
            onDelete={async (id) => {
              await store.deleteWorkout(code, id)
              data.reload()
            }}
            onDeleteActivity={async (id) => {
              await store.deleteActivity(code, id)
              data.reload()
            }}
          />
        )}
        {tab === 'ranking' && <Ranking me={me} players={data.players} active={data.active} />}
        {tab === 'medals' && (
          <div className="stack">
            <Trophies
              me={me}
              players={data.players}
              trophies={data.trophies}
              members={data.data.members}
              rules={data.data.rules}
              customExercises={data.customExercises.map((c) => c.name)}
              onCreate={async (t) => {
                await store.saveTrophy(code, t)
                await data.reload()
              }}
              onDelete={async (id) => {
                await store.deleteTrophy(code, id)
                await data.reload()
              }}
              onProposeRemoval={async (t) => {
                const now = new Date().toISOString()
                await store.saveRule(code, {
                  id: uid(), kind: 'remove-trophy', targetId: t.id, name: t.name, icon: t.icon, unit: '-',
                  unitsPerXp: 1, dailyCap: 1, proposedBy: userId, createdAt: now, votes: { [userId]: { yes: true, at: now } },
                })
                await data.reload()
                setRulesOpen(true)
              }}
            />
            <Medals me={me} players={data.players} kingdoms={data.kingdoms} />
          </div>
        )}
        {tab === 'profile' && (
          <ProfileView
            me={me}
            group={data.group}
            email={user.email}
            account={account}
            onSave={async (m, a) => {
              await store.saveMember(code, m)
              await onAccount(a)
              data.reload()
            }}
            onRules={() => setRulesOpen(true)}
            onLogout={() => store.signOut()}
          />
        )}
      </main>

      <button className="fab" onClick={() => setLogging(data.active.length ? 'choose' : 'workout')} aria-label="Registrar">
        ＋
      </button>

      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            <span>{t.icon}</span>
            <small>{t.label}</small>
          </button>
        ))}
      </nav>

      {logging === 'choose' && (
        <div className="modal-bg" onClick={() => setLogging(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Registrar</h2>
              <button className="icon-btn" onClick={() => setLogging(null)}>✕</button>
            </div>
            <div className="choose-list">
              <button className="choose" onClick={() => setLogging('workout')}>
                <span>🏋️</span><div><b>Treino</b><small>Musculação, corrida, bike…</small></div>
              </button>
              {data.active.filter((a) => !a.until).map((a) => (
                <button key={a.rule.id} className="choose" onClick={() => setLogging(a.rule.id)}>
                  <span>{a.rule.icon}</span>
                  <div><b>{a.rule.name}</b><small>1 XP a cada {a.rule.unitsPerXp} {a.rule.unit} · até {a.rule.dailyCap} XP/dia</small></div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {logging === 'workout' && (
        <WorkoutForm
          me={me}
          bodyWeight={account.bodyWeight}
          customExercises={data.customExercises.map((c) => c.name)}
          onCancel={() => setLogging(null)}
          onSave={saveWorkout}
        />
      )}
      {logging && logging !== 'choose' && logging !== 'workout' && (() => {
        const ar = data.active.find((a) => a.rule.id === logging)
        return ar ? (
          <ActivityForm me={me} rule={ar.rule} onCancel={() => setLogging(null)} onSave={saveActivity} />
        ) : null
      })()}
      {rulesOpen && (
        <Rules
          me={me}
          members={data.data.members}
          rules={data.data.rules}
          onClose={() => setRulesOpen(false)}
          onPropose={async (r) => {
            await store.saveRule(code, r)
            await data.reload()
          }}
          onVote={async (ruleId, yes) => {
            await store.vote(code, ruleId, userId, yes)
            await data.reload()
          }}
        />
      )}
      {celebration && <Celebration data={celebration} onClose={() => setCelebration(null)} />}
    </div>
  )
}
