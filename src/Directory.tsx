import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Maximize2,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { Avatar, Badge, Empty, Modal, PageTitle, date } from './ui'
import { filterStage, issue, pending, useWork, type Person } from './workspace'
import { Profile, facts } from './Profile'
import './people.css'

export function Directory({ desk = false }: { desk?: boolean }) {
  const { state, people, launch } = useWork(),
    [params, update] = useSearchParams(),
    nav = useNavigate(),
    loc = useLocation()
  const [show, filter] = useState(false)
  const source = desk ? state.people.filter(pending) : people
  const get = (k: string) => params.get(k) || ''
  const tab = get('tab') || 'All',
    grid = get('view') === 'grid',
    query = get('q')
  function change(k: string, v: string, replace = true) {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    if (k !== 'person' && k !== 'page') p.delete('page')
    if (k === 'person') p.delete('detail')
    update(p, { replace, preventScrollReset: true })
  }
  const keys = ['stage', 'service', 'manager', 'location', 'unit', 'grade', 'owner', 'site'] as const
  const options = (key: (typeof keys)[number]) =>
    [...new Set(source.map((p) => p[key]).filter(Boolean))].sort()
  const active = [...keys, 'from', 'to'].filter((k) => get(k)).length
  const tabs = desk
    ? ['All', 'Blocked', 'Review', 'Ready', 'Past start', 'Future added']
    : ['All', 'Pending', 'Active', 'Inactive']
  const filtered = source.filter(
    (p) =>
      (!query || `${p.id} ${p.name}`.toLowerCase().includes(query.trim().toLowerCase())) &&
      keys.every((k) => !get(k) || p[k] === get(k)) &&
      (!get('from') || p.start >= get('from')) &&
      (!get('to') || p.start <= get('to')),
  )
  const results = filtered.filter((p) => filterStage(p, tab, state.clock))
  const sort = get('sort')
  if (sort)
    results.sort((a, b) =>
      sort === 'name'
        ? a.name.localeCompare(b.name)
        : sort === 'latest'
          ? b.start.localeCompare(a.start)
          : a.start.localeCompare(b.start) || a.stage.localeCompare(b.stage),
    )
  const n = grid ? 12 : 10,
    last = Math.max(1, Math.ceil(results.length / n)),
    page = Math.min(last, Math.max(1, Number(get('page')) || 1))
  const pos = results.findIndex((p) => p.id === get('person')),
    person = people.find((p) => p.id === get('person'))
  function move(by: number) {
    const i = pos + by
    const p = new URLSearchParams(params)
    p.set('person', results[i].id)
    p.set('page', String(Math.floor(i / n) + 1))
    p.delete('detail')
    update(p, { replace: true })
  }
  function close() {
    const p = new URLSearchParams(params)
    p.delete('person')
    p.delete('detail')
    update(p, { replace: true, preventScrollReset: true })
  }
  const clear = () => update(grid ? { view: 'grid' } : {}, { replace: true })
  const changed = tab !== 'All' || query || active || sort
  return (
    <div className="stack">
      <PageTitle
        title={desk ? 'Onboarding desk' : 'Directory'}
        sub={`${source.length.toLocaleString('en-IN')} ${desk ? 'pending in source' : 'associates'} · ${state.dataset} · Replay ${date(state.clock)}`}
      >
        <button className="btn primary" onClick={() => launch()}>
          <Plus />
          Start onboarding
        </button>
      </PageTitle>
      <div className="panel directory">
        <div className="between wrap tabrow">
          <div className="tabs">
            {[...tabs, ...(!tabs.includes(tab) ? [tab] : [])].map((t) => (
              <button key={t} aria-pressed={t === tab} onClick={() => change('tab', t)}>
                {t}
                <span>{filtered.filter((p) => filterStage(p, t, state.clock)).length}</span>
              </button>
            ))}
          </div>
          <div className="switch">
            {[List, LayoutGrid].map((Icon, i) => (
              <button
                key={i}
                aria-label={i ? 'Grid view' : 'List view'}
                aria-pressed={grid === !!i}
                onClick={() => change('view', i ? 'grid' : '')}
              >
                <Icon />
              </button>
            ))}
          </div>
        </div>
        <div className="between wrap tools">
          <div className="query">
            <Search />
            <input
              placeholder="Search name or ID"
              aria-label="Search name or ID"
              value={query}
              onChange={(e) => change('q', e.target.value)}
            />
          </div>
          <div className="line wrap">
            {!!changed && (
              <button className="link" onClick={clear}>
                Clear filters
              </button>
            )}
            <select aria-label="Sort by" value={sort} onChange={(e) => change('sort', e.target.value)}>
              <option value="">Default order</option>
              <option value="date">Earliest start</option>
              <option value="latest">Latest start</option>
              <option value="name">Name A–Z</option>
            </select>
            <button className="btn" aria-expanded={show} onClick={() => filter(!show)}>
              <SlidersHorizontal />
              Filters {active || ''}
            </button>
          </div>
        </div>
        {show && (
          <div className="filter-fields">
            {keys.map((k) => (
              <label key={k}>
                {k[0].toUpperCase() + k.slice(1)}
                <select value={get(k)} onChange={(e) => change(k, e.target.value)}>
                  <option value="">All</option>
                  {options(k).map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ))}
            {['from', 'to'].map((k) => (
              <label key={k}>
                Start {k}
                <input type="date" value={get(k)} onChange={(e) => change(k, e.target.value)} />
              </label>
            ))}
          </div>
        )}
        {!results.length ? (
          <Empty>
            No people match these filters.
            <button className="btn" onClick={clear}>
              Clear filters
            </button>
          </Empty>
        ) : (
          <div className={grid ? 'people-grid' : 'people-list'}>
            {!grid && (
              <div className="person-row labels">
                {['Associate', 'Manager', 'Start date', 'Service', 'Journey', ''].map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
            )}
            {results.slice((page - 1) * n, page * n).map((p) => (
              <button
                key={p.id}
                className={'person-row ' + (p.stage === 'Blocked' ? 'blocked' : '')}
                onClick={() => change('person', p.id, false)}
              >
                <span className="line">
                  <Avatar {...p} />
                  <span className="grow">
                    <strong>{p.name}</strong>
                    <small>
                      #{p.id} · {p.unit}
                    </small>
                  </span>
                </span>
                <span data-label="Manager">
                  {p.manager || 'Unassigned'}
                  <small>{p.location}</small>
                </span>
                <span data-label="Start date">{date(p.start)}</span>
                <span data-label="Service">{p.service}</span>
                <span data-label="Journey">
                  <Badge>{p.stage}</Badge>
                  {desk && !p.ready && <small>{issue(p)}</small>}
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
        )}
        <div className="between pager">
          <small>
            {results.length
              ? `${(page - 1) * n + 1}–${Math.min(page * n, results.length)} of ${results.length}`
              : '0 results'}
          </small>
          <div className="line">
            <button
              className="icon"
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => change('page', String(page - 1))}
            >
              <ChevronLeft />
            </button>
            {page} / {last}
            <button
              className="icon"
              aria-label="Next page"
              disabled={page >= last}
              onClick={() => change('page', String(page + 1))}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      </div>
      {person && (
        <Modal
          title="Associate details"
          kind="quick"
          close={close}
          actions={
            <>
              <button
                className="icon"
                disabled={pos <= 0}
                onClick={() => move(-1)}
                aria-label="Previous associate"
              >
                <ChevronLeft />
              </button>
              <button
                className="icon"
                disabled={pos < 0 || pos >= results.length - 1}
                onClick={() => move(1)}
                aria-label="Next associate"
              >
                <ChevronRight />
              </button>
              <button
                className="link line"
                aria-label="Full profile"
                onClick={() =>
                  nav(`/people/${person.id}?tab=${get('detail')}`, {
                    state: { from: loc.pathname + loc.search },
                  })
                }
              >
                <Maximize2 />
                <span>Full profile</span>
              </button>
            </>
          }
        >
          <Profile key={person.id} p={person} quick />
        </Modal>
      )}
    </div>
  )
}
export function Launch({ id, close }: { id: string; close: () => void }) {
  const { state, run, busy } = useWork()
  const list = state.people.filter(pending)
  const [pid, choose] = useState(id || list.find((p) => !p.started)?.id || list[0]?.id)
  const p = list.find((p) => p.id === pid)
  if (!p) return <Empty>No pending associates</Empty>
  return (
    <Modal kind="drawer" title="Start onboarding" close={close}>
      <div className="stack">
        <label>
          Associate
          <select value={pid} onChange={(e) => choose(e.target.value)}>
            {list.map((x) => (
              <option value={x.id} key={x.id}>
                {x.name} · {x.id}
              </option>
            ))}
          </select>
        </label>
        <h2>{p.name}</h2>
        <dl className="facts">
          {facts(p).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <section className="panel pad stack">
          <h3>India onboarding · v1</h3>
          <small>
            Matched to {p.contract || 'Employee'} · {p.grade} · {p.location}
          </small>
          <p>
            HR verifies the offer. IT checks equipment and sign-in while Admin prepares the site card.{' '}
            {p.manager} owns the buddy plan.
          </p>
          <p>
            {state.reviewer === 'hr' ? 'Mira Shah' : 'Anika Roy'} reviews CTC and grade. Payroll waits for
            approved pay, notice and documents, then Dev Jain signs off.
          </p>
        </section>
        {p.accepted ? (
          <Badge>Verified offer · Replay</Badge>
        ) : (
          <>
            <div className="notice">
              {issue(p)}. Pending is not an accepted offer. Confirm the source date for this replay before
              starting.
            </div>
            <button className="btn" disabled={busy} onClick={() => run('accept', p)}>
              Confirm date & replay accepted offer
            </button>
          </>
        )}
        {p.started ? (
          <Link to={'/cases/' + p.id} className="btn primary" onClick={close}>
            Resume onboarding
          </Link>
        ) : (
          <LaunchButton p={p} close={close} />
        )}
      </div>
    </Modal>
  )
}
function LaunchButton({ p, close }: { p: Person; close: () => void }) {
  const { run, busy } = useWork(),
    nav = useNavigate()
  return (
    <button
      className="btn primary"
      disabled={!p.accepted || busy}
      onClick={async () => {
        if (await run('launch', p)) {
          close()
          nav('/cases/' + p.id)
        }
      }}
    >
      Launch journey
    </button>
  )
}
