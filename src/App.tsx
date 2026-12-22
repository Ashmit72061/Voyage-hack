import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Cpu,
  FileCheck2,
  FlaskConical,
  Headset,
  Home,
  Inbox,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeft,
  Search,
  Settings2,
  Sparkles,
  UserRoundCheck,
  Users,
  X,
} from 'lucide-react'
import { Landing } from './Landing'
import { InboxView, Team, MyDay, Tasks } from './Roles'
import { Assistant } from './Assistant'
import { Impact } from './Impact'
import { Settings } from './Settings'
import { Avatar, Brand, Empty, Modal, Row, date } from './ui'
import { Context, api, roles, roleKeys, type State, type Role, type Person, type Reply } from './workspace'
import { Dashboard } from './Dashboard'
import { Directory, Launch } from './Directory'
import { FullProfile } from './Profile'
import { Documents, SupportDesk } from './Queues'
import { ModelLab, Workflows } from './Operations'
import './app.css'
const pages = {
  dashboard: ['Overview', LayoutDashboard],
  onboarding: ['Onboarding', UserRoundCheck],
  workflows: ['Workflows', Kanban],
  documents: ['Documents', FileCheck2],
  support: ['Support desk', Headset],
  models: ['Model lab', Cpu],
  people: ['Directory', Users],
  inbox: ['Decisions', Inbox],
  impact: ['Impact', ChartNoAxesCombined],
  settings: ['Settings', Settings2],
  me: ['My first day', Home],
  team: ['Team arrivals', Users],
  tasks: ['My tasks', ClipboardCheck],
  cases: ['Case monitor', ClipboardCheck],
} as const
type Page = keyof typeof pages
const menu: Record<Role, Page[]> = {
  hr: [
    'dashboard',
    'onboarding',
    'workflows',
    'people',
    'documents',
    'support',
    'inbox',
    'impact',
    'models',
    'settings',
  ],
  manager: ['team'],
  joiner: ['me'],
  finance: ['inbox'],
  reviewer: ['inbox'],
  it: ['tasks'],
  admin: ['tasks'],
}
function Picker({ enter, busy }: { enter: (r: Role) => void; busy: boolean }) {
  return (
    <div className="picker">
      {roleKeys.map((r) => (
        <button key={r} className="data-row" onClick={() => enter(r)} disabled={busy}>
          <Avatar id={r} name={roles[r][0]} />
          <span className="grow">
            <strong>{roles[r][1]}</strong>
            <small>{roles[r][0]}</small>
          </span>
          <ChevronRight />
        </button>
      ))}
    </div>
  )
}
function Gate({ demo = false }: { demo?: boolean }) {
  const nav = useNavigate(),
    [busy, set] = useState(false),
    [error, fail] = useState('')
  const query = new URLSearchParams(location.search)
  async function enter(role: Role) {
    set(true)
    try {
      await api('demo', { role })
      const to = query.get('next') || ''
      nav(
        /^\/(dashboard|onboarding|workflows|documents|support|models|people|cases|settings|impact|me|team|inbox|tasks)(\/\d+)?(\?.*)?$/.test(
          to,
        )
          ? to
          : roles[role][2],
        { replace: true },
      )
    } catch (e) {
      fail((e as Error).message)
      set(false)
    }
  }
  return (
    <main className="auth">
      <Brand />
      <section className="panel">
        <Link className="line muted" to="/">
          <ArrowLeft />
          Home
        </Link>
        <h1>{demo ? 'Explore the demo' : 'Sign in to VNORA'}</h1>
        {query.has('expired') && <p className="notice">Your invitation expired. Start a new demo session.</p>}
        {demo ? (
          <>
            <p>
              Choose a role in a private sandbox. You can switch roles as you explore the same onboarding
              case.
            </p>
            <Picker enter={enter} busy={busy} />
          </>
        ) : (
          <>
            <p>
              Workplace sign-in is unavailable because no identity provider is connected. Try the demo without
              credentials.
            </p>
            <Link to={'/demo' + location.search} className="btn primary">
              Explore demo <ArrowRight />
            </Link>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    </main>
  )
}
export function App() {
  const loc = useLocation()
  const navigation = useNavigationType()
  const scroll = useRef(new Map<string, number>())
  useEffect(() => {
    if (!loc.hash) window.scrollTo(0, navigation === 'POP' ? scroll.current.get(loc.pathname) || 0 : 0)
    const positions = scroll.current
    return () => {
      positions.set(loc.pathname, window.scrollY)
    }
  }, [loc.pathname])
  useEffect(() => {
    const section = loc.pathname.split('/')[1]
    document.title = `${pages[section as Page]?.[0] || ({ signin: 'Sign in', demo: 'Explore demo' } as Record<string, string>)[section] || 'Employee onboarding'} · VNORA`
  }, [loc])
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/signin" element={<Gate />} />
      <Route path="/demo" element={<Gate demo />} />
      <Route path="*" element={<Shell />} />
    </Routes>
  )
}
function Shell() {
  const nav = useNavigate(),
    loc = useLocation(),
    page = loc.pathname.split('/')[1] as Page
  const [s, set] = useState<State>(),
    [directory, save] = useState<Person[] | null>(null),
    [loadError, fail] = useState(''),
    [directoryError, failDirectory] = useState('')
  const [expanded, expand] = useState(() => window.innerWidth >= 1200),
    [mobile, toggle] = useState(false),
    [overlay, open] = useState(''),
    [q, search] = useState('')
  const [args, target] = useState({ id: '', text: '' }),
    [busy, lock] = useState(false),
    [toast, notify] = useState('')
  const working = useRef(false),
    signedIn = useRef(false),
    generation = useRef(0)
  const refresh = useCallback(async () => {
    const seq = ++generation.current
    try {
      const result = await api<State>('state')
      if (seq !== generation.current) return
      signedIn.current = true
      set((prev) => {
        if (prev && prev.role !== result.role) {
          location.replace(roles[result.role][2])
          return undefined
        }
        return result
      })
      fail('')
    } catch (e) {
      if (seq !== generation.current) return
      if ((e as { status: number }).status === 401)
        nav(
          '/signin?next=' +
            encodeURIComponent(location.pathname + location.search) +
            (signedIn.current ? '&expired=1' : ''),
          { replace: true },
        )
      else fail('The service is unavailable. Check the local API and try again.')
    }
  }, [nav])
  useEffect(() => {
    refresh()
    const sync = () => {
      if (!working.current && document.visibilityState === 'visible') refresh()
    }
    const timer = setInterval(sync, 12000)
    window.addEventListener('focus', sync)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', sync)
    }
  }, [refresh])
  useEffect(() => {
    if (s?.role === 'hr') {
      let active = true
      api<Person[]>('directory')
        .then((rows) => {
          if (active)
            save(
              rows.map((p) => ({
                ...p,
                stage: 'Not started',
                owner: 'HR',
                started: false,
                ready: false,
                blocker: '',
                startedAt: '',
                events: [],
                version: 1,
              })),
            )
        })
        .catch(() => {
          if (active) failDirectory('Could not load the directory.')
        })
      return () => {
        active = false
      }
    }
  }, [s?.role])
  useEffect(() => {
    toggle(false)
    open('')
    search('')
  }, [loc.pathname])
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => notify(''), 5200)
      return () => clearTimeout(timer)
    }
  }, [toast])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        search('')
        open('search')
      }
      if (e.key === 'Escape') toggle(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  if (!s)
    return (
      <div className="auth">
        <Brand />
        {loadError ? (
          <button className="btn" onClick={refresh}>
            {loadError} Retry
          </button>
        ) : (
          <p>Opening workspace…</p>
        )}
      </div>
    )
  const state = s,
    role = s.role,
    home = roles[role][2],
    label = roles[role][1],
    known = new Set(s.people.map((p) => p.id))
  const people =
    role === 'hr' ? [...s.people, ...(directory || []).filter((p) => !known.has(p.id))] : s.people
  async function change(path: string, to: string, body: object = {}) {
    if (working.current) return
    working.current = true
    lock(true)
    generation.current++
    try {
      await api(path, body)
      open('')
      save([])
      set(undefined)
      location.replace(to)
    } catch (e) {
      notify((e as Error).message)
      lock(false)
      working.current = false
    }
  }
  async function run(action: string, p?: Person, value = '', reply?: Reply) {
    if (working.current) return null
    working.current = true
    lock(true)
    generation.current++
    try {
      const next = await api<State>('command', {
        role,
        action,
        id: p?.id || '',
        version: reply?.version ?? p?.version ?? state.policy,
        value,
        channel: reply ? 'assistant' : 'form',
        preview: reply?.preview || '',
      })
      set(next)
      notify(next.message)
      return next
    } catch (e) {
      notify((e as Error).message)
      await refresh()
      return null
    } finally {
      working.current = false
      lock(false)
    }
  }
  function ask(id = '', text = '') {
    target({ id, text })
    open('ask')
  }
  function launch(id = '') {
    target({ id, text: '' })
    open('launch')
  }
  const permitted = menu[role].includes(page) || (role === 'hr' && page === 'cases')
  const result = people
    .filter((p) => `${p.id} ${p.name} ${p.unit}`.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 20)
  const navLinks = (
    <>
      {menu[role].map((k) => {
        const [title, Icon] = pages[k]
        return (
          <NavLink
            key={k}
            className="nav-item"
            aria-label={title}
            title={title}
            to={'/' + k}
            onClick={() => toggle(false)}
          >
            <Icon />
            <span>{title}</span>
          </NavLink>
        )
      })}
    </>
  )
  const id = loc.pathname.split('/')[2]
  const screens: Record<Page, ReactNode> = {
    workflows: <Workflows switchRole={(r) => change('demo', roles[r][2], { role: r })} />,
    documents: <Documents />,
    support: <SupportDesk />,
    models: <ModelLab />,
    settings: <Settings />,
    impact: <Impact />,
    inbox: <InboxView />,
    me: <MyDay />,
    team: <Team />,
    tasks: <Tasks />,
    dashboard: <Dashboard />,
    onboarding: <Directory key="desk" desk />,
    people: id ? <FullProfile id={id} /> : <Directory key="directory" />,
    cases: <FullProfile id={id} monitor />,
  }
  return (
    <Context.Provider
      value={{
        state: s,
        people,
        busy,
        run,
        refresh,
        ask,
        launch,
        reset: async () => {
          await change('reset', '/dashboard')
        },
      }}
    >
      <div className={'app ' + (expanded ? 'expanded' : '')}>
        <aside className="rail">
          <Brand />
          <nav>{navLinks}</nav>
          <button aria-label="Toggle sidebar" className="nav-item" onClick={() => expand(!expanded)}>
            <PanelLeft />
            <span>Collapse</span>
          </button>
        </aside>
        <div className="main">
          <header className="bar between">
            <div className="line">
              <button className="icon hamburger" aria-label="Menu" onClick={() => toggle(true)}>
                <Menu />
              </button>
              <span className="crumb">Workspace</span>
              <ChevronRight className="crumb" />
              <strong>{pages[page]?.[0] || 'Workspace'}</strong>
            </div>
            <button
              className="search line"
              aria-label="Search workspace"
              onClick={() => {
                search('')
                open('search')
              }}
            >
              <Search />
              <span>Search people…</span>
              <kbd>⌘ K</kbd>
            </button>
            <div className="line">
              <button className="line sandbox" onClick={() => open('role')}>
                <FlaskConical />
                <span>Demo</span>
              </button>
              <button
                className="btn assistant"
                aria-label="Ask VNORA"
                onClick={() =>
                  ask(
                    new URLSearchParams(loc.search).get('person') ||
                      new URLSearchParams(loc.search).get('id') ||
                      loc.pathname.split('/')[2],
                  )
                }
              >
                <Sparkles />
                <span>Ask VNORA</span>
              </button>
              <button className="line profile" aria-label="Switch role" onClick={() => open('role')}>
                <Avatar id={role} name={roles[role][0]} size={34} />
                <span>
                  <strong>{roles[role][0]}</strong>
                  <small>{label}</small>
                </span>
                <ChevronDown />
              </button>
            </div>
          </header>
          <main className="content">
            {(loadError || directoryError) && (
              <button className="notice" onClick={() => location.reload()}>
                {loadError || directoryError} Retry
              </button>
            )}
            {s.paused && <div className="notice">Workflow paused · Dispatch is on hold.</div>}
            {permitted ? (
              page === 'people' && !directory ? (
                directoryError ? null : (
                  <p role="status">Opening the directory…</p>
                )
              ) : (
                screens[page]
              )
            ) : (
              <Empty>
                Access denied for {label}.
                <Link className="btn" to={home}>
                  Back to workspace
                </Link>
              </Empty>
            )}
          </main>
        </div>
      </div>
      {mobile && (
        <Modal kind="drawer mobile-menu" title="Workspace" close={() => toggle(false)}>
          {navLinks}
        </Modal>
      )}
      {overlay === 'role' && (
        <Modal title="Switch demo role" close={() => open('')}>
          <small>
            Simulated services · {s.dataset} · Replay {date(s.clock)}
          </small>
          <Picker busy={busy} enter={(r) => change('demo', roles[r][2], { role: r })} />
          <button className="btn" onClick={() => change('logout', '/')}>
            <LogOut />
            Sign out
          </button>
        </Modal>
      )}
      {overlay === 'search' && (
        <Modal title="Search workspace" close={() => open('')}>
          <input
            aria-label="Search by name or ID"
            value={q}
            placeholder="Search by name or ID"
            onChange={(e) => search(e.target.value)}
          />
          {result.map((p) => (
            <Row
              key={p.id}
              icon={<Avatar {...p} />}
              title={p.name}
              sub={`${p.id} · ${p.unit}`}
              click={() => {
                open('')
                nav(role === 'hr' ? '/people/' + p.id : home)
              }}
            />
          ))}
          {!result.length && <Empty>No matching people</Empty>}
        </Modal>
      )}
      {overlay === 'launch' && <Launch id={args.id} close={() => open('')} />}
      {overlay === 'ask' && <Assistant {...args} close={() => open('')} />}
      {toast && (
        <div role="status" className="toast line">
          <span>{toast}</span>
          <button aria-label="Dismiss" onClick={() => notify('')}>
            <X />
          </button>
        </div>
      )}
    </Context.Provider>
  )
}
