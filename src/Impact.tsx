import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Download } from 'lucide-react'
import { steps, Timeline } from './Profile'
import { Avatar, Badge, Empty, PageTitle, date } from './ui'
import { pending, useWork, type Person } from './workspace'

const day = 86400000
const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : 'Not measured')
function ledger(p: Person) {
  return steps(p).map((step) => {
    const events = p.events.filter((e) => e.step === step.num)
    const done = ['Approved', 'Verified', 'Declined'].includes(step.status)
    const human =
      [1, 2, 4, 9, 10, 11, 13, 14].includes(step.num) ||
      events.some((e) =>
        ['document', 'goals', 'buddy', 'resolve', 'confirm', 'card', 'reconcile', 'launch'].includes(
          e.action,
        ),
      )
    return { ...step, done, auto: done && !human, attempts: events.length }
  })
}
export function Impact() {
  const { state: s } = useWork()
  const [group, setGroup] = useState('All runs'),
    [selected, choose] = useState('59729')
  const runs = s.people.filter(
    (p) => p.started && (group === 'All runs' || pending(p) === (group === 'Pending cohort')),
  )
  const completed = runs.filter((p) => p.completedAt),
    blocked = runs.filter((p) => p.stage === 'Blocked')
  const durations = completed
    .map((p) => (Date.parse(p.completedAt!) - Date.parse(p.startedAt)) / day)
    .sort((a, b) => a - b)
  const quantile = (q: number) =>
    durations.length ? `${durations[Math.ceil(q * durations.length) - 1]} days` : 'No completed runs'
  const rows = runs.flatMap(ledger),
    terminal = rows.filter((x) => x.done),
    zero = terminal.filter((x) => x.auto).length
  const skipped = rows.filter((x) => x.status === 'Skipped').length
  const escalated = runs.filter((p) => p.exception !== 'Skipped').length
  const p = runs.find((p) => p.id === selected) || runs[0]
  const trace = {
    dataset: s.dataset,
    mode: 'Local simulation',
    workflow: 'India v1',
    cohort: group,
    asOf: s.clock,
    runs: runs.map((x, i) => ({
      run: 'Run ' + (i + 1),
      start: x.startedAt,
      finish: x.completedAt,
      stages: ledger(x).map(({ num, status, attempts, auto }) => ({ num, status, attempts, auto })),
      events: x.events.map(({ at, action, step, policy, ref }) => ({ at, action, step, policy, ref })),
    })),
  }
  return (
    <div className="stack">
      <PageTitle
        title="Impact & runs"
        sub={`${s.dataset} · India v1 · Through ${date(s.clock)}`}
      >
        <a
          className="btn"
          download="vnora-trace.json"
          href={'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(trace, null, 2))}
        >
          <Download />
          Export redacted trace
        </a>
      </PageTitle>
      <div className="switch">
        {['All runs', 'Pending cohort', 'Historical replay'].map((g) => (
          <button key={g} aria-pressed={g === group} onClick={() => setGroup(g)}>
            {g}
          </button>
        ))}
      </div>
      <div className="metrics">
        {[
          ['Started', runs.length, 'Replay runs'],
          ['Completed', completed.length, 'Through Day 30'],
          ['Blocked', blocked.length, 'Open blockers'],
          ['Unexpected escalations', pct(escalated, runs.length), `${escalated} of ${runs.length} starts`],
        ].map(([label, n, sub], i) => (
          <div key={label} className={'panel metric m' + i}>
            <strong>{label}</strong>
            <b>{n}</b>
            <small>{sub}</small>
          </div>
        ))}
      </div>
      <div className="impact-grid">
        <section className="panel pad stack">
          <h2>Step automation</h2>
          <div className="between wrap">
            <strong>
              {zero} of {terminal.length} terminal steps
            </strong>
            <h2 className="violet">{pct(zero, terminal.length)}</h2>
          </div>
          <div className="bar-chart">
            <div style={{ width: pct(zero, terminal.length) }} />
          </div>
          <p>
            {rows.length - terminal.length - skipped} open · {skipped} skipped · {rows.length} planned
          </p>
          <small>
            Verified code steps without recorded human work ÷ applicable terminal steps. Simulated reviews
            count as human work.
          </small>
        </section>
        <section className="panel pad stack">
          <h2>Cycle time</h2>
          <div className="between">
            Median (p50)<strong>{quantile(0.5)}</strong>
          </div>
          <div className="between">
            p90<strong>{quantile(0.9)}</strong>
          </div>
          <small>
            Replay days from start to closure. Timers: Day 1 and Day 30. Active processing and human wait time
            are not measured.
          </small>
        </section>
        <section className="panel pad stack">
          <h2>INR per completion</h2>
          <h3>{completed.length ? 'Not measured' : 'No completed runs'}</h3>
          <p>Variable spend and fixed hosting are unmetered. No paid inference.</p>
          <Link className="link" to="/models">Inspect local inference →</Link>
        </section>
      </div>
      <div className="impact-detail">
        <section className="panel pad">
          <h2>Run explorer</h2>
          {runs.map((x) => (
            <button className="data-row" aria-pressed={x === p} key={x.id} onClick={() => choose(x.id)}>
              <Avatar {...x} />
              <span className="grow">
                <strong>{x.name}</strong>
                <small>
                  R-{x.id} · {date(x.startedAt)}
                </small>
              </span>
              <Badge>{x.stage}</Badge>
            </button>
          ))}
        </section>
        {p ? (
          <section className="panel pad stack">
            <div className="between wrap">
              <h2>R-{p.id} · Trace</h2>
              <Link className="link line" to={'/cases/' + p.id}>
                Open case <ArrowUpRight />
              </Link>
            </div>
            <Timeline p={p} />
            <details>
              <summary>Step evidence and automation</summary>
              {ledger(p).map((x) => (
                <div className="data-row" key={x.num}>
                  <span className="grow">
                    <strong>{x.label}</strong>
                    <small>
                      {x.attempts} recorded events ·{' '}
                      {x.done ? (x.auto ? 'Automated' : 'Human touch') : x.status}
                    </small>
                  </span>
                  <Badge>{x.status}</Badge>
                </div>
              ))}
            </details>
          </section>
        ) : (
          <Empty>No started runs</Empty>
        )}
      </div>
    </div>
  )
}
