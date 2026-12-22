import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ChevronDown, FileCheck2, ShieldCheck, Sparkles } from 'lucide-react'
import { Avatar, Badge, Empty, PageTitle, Row, date } from './ui'
import { issue, pending, useWork, type Person } from './workspace'
export function facts(p: Person) {
  return [
    ['Associate ID', p.id],
    ['Start date', date(p.start)],
    ['Manager', p.manager ? `${p.manager} · ${p.managerId}` : 'Unassigned'],
    ['Unit', p.unit],
    ['Site', p.site],
    ['Location', p.location],
    ['Contract', p.contract || 'Employee'],
    ['Grade', p.grade],
    ['HR contact', 'Mira Shah'],
  ]
}
export function steps(p: Person) {
  const verified = (b: unknown) => (b ? 'Verified' : 'Pending')
  const payroll = p.draft ? 'Verified' : 'Waiting'
  const rows = [
    ['Offer accepted', 'HR', verified(p.accepted), 'Episode match', `Accepted offer replay · OF-${p.id}`],
    [
      'Privacy notice',
      'New hire',
      verified(p.notice),
      '01 · Offer accepted',
      'Onboarding notice v1 · Acknowledgement required',
    ],
    ['Employee record', 'HR', verified(p.started), '01 · Offer accepted', `Provisional record · ${p.id}`],
    ['CTC and grade', 'Named reviewer', p.ctc, '03 · Employee record', 'Exact offer and grade · Human only'],
    [
      'Policy checks',
      'HR',
      verified(p.accepted && p.managerId),
      '03 · Employee record',
      'India employee template v1 · Identity and reporting checks',
    ],
    [
      'Document review',
      'New hire',
      p.document === 'Missing' ? 'Pending' : p.document,
      '05 · Policy checks',
      'Structured sample · Local validation',
    ],
    [
      'Payroll draft',
      'Finance',
      payroll,
      '02, 04–06 · Notice, approval and verified documents',
      p.draft || 'No payroll draft yet',
    ],
    [
      'Equipment',
      'IT',
      p.asset === 'Unknown' ? 'Unknown' : verified(p.asset),
      '03 · Employee record',
      p.asset === 'Unknown' ? 'Request timed out. Reconcile before retrying.' : `Asset receipt · ${p.asset}`,
    ],
    [
      'Email and directory',
      'IT support',
      p.confirmed ? 'Verified' : p.login ? 'Reported' : p.ticket ? 'Requested' : 'Blocked',
      '03 · Employee record',
      p.login
        ? 'IT verified · ' + (p.confirmed ? 'Acknowledged' : 'Waiting for joiner')
        : p.ticket
          ? `${p.ticket} · IT is investigating`
          : 'Email exists. Activation unverified.',
    ],
    [
      'Access card',
      'Admin',
      verified(p.card),
      'Site confirmed',
      p.card ? `Card issued · ${p.site}` : 'Waiting for site admin',
    ],
    [
      'Buddy and plan',
      p.manager,
      verified(p.buddy && p.goals?.every(Boolean)),
      'Manager confirmed',
      p.buddy || 'Manager to select a buddy and set goals',
    ],
    ['Welcome', 'HR', p.welcome ? 'Verified' : 'Scheduled', 'Day 1 timer', `Start · ${date(p.start)}`],
    [
      'Policy exception',
      'Named reviewer',
      p.exception,
      'Only when triggered',
      p.exception === 'Skipped' ? 'No exception raised' : 'Human resolution required',
    ],
    ['Payroll sign-off', 'Finance', p.payroll, '07 · Validated draft', 'Dev Jain · Human only'],
  ]
  return rows.map(([label, owner, status, dependency, evidence], i) => ({
    label,
    owner,
    status: status || 'Unknown',
    dependency,
    evidence,
    num: i + 1,
  }))
}
export function Timeline({ p }: { p: Person }) {
  return (
    <div className="timeline">
      {p.events.map((e, i) => (
        <details key={e.ref || i}>
          <summary>
            <strong>{e.detail}</strong>
            <small>
              {date(e.at)} · {e.actor} · {e.action}
            </small>
          </summary>
          <p>
            Step {e.step} · Rule v{e.policy} · {e.ref || 'Seeded replay'} · Local simulation ·
            Cost not measured
          </p>
        </details>
      ))}
      {p.exit && <Row title="Service ended" sub={date(p.exit)} />}
      <Row
        title={`Source snapshot · ${p.service}`}
        sub={`4 Dec 2026, 22:29 · Record added ${date(p.added)}`}
      />
    </div>
  )
}
export function Support({ p }: { p: Person }) {
  const { run, busy } = useWork(),
    [confirm, set] = useState(false)
  return (
    <div className="line wrap support">
      {p.asset === 'Unknown' && (
        <button className="btn primary" disabled={busy} onClick={() => run('reconcile', p)}>
          Check allocation status
        </button>
      )}
      {p.ticket && (
        <p>
          {p.ticket} · {p.login ? 'Resolved' : 'IT is investigating'} {p.update}
        </p>
      )}
      {!p.ticket &&
        !p.login &&
        (confirm ? (
          <div className="panel pad stack">
            <p>Send to IT support: #{p.id} cannot sign in. No new equipment requested.</p>
            <div className="line">
              <button className="btn primary" disabled={busy} onClick={() => run('ticket', p)}>
                Confirm ticket
              </button>
              <button className="btn" onClick={() => set(false)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button className="btn" onClick={() => set(true)}>
            Create sign-in ticket
          </button>
        ))}
    </div>
  )
}
export function Declaration({ p }: { p: Person }) {
  const { run, busy } = useWork(),
    [value, set] = useState('valid')
  return (
    <div className="stack">
      <div className="between wrap">
        <h3>Employment declaration</h3>
        <Badge>{p.document || 'Missing'}</Badge>
      </div>
      <article className="sample-doc">
        <FileCheck2 />
        <small>SYNTHETIC DOCUMENT · v1</small>
        <h2>Declaration of work location</h2>
        <p>
          Associate: {p.name} · {p.id}
        </p>
        <p>Work location: {value === 'valid' ? p.site : 'Missing'}</p>
        <p>Purpose: confirm site access during onboarding.</p>
      </article>
      {p.started && !p.completedAt && (
        <>
          <label>
            Sample for validation
            <select value={value} onChange={(e) => set(e.target.value)}>
              <option value="valid">Complete declaration</option>
              <option value="invalid">Missing work location</option>
            </select>
          </label>
          {p.document === 'Failed' && (
            <div className="notice">Work location missing. Select a complete declaration to retry.</div>
          )}
          <button className="btn primary" disabled={busy} onClick={() => run('document', p, value)}>
            {p.document === 'Failed' ? 'Retry validation' : 'Validate sample'}
          </button>
        </>
      )}
    </div>
  )
}
export function Profile({ p, quick = false }: { p: Person; quick?: boolean }) {
  const { state: s, ask, launch, run, busy } = useWork(),
    loc = useLocation()
  const [details, showDetails] = useState(false)
  const [params, update] = useSearchParams(),
    [field, set] = useState('start')
  const key = quick ? 'detail' : 'tab'
  const tabs = p.started
    ? ['Journey', 'Documents', 'Tasks & assets', 'History', 'Decisions']
    : ['Record', 'History']
  const active = tabs.includes(params.get(key) || '') ? params.get(key) : tabs[0]
  const switchTab = (t: string) => {
    const next = new URLSearchParams(params)
    next.set(key, t)
    update(next, { replace: true, preventScrollReset: true })
  }
  return (
    <div className={'profile-body ' + (quick ? '' : 'panel')}>
      <aside className="identity">
        <div className="line">
          <Avatar {...p} size={48} />
          <div>
            <h2>{p.name}</h2>
            <small>
              #{p.id} · {p.service}
            </small>
          </div>
        </div>
        <p>{p.title || p.unit}</p>
        <div className="line wrap">
          {p.started && !loc.pathname.startsWith('/cases/') && (
            <Link className="btn primary" to={'/cases/' + p.id}>
              Open case
            </Link>
          )}
          {!p.started && pending(p) && (
            <button className="btn primary" onClick={() => launch(p.id)}>
              Start onboarding
            </button>
          )}
          <button className="btn" onClick={() => ask(p.id)}>
            <Sparkles />
            Ask VNORA
          </button>
        </div>
        <button className="link show-details" aria-expanded={details} onClick={() => showDetails(!details)}>
          {details ? 'Hide details' : 'Profile details'}
          <ChevronDown />
        </button>
        <dl className={'facts ' + (details ? 'open' : '')}>
          {[...facts(p), ['Work email', p.email || 'Unknown'], ['Activation', p.activation || 'Unknown']].map(
            ([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ),
          )}
        </dl>
        <small>HR access · Onboarding only · Source fields are read-only.</small>
      </aside>
      <div className="profile-work">
        <div className="tabs">
          {tabs.map((t) => (
            <button key={t} aria-pressed={t === active} onClick={() => switchTab(t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="stack pad">
          {active === 'Journey' && (
            <>
              <div className="case-summary">
                <div className="between wrap">
                  <h2>{p.ready ? 'Ready for day one' : issue(p)}</h2>
                  <Badge>{p.stage}</Badge>
                </div>
                <p>
                  {p.owner || 'Day-one checks verified'} · {date(p.start)} · Replay {date(s.clock)}
                </p>
                <div className="line wrap">
                  <small>Payroll: {p.payroll}</small>
                  <small>Day 30: {p.day30 ? 'Complete' : 'Scheduled'}</small>
                  <small>Template v1</small>
                </div>
              </div>
              {p.added > '2026-12-04' && (
                <div className="notice">
                  Added {date(p.added)}, after the source snapshot. This journey uses a separate replay.
                </div>
              )}
              <Support p={p} />
              <div className="steps">
                {steps(p).map(({ num, label, status, owner, dependency, evidence }) => {
                  const attempts = p.events.filter((e) => e.step === num)
                  const heading = (
                    {
                      1: 'Preboarding',
                      4: 'Pay and compliance',
                      8: 'Equipment and access',
                      11: 'First day',
                      13: 'Exceptions and sign-off',
                    } as Record<number, string>
                  )[num]
                  return (
                    <div key={num}>
                      {heading && <h3 className="group-title">{heading}</h3>}
                      <details>
                        <summary>
                          <span className="num">{String(num).padStart(2, '0')}</span>
                          <span className="grow">
                            <strong>{label}</strong>
                            <small>{owner}</small>
                          </span>
                          <Badge>{status}</Badge>
                          <ChevronDown />
                        </summary>
                        <div className="step-detail">
                          <p>{evidence}</p>
                          <small>
                            Requires: {dependency} · Target {date(p.start)} at 09:00 IST
                          </small>
                          <small>{attempts.length} recorded events · Cost not measured</small>
                          {attempts.map((e, i) => (
                            <small key={i}>
                              {date(e.at)} · {e.actor} · {e.detail}
                            </small>
                          ))}
                          {[4, 13, 14].includes(num) && (
                            <Link className="link" to={'/inbox?id=' + p.id}>
                              View decisions
                            </Link>
                          )}
                          {num === 6 && (
                            <button className="link" onClick={() => switchTab('Documents')}>
                              Review sample
                            </button>
                          )}
                          {num === 8 && p.asset !== 'Unknown' && p.id === '59729' && (
                            <button className="link" onClick={() => run('fault', p)}>
                              Replay lost response
                            </button>
                          )}
                        </div>
                      </details>
                    </div>
                  )
                })}
              </div>
            </>
          )}
          {active === 'Record' && (
            <>
              <h2>{pending(p) ? issue(p) : 'Source record'}</h2>
              <p>
                {p.service} · No onboarding journey linked. The source status alone does not start a workflow.
              </p>
              <Timeline p={p} />
            </>
          )}
          {active === 'Documents' && <Declaration p={p} />}
          {active === 'History' && (
            <>
              <h3>Case history · {p.id}</h3>
              <Timeline p={p} />
            </>
          )}
          {active === 'Decisions' && (
            <>
              <Row
                title="CTC and grade"
                sub={s.reviewer === 'hr' ? 'Mira Shah' : 'Anika Roy'}
                end={<Badge>{p.ctc!}</Badge>}
              />
              <Row title="Policy exception" end={<Badge>{p.exception!}</Badge>} />
              <Row title="Payroll sign-off" sub="Dev Jain" end={<Badge>{p.payroll!}</Badge>} />
              <Link className="btn primary" to={'/inbox?id=' + p.id}>
                <ShieldCheck />
                Review decisions
              </Link>
              {!p.completedAt && (
                <details>
                  <summary>Replay a revised offer</summary>
                  <p>Change the synthetic offer and invalidate any earlier CTC and payroll decisions.</p>
                  <button className="btn" disabled={busy} onClick={() => run('revise', p)}>
                    Revise offer & request review
                  </button>
                </details>
              )}
            </>
          )}
          {active === 'Tasks & assets' && (
            <>
              <Row title="Laptop" sub={p.asset} />
              <Row title="Sign-in" sub={p.login ? 'Verified' : 'Unverified'} />
              <Support p={p} />
              <Row title="Manager plan" sub={p.buddy || 'Awaiting buddy assignment'} />
              {p.goals?.map(
                (v, i) =>
                  v && (
                    <p key={i}>
                      Day {(i + 1) * 30} · {v}
                    </p>
                  ),
              )}
              {!p.completedAt && (
                <button
                  className="btn"
                  disabled={busy || p.reminder === s.clock}
                  onClick={() => run('remind', p)}
                >
                  {p.reminder === s.clock ? 'Reminder recorded' : 'Send demo reminder'}
                </button>
              )}
            </>
          )}
          {(active === 'Record' || active === 'Tasks & assets') && pending(p) && (
            <>
              <label>
                Request source correction
                <select value={field} onChange={(e) => set(e.target.value)}>
                  {['start', 'name', 'manager', 'email', 'site', 'location', 'grade'].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <button className="btn" onClick={() => run('correct', p, field)}>
                Request correction
              </button>
              {p.correction && <small>Open correction · {p.correction}</small>}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
export function FullProfile({ id, monitor = false }: { id: string; monitor?: boolean }) {
  const { people } = useWork(),
    p = people.find((x) => x.id === id),
    loc = useLocation(),
    nav = useNavigate()
  if (!p)
    return (
      <Empty>
        Record unavailable.
        <Link className="link" to="/people">
          Directory
        </Link>
      </Empty>
    )
  return (
    <div className="stack">
      <button
        className="line link"
        onClick={() => (loc.state?.from ? nav(-1) : nav(monitor ? '/onboarding' : '/people'))}
      >
        <ArrowLeft />
        {loc.state?.from ? 'Back to results' : monitor ? 'Onboarding' : 'Directory'}
      </button>
      <PageTitle
        title={monitor ? 'Case monitor' : 'Full profile'}
        sub={monitor ? `Episode ${p.id} · Revision ${p.version} · Simulation` : undefined}
      >
        {monitor && (
          <Link className="btn" to={'/people/' + id}>
            Full profile
          </Link>
        )}
      </PageTitle>
      <Profile key={id} p={p} />
    </div>
  )
}
