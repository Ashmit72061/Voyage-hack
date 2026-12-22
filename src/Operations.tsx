import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, ChevronDown, CircleDashed, Cpu, Play, Sparkles } from 'lucide-react'
import { steps } from './Profile'
import { Avatar, Badge, Empty, PageTitle, date } from './ui'
import { api, roles, useWork, type Role, type State } from './workspace'
import './operations.css'

const lanes = [
  { title: 'Records & consent', nums: [1, 2, 3, 5, 6] },
  { title: 'Day-one setup', nums: [8, 9, 10, 11, 12] },
  { title: 'Decisions & payroll', nums: [4, 13, 7, 14] },
]

export function Workflows({ switchRole }: { switchRole: (r: Role) => void }) {
  const { state, busy } = useWork()
  const [params, setParams] = useSearchParams()
  const [openOnly, filter] = useState(false)
  const runs = state.people.filter((p) => p.started)
  const p = runs.find((x) => x.id === params.get('id')) || runs[0]
  if (!p)
    return (
      <Empty>
        No active journeys. <Link to="/onboarding">Open onboarding</Link>
      </Empty>
    )
  const rows = steps(p).map((step) => ({
    ...step,
    done: ['Approved', 'Verified', 'Skipped'].includes(step.status),
  }))
  const done = rows.filter((x) => x.done).length
  const handoffs: Partial<Record<number, Role>> = {
    2: 'joiner',
    8: 'it',
    9: p.login ? 'joiner' : 'it',
    10: 'admin',
    11: 'manager',
    14: 'finance',
    ...(state.reviewer === 'reviewer' ? { 4: 'reviewer', 13: 'reviewer' } : {}),
  }
  const destinations: Record<number, string> = {
    6: `/documents?id=${p.id}`,
    8: `/support?id=${p.id}`,
    9: `/support?id=${p.id}`,
    4: `/inbox?id=${p.id}`,
    13: `/inbox?id=${p.id}`,
    12: '/settings',
  }
  return (
    <div className="stack">
      <PageTitle
        title="Workflow board"
        sub="Follow the handoffs from offer acceptance to payroll. Expand a step to see the evidence."
      >
        <select
          className="run-select"
          aria-label="Onboarding journey"
          value={p.id}
          onChange={(e) => setParams({ id: e.target.value })}
        >
          {runs.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name} · {x.id}
            </option>
          ))}
        </select>
      </PageTitle>
      <section className="panel pad stack">
        <div className="between wrap">
          <div className="line">
            <Avatar {...p} size={46} />
            <div>
              <h2>{p.name}</h2>
              <small>
                {p.id} · Starts {date(p.start)}
              </small>
            </div>
          </div>
          <div className="line wrap">
            <Badge>{p.stage}</Badge>
            <Link className="btn" to={'/cases/' + p.id}>
              Open case <ArrowRight />
            </Link>
          </div>
        </div>
        <div className="step-progress" aria-hidden>
          {rows.map((r) => (
            <i
              key={r.num}
              className={r.done ? 'done' : r.status === 'Blocked' || r.status === 'Failed' ? 'blocked' : ''}
            />
          ))}
        </div>
        <div className="between wrap">
          <strong>{done} of 14 steps cleared or skipped</strong>
          <small>
            {p.blocker ? `${p.owner} · ${p.blocker}` : 'Day-one checks passed'} · Day 30{' '}
            {p.day30 ? 'complete' : 'scheduled'}
          </small>
        </div>
      </section>
      <div className="between wrap">
        <div className="switch">
          {['All steps', 'Open only'].map((t, i) => (
            <button key={t} aria-pressed={openOnly === !!i} onClick={() => filter(!!i)}>
              {t}
            </button>
          ))}
        </div>
        <Link className="link" to={`/cases/${p.id}?tab=History`}>
          View case history →
        </Link>
      </div>
      <div className="workflow-board" key={p.id}>
        {lanes.map((lane) => {
          const cards = lane.nums.map((n) => rows[n - 1]).filter((x) => !openOnly || !x.done)
          return (
            <section className="stack" key={lane.title}>
              <div className="between">
                <h3>{lane.title}</h3>
                <small>{cards.length}</small>
              </div>
              {cards.map((r) => {
                const role = handoffs[r.num]
                const canSwitch =
                  role &&
                  !r.done &&
                  (role !== 'manager' || p.managerId === '57899') &&
                  (role !== 'joiner' || p.id === '59729')
                return (
                  <details className="panel work-card" key={r.num}>
                    <summary>
                      <span className="line">
                        {r.done ? <CheckCircle2 className="checked" /> : <CircleDashed />}
                        <strong className="grow">{r.label}</strong>
                        <ChevronDown />
                      </span>
                      <span className="between wrap">
                        <small>{r.owner}</small>
                        <Badge>{r.status}</Badge>
                      </span>
                    </summary>
                    <div className="stack">
                      <small>Requires: {r.dependency}</small>
                      <p>{r.evidence}</p>
                      <div className="line wrap">
                        <Link className="link" to={(!r.done && destinations[r.num]) || `/cases/${p.id}`}>
                          {!r.done && [8, 9].includes(r.num)
                            ? 'Open support desk'
                            : !r.done && r.num === 6
                              ? 'Review documents'
                              : 'View details'}{' '}
                          →
                        </Link>
                        {canSwitch && (
                          <button className="btn" disabled={busy} onClick={() => switchRole(role)}>
                            Switch to {roles[role][1]}
                          </button>
                        )}
                      </div>
                    </div>
                  </details>
                )
              })}
              {!cards.length && <p>All checks cleared.</p>}
            </section>
          )
        })}
      </div>
    </div>
  )
}

const samples = [
  'I’m locked out of the company portal.',
  'Actually, I meant the paperwork, not the device.',
  'Mera password kaam nahi kar raha.',
  'Who will show me around?',
]
const tiers = [
  { id: 'small', name: 'Qwen3-0.6B', label: 'Small', purpose: 'First pass for unmatched questions' },
  {
    id: 'large',
    name: 'Qwen3-4B',
    label: 'Larger',
    purpose: 'Second pass for unclear or corrected questions',
  },
]
export function ModelLab() {
  const { state, ask } = useWork()
  const [text, edit] = useState(samples[0])
  const [results, show] = useState<State['measurements']>([])
  const [loading, wait] = useState(false)
  const [error, fail] = useState('')
  const installed = state.models.includes('small')
  const blocked = state.outage || state.paused || state.agentPaused
  function change(value: string) {
    edit(value)
    show([])
    fail('')
  }
  async function compare() {
    if (loading || !text.trim()) return
    wait(true)
    show([])
    fail('')
    try {
      const data = await api<State['measurements']>('compare', { text })
      show(data)
      if (data.length < state.models.length)
        fail('Only one model returned a valid result. Check the local runtime.')
    } catch (e) {
      fail((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <div className="stack model-lab">
      <PageTitle
        title="Model lab"
        sub="Compare local intent predictions on the same synthetic message. No case is changed."
      >
        <button
          className="btn assistant"
          onClick={() => ask('59729', text)}
          disabled={loading || !text.trim()}
        >
          <Sparkles />
          Try in Ask VNORA
        </button>
      </PageTitle>
      <section className="panel pad stack">
        <label>
          Test message
          <textarea
            rows={2}
            maxLength={500}
            disabled={loading}
            value={text}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <div className="between wrap">
          <div className="line wrap">
            {['Sign-in', 'Correction', 'Hinglish', 'Buddy'].map((label, i) => (
              <button className="btn" key={label} disabled={loading} onClick={() => change(samples[i])}>
                {label}
              </button>
            ))}
          </div>
          <button
            className="btn primary"
            onClick={compare}
            disabled={!installed || blocked || loading || !text.trim()}
          >
            <Play />
            {loading ? 'Running locally…' : state.models.length === 1 ? 'Run small model' : 'Compare models'}
          </button>
        </div>
        {(!installed || !state.models.includes('large')) && (
          <p className="notice">
            To install both models, stop the server and run <code>./start.sh --models</code> or{' '}
            <code>start.bat --models</code> (3.14 GB download).
          </p>
        )}
        {blocked && (
          <p>
            Resume the workflow and assistant in{' '}
            <Link className="link" to="/settings">
              Settings
            </Link>{' '}
            to test inference.
          </p>
        )}
        {error && (
          <p role="alert" className="notice">
            {error}
          </p>
        )}
      </section>
      <div className="model-grid" aria-live="polite">
        {tiers.map((t) => {
          const a = results.find((x) => x.tier === t.id)
          const present = state.models.includes(t.id)
          return (
            <section key={t.id} className="panel pad stack">
              <div className="between wrap">
                <span className="line">
                  <span className="glint">
                    <Cpu />
                  </span>
                  <span>
                    <small>{t.label} model</small>
                    <h2>{t.name}</h2>
                  </span>
                </span>
                <Badge tone={a ? 'good' : 'neutral'}>
                  {a ? 'Completed' : present ? (loading ? 'Running' : 'Installed') : 'Not installed'}
                </Badge>
              </div>
              <p>{t.purpose}</p>
              {a && (
                <div className="model-output">
                  <div>
                    <small>Topic</small>
                    <strong>{a.topic}</strong>
                  </div>
                  <div>
                    <small>Intent</small>
                    <strong>{a.intent}</strong>
                  </div>
                  <div>
                    <small>Elapsed</small>
                    <strong>{a.milliseconds} ms</strong>
                  </div>
                  <div>
                    <small>Total tokens</small>
                    <strong>{a.tokens}</strong>
                  </div>
                </div>
              )}
            </section>
          )
        })}
      </div>
      <section className="panel pad stack">
        <h2>Assistant activity</h2>
        <p>
          Explicit commands and protected decisions use rules. Models can select a read-only topic. VNORA
          checks case access and supplies the facts.
        </p>
        {state.measurements.length === 0 ? (
          <small>No assistant model calls this session. Lab trials are separate.</small>
        ) : (
          state.measurements
            .slice(-10)
            .reverse()
            .map((a, i) => (
              <div className="between wrap" key={i}>
                <div>
                  <strong>
                    {a.model} · {a.topic}
                  </strong>
                  <small>{a.reason}</small>
                </div>
                <small>
                  {a.milliseconds} ms · {a.tokens} tokens
                </small>
              </div>
            ))
        )}
        <small>
          Elapsed time includes model loading and queueing. Tokens include input and output. Cost is
          unmetered.
        </small>
      </section>
    </div>
  )
}
