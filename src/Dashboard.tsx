import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CircleAlert,
  CircleCheck,
  ClipboardCheck,
  Kanban,
  Plus,
  Sparkles,
} from 'lucide-react'
import { Avatar, Badge, PageTitle, Row, date } from './ui'
import { filterStage, issue, pending, useWork } from './workspace'
export function Dashboard() {
  const { state: s, ask, launch } = useWork(),
    nav = useNavigate()
  const queue = s.people.filter(pending)
  const all = s.people.filter((p) => p.started && pending(p))
  const categories = ['Ready', 'Blocked', 'In progress', 'Not started']
  const counts = categories.map((c) => queue.filter((p) => filterStage(p, c, s.clock)).length)
  const primary = queue.filter((p) => !p.ready)
  const colors = ['#7354ef', '#f37e83', '#efa844', '#dcd9ec']
  let at = 0
  const chart = counts
    .map((n, i) => `${colors[i]} ${at}% ${(at += (n * 100) / (queue.length || 1))}%`)
    .join(',')
  return (
    <div className="stack">
      <PageTitle
        title="Onboarding overview"
        sub={`Replay · ${date(s.clock)}  /  ${queue.length} pending in the source snapshot`}
      >
        <div className="line wrap">
          <Link className="btn" to="/workflows">
            <Kanban />
            View workflows
          </Link>
          <button className="btn primary" onClick={() => launch()}>
            <Plus />
            Start onboarding
          </button>
        </div>
      </PageTitle>
      <div className="metrics">
        {[CalendarDays, CircleAlert, ClipboardCheck, CircleCheck].map((Icon, i) => {
          const tab = ['Upcoming', 'Blocked', 'Review', 'Ready'][i]
          const n = queue.filter((p) => filterStage(p, tab, s.clock)).length
          return (
            <Link className={'panel metric m' + i} key={tab} to={'/onboarding?tab=' + tab}>
              <div className="between">
                <span className="line">
                  <Icon />
                  {['Upcoming starts', 'Blocked', 'Waiting for review', 'Day-one ready'][i]}
                </span>
                <ArrowUpRight />
              </div>
              <div className="between">
                <b>{n}</b>
                <span className="ticks" aria-hidden>
                  {queue.map((p) => (
                    <i key={p.id} className={filterStage(p, tab, s.clock) ? 'on' : ''} />
                  ))}
                </span>
              </div>
              <small>
                {['Next 30 days', 'Needs intervention', 'Human decisions', 'Verified in replay'][i]}
              </small>
            </Link>
          )
        })}
      </div>
      <div className="dashboard-grid">
        <div className="stack">
          <section className="panel pad">
            <div className="between">
              <h2>Priority queue</h2>
              <Link className="link line" to="/onboarding">
                View all <ArrowRight />
              </Link>
            </div>
            <div className="queue-head">
              <span>New hire</span>
              <span>Next action</span>
              <span>Stage</span>
            </div>
            {primary.map((p) => (
              <button className="queue" key={p.id} onClick={() => nav('/onboarding?person=' + p.id)}>
                <span className="line">
                  <Avatar {...p} />
                  <span>
                    <strong>{p.name}</strong>
                    <small>{date(p.start)}</small>
                  </span>
                </span>
                <span>
                  {issue(p)}
                  <small>{p.owner}</small>
                </span>
                <Badge>{p.stage}</Badge>
              </button>
            ))}
            {!primary.length && <p>All pending hires are ready.</p>}
          </section>
          <section className="panel pad">
            <h2>Recent activity</h2>
            {s.people
              .flatMap((p) => p.events.map((e) => ({ p, e })))
              .sort((a, b) => b.e.at.localeCompare(a.e.at))
              .slice(0, 5)
              .map(({ p, e }, i) => (
                <Row
                  title={e.detail}
                  sub={`${p.name} · ${e.actor} · ${date(e.at)}`}
                  key={i}
                  click={() => nav(`/cases/${p.id}?tab=History`)}
                />
              ))}
          </section>
        </div>
        <div className="stack">
          <section className="panel pad">
            <h2>Day-one readiness</h2>
            <div className="donut" style={{ background: `conic-gradient(from -75deg, ${chart})` }}>
              <div>
                <b>
                  {counts[0]}/{queue.length}
                </b>
                <small>Ready</small>
              </div>
            </div>
            {categories.map((c, i) => (
              <Link className="between legend" key={c} to={'/onboarding?tab=' + encodeURIComponent(c)}>
                <span className="line">
                  <i style={{ background: colors[i] }} />
                  {c}
                </span>
                <strong>{counts[i]}</strong>
              </Link>
            ))}
            <small>{all.length} journeys started · Pending cohort</small>
          </section>
          <section className="panel hint">
            <div className="line">
              <span className="glint">
                <Sparkles />
              </span>
              <strong>Ask VNORA</strong>
            </div>
            <h3>What’s holding up day one?</h3>
            <p>Check a receipt or follow up with IT.</p>
            <button className="btn" onClick={() => ask()}>
              Ask a question <ArrowRight />
            </button>
          </section>
        </div>
      </div>
    </div>
  )
}
