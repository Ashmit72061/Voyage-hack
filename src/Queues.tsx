import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, Search } from 'lucide-react'
import { Avatar, Badge, Empty, Modal, PageTitle, date } from './ui'
import { Declaration, Support } from './Profile'
import { useWork, type Person } from './workspace'
import './queues.css'

type Mode = 'documents' | 'support'
const fields = ['name', 'start', 'email', 'manager', 'location', 'site', 'grade']
function status(p: Person, mode: Mode) {
  if (mode === 'documents') return p.document || 'Missing'
  if (p.ticket) return p.login ? 'Resolved' : 'IT investigating'
  if (p.asset === 'Unknown' || !p.asset) return 'Allocation unknown'
  return p.login ? 'Sign-in verified' : 'No ticket'
}
function Queue({ mode }: { mode: Mode }) {
  const { state, busy, run } = useWork()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const [field, setField] = useState('site')
  const [context, setContext] = useState('VPN')
  const [confirmation, setConfirmation] = useState<{ p: Person; value: string } | null>(null)
  if (state.role !== 'hr') return <Empty>This queue is available to HR only.</Empty>
  const people = state.people.filter((p) => p.started)
  const id = params.get('id')
  const filtered = people.filter((p) => {
    const term = search.trim().toLowerCase()
    if (term && !`${p.name} ${p.id} ${p.unit} ${p.site}`.toLowerCase().includes(term)) return false
    if (filter === 'All') return true
    if (mode === 'documents') return (p.document || 'Missing') === filter
    if (filter === 'Open ticket') return !!p.ticket && !p.login
    if (filter === 'Allocation unknown') return !p.asset || p.asset === 'Unknown'
    if (filter === 'No ticket') return !p.ticket && !p.login
    return !!p.ticket && !!p.login
  })
  const selected =
    filtered.find((p) => p.id === id) ?? (id && !search && filter === 'All' ? undefined : filtered[0])
  const choose = (p: Person) => {
    const next = new URLSearchParams(params)
    next.set('id', p.id)
    setParams(next, { replace: true, preventScrollReset: true })
    setField('site')
    setContext('VPN')
  }
  const options =
    mode === 'documents'
      ? ['All', 'Missing', 'Failed', 'Verified']
      : ['All', 'Allocation unknown', 'Open ticket', 'No ticket', 'Resolved']
  const events =
    selected?.events.filter((e) =>
      mode === 'documents' ? e.step === 6 || e.action === 'correct' : e.step === 8 || e.step === 9,
    ) || []
  return (
    <div className="stack queue-page">
      <PageTitle
        title={mode === 'documents' ? 'Document verification' : 'Support desk'}
        sub={
          mode === 'documents'
            ? 'Review synthetic declarations across started journeys.'
            : 'Equipment and sign-in support · Local simulation.'
        }
      />
      <div className="queue-layout">
        <section className="panel queue-list-panel">
          <div className="queue-list-head">
            <div className="between wrap">
              <div>
                <h2>{mode === 'documents' ? 'Verification queue' : 'Support cases'}</h2>
                <small>
                  {filtered.length} of {people.length} started journeys
                </small>
              </div>
              <span className="queue-count">{filtered.length}</span>
            </div>
            <label className="queue-search">
              <span>Search cases</span>
              <div>
                <Search />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name, ID, unit or site"
                />
              </div>
            </label>
            <label>
              Filter status
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                {options.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="queue-rows">
            {filtered.length ? (
              filtered.map((p) => (
                <button
                  key={p.id}
                  className={'queue-person ' + (p.id === selected?.id ? 'selected' : '')}
                  aria-pressed={p.id === selected?.id}
                  onClick={() => choose(p)}
                >
                  <Avatar id={p.id} name={p.name} size={38} />
                  <span className="grow">
                    <strong>{p.name}</strong>
                    <small>
                      {p.id} · Starts {date(p.start)}
                    </small>
                    <small>{p.unit}</small>
                  </span>
                  <Badge>{status(p, mode)}</Badge>
                </button>
              ))
            ) : (
              <Empty>No cases match your search and filter.</Empty>
            )}
          </div>
        </section>
        <section
          className="panel queue-detail"
          aria-label={mode === 'documents' ? 'Document work area' : 'Support work area'}
        >
          {!selected ? (
            <Empty>
              {people.length ? 'Select a matching case to review it here.' : 'No started journeys yet.'}
            </Empty>
          ) : (
            <>
              <div className="queue-detail-head">
                <div className="line wrap">
                  <Avatar id={selected.id} name={selected.name} size={48} />
                  <div className="grow">
                    <h2>{selected.name}</h2>
                    <small>
                      {selected.id} · {selected.unit}
                    </small>
                  </div>
                  <Badge>{status(selected, mode)}</Badge>
                </div>
                <div className="queue-meta">
                  <span>
                    Start <strong>{date(selected.start)}</strong>
                  </span>
                  <span>
                    Journey started <strong>{date(selected.startedAt)}</strong>
                  </span>
                  <span>
                    Site <strong>{selected.site}</strong>
                  </span>
                </div>
                <Link className="link line" to={'/cases/' + selected.id}>
                  Open case <ArrowUpRight />
                </Link>
              </div>
              {mode === 'documents' ? (
                <div className="queue-work">
                  <Declaration key={selected.id} p={selected} />
                  <div className="queue-divider" />
                  <h3>Request a source correction</h3>
                  <p>Request review of one field. The original source remains unchanged.</p>
                  <div className="queue-form">
                    <label>
                      Field to review
                      <select
                        value={field}
                        onChange={(e) => setField(e.target.value)}
                        disabled={!!selected.completedAt}
                      >
                        {fields.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      className="btn"
                      disabled={busy || !!selected.completedAt}
                      onClick={() => run('correct', selected, field)}
                    >
                      Request correction
                    </button>
                  </div>
                  {selected.correction && <small>Current correction request: {selected.correction}</small>}
                </div>
              ) : (
                <div className="queue-work">
                  <span className="queue-kicker">EQUIPMENT & ACCESS</span>
                  <h3>Support overview</h3>
                  <p>
                    Check existing records before creating any request. An email address does not confirm
                    sign-in.
                  </p>
                  <div className="queue-facts">
                    <div>
                      <small>Equipment</small>
                      <strong>
                        {selected.asset === 'Unknown'
                          ? 'Awaiting reconciliation'
                          : selected.asset || 'No receipt'}
                      </strong>
                    </div>
                    <div>
                      <small>Sign-in</small>
                      <strong>{selected.login ? 'Verified' : 'Not verified'}</strong>
                    </div>
                    <div>
                      <small>Ticket</small>
                      <strong>{selected.ticket || 'Not opened'}</strong>
                    </div>
                    <div>
                      <small>Last update</small>
                      <strong>{selected.update || 'None'}</strong>
                    </div>
                  </div>
                  {selected.completedAt ? (
                    <p>Completed replay · this case is read-only.</p>
                  ) : (
                    <Support key={selected.id} p={selected} />
                  )}
                  {selected.ticket && !selected.login && !selected.completedAt && (
                    <>
                      <div className="queue-divider" />
                      <h3>Add ticket context</h3>
                      <p>Keep {selected.ticket} open and add a fixed support topic.</p>
                      <div className="queue-form">
                        <label>
                          Update topic
                          <select value={context} onChange={(e) => setContext(e.target.value)}>
                            <option>VPN</option>
                            <option>Sign-in</option>
                          </select>
                        </label>
                        <button
                          className="btn"
                          disabled={busy}
                          onClick={() => setConfirmation({ p: { ...selected }, value: context })}
                        >
                          Review update
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
              <div className="queue-history">
                <h3>{mode === 'documents' ? 'Document activity' : 'Equipment & sign-in activity'}</h3>
                {events.length ? (
                  events.map((e, i) => (
                    <div className="queue-event" key={e.ref || i}>
                      <span className="queue-dot" />
                      <div>
                        <strong>{e.detail}</strong>
                        <small>
                          {date(e.at)} · {e.actor} · {e.action}
                        </small>
                      </div>
                    </div>
                  ))
                ) : (
                  <p>No matching activity recorded for this case.</p>
                )}
                <Link className="link" to={'/cases/' + selected.id + '?tab=History'}>
                  View case history
                </Link>
              </div>
            </>
          )}
        </section>
      </div>
      {confirmation && (
        <Modal title="Confirm ticket update" close={() => setConfirmation(null)}>
          <div className="queue-modal">
            <p>
              Add <strong>{confirmation.value}</strong> context to <strong>{confirmation.p.ticket}</strong>{' '}
              for {confirmation.p.name} · {confirmation.p.id}. The ticket remains open; no new ticket or
              equipment request is created.
            </p>
            <small>Case version {confirmation.p.version} · Simulated support</small>
            <div className="queue-actions">
              <button className="btn" onClick={() => setConfirmation(null)}>
                Cancel
              </button>
              <button
                className="btn primary"
                disabled={busy}
                onClick={async () => {
                  if (await run('update', confirmation.p, confirmation.value)) setConfirmation(null)
                }}
              >
                Confirm update
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
export function Documents() {
  return <Queue mode="documents" />
}
export function SupportDesk() {
  return <Queue mode="support" />
}
