import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, ClipboardCheck, Laptop, ShieldCheck, Users } from 'lucide-react'
import { Avatar, Badge, Empty, Modal, PageTitle, date } from './ui'
import { useWork, type Person } from './workspace'
import './roles.css'

type Command = { person: Person; action: string; value: string; title: string; description: string }
function Confirm({ command, close }: { command: Command; close: () => void }) {
  const { run, busy } = useWork()
  return (
    <Modal title={command.title} close={close}>
      <div className="role-stack">
        <p>{command.description}</p>
        <div className="role-evidence">
          <strong>
            {command.person.name} · {command.person.id}
          </strong>
          <small>Case version {command.person.version} · This is a simulated action.</small>
        </div>
        <div className="role-actions">
          <button className="btn" onClick={close}>
            Cancel
          </button>
          <button
            className="btn primary"
            disabled={busy}
            onClick={async () => {
              if (await run(command.action, command.person, command.value)) close()
            }}
          >
            Confirm action
          </button>
        </div>
      </div>
    </Modal>
  )
}
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="role-stat">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  )
}
function Section({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="panel pad role-section">
      <div className="role-section-head">
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {children}
    </section>
  )
}
function Identity({ p }: { p: Person }) {
  return (
    <div className="line">
      <Avatar id={p.id} name={p.name} />
      <span className="grow">
        <strong>{p.name}</strong>
        <small>
          {p.id} · {p.unit}
        </small>
      </span>
      <Badge>{p.stage}</Badge>
    </div>
  )
}
function Button({
  children,
  onClick,
  disabled = false,
}: {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button className="btn" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  )
}
function Readiness({ p, showTicket = false }: { p: Person; showTicket?: boolean }) {
  return (
    <div className="role-readiness" aria-label="Readiness summary">
      {p.asset !== undefined && (
        <Stat
          label="Equipment"
          value={
            !p.asset
              ? 'No receipt'
              : p.asset === 'Unknown'
                ? 'Verifying allocation'
                : `Allocated · ${p.asset}`
          }
        />
      )}
      {p.login !== undefined && <Stat label="Sign-in" value={p.login ? 'Verified' : 'Not verified'} />}
      {p.card !== undefined && <Stat label="Site card" value={p.card ? 'Issued' : 'Not issued'} />}
      {showTicket && p.ticket !== undefined && (
        <Stat
          label="IT support"
          value={p.ticket ? `${p.ticket} · ${p.login ? 'Recovery verified' : 'Investigating'}` : 'No ticket'}
        />
      )}
    </div>
  )
}

export function InboxView() {
  const { state, people, busy, run } = useWork()
  const [params] = useSearchParams()
  const [tab, setTab] = useState('My decisions')
  const [selection, setSelection] = useState<{
    person: Person
    action: 'ctc' | 'exception' | 'payroll'
  } | null>(() => {
    const p = people.find((x) => x.id === params.get('id') && x.started)
    if (!p) return null
    const action =
      state.role === 'finance'
        ? p.payroll === 'Pending' || p.payroll === 'Locked'
          ? 'payroll'
          : null
        : p.ctc === 'Pending'
          ? 'ctc'
          : p.exception === 'Pending'
            ? 'exception'
            : null
    return action ? { person: { ...p }, action } : null
  })
  const [outcome, setOutcome] = useState('Approved')
  const [reason, setReason] = useState('')
  const reviewer = state.reviewer === 'reviewer' ? 'Anika Roy' : 'Mira Shah'
  const canReview = state.role === state.reviewer
  const cases = people.filter((p) => p.started && (tab === 'Already handled' || !p.completedAt))
  const handled = (status: string | undefined) =>
    status === 'Approved' || status === 'Declined' || status === 'Clarification'
  const decisions = cases
    .flatMap((p) => {
      const entries: {
        person: Person
        action: 'ctc' | 'exception' | 'payroll'
        label: string
        status: string
        owner: string
      }[] = []
      if (state.role !== 'finance') {
        if (p.ctc === 'Pending' || (tab === 'Already handled' && handled(p.ctc)))
          entries.push({ person: p, action: 'ctc', label: 'CTC and grade', status: p.ctc!, owner: reviewer })
        if (p.exception === 'Pending' || (tab === 'Already handled' && handled(p.exception)))
          entries.push({
            person: p,
            action: 'exception',
            label: 'Policy exception',
            status: p.exception!,
            owner: reviewer,
          })
      } else if (
        p.payroll === 'Pending' ||
        p.payroll === 'Locked' ||
        (tab === 'Already handled' && handled(p.payroll))
      )
        entries.push({
          person: p,
          action: 'payroll',
          label: 'Payroll sign-off',
          status: p.payroll!,
          owner: 'Dev Jain',
        })
      return entries
    })
    .filter((x) =>
      tab === 'Already handled'
        ? handled(x.status)
        : tab === 'Exceptions'
          ? x.action === 'exception' && x.status === 'Pending'
          : tab === 'Delegated to me'
            ? state.role === 'reviewer' && canReview && !handled(x.status)
            : !handled(x.status),
    )
  const open = (p: Person, action: 'ctc' | 'exception' | 'payroll') => {
    setSelection({ person: { ...p }, action })
    setOutcome('Approved')
    setReason('')
  }
  const selected = selection?.person,
    current = selected && people.find((p) => p.id === selected.id)
  const stale = !!selected && (!current || current.version !== selected.version)
  const selectedStatus = selection && selected?.[selection.action]
  const allowed = selection && (selection.action === 'payroll' ? state.role === 'finance' : canReview)
  const needsReason = outcome !== 'Approved' || selection?.action === 'exception'
  return (
    <div className="stack role-page">
      <PageTitle
        title="Decisions & exceptions"
        sub="Human review · Decisions are never made by the assistant"
      />
      <div className="role-summary">
        <Stat
          label="Awaiting review"
          value={String(decisions.filter((d) => d.status === 'Pending').length)}
        />
        <Stat label="Named reviewer" value={state.role === 'finance' ? 'Dev Jain' : reviewer} />
        <Stat label="Policy version" value={`v${state.policy}`} />
      </div>
      <Section title="Decision queue" sub="Review the evidence and dependencies before recording an outcome.">
        <div className="switch" role="group" aria-label="Decision queues">
          {['My decisions', 'Exceptions', 'Delegated to me', 'Already handled'].map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
        {decisions.length ? (
          <div className="role-list">
            {decisions.map((d) => (
              <button
                className="role-row"
                key={d.person.id + d.action}
                onClick={() => open(d.person, d.action)}
              >
                <span className="role-row-icon">
                  <ClipboardCheck />
                </span>
                <span className="grow">
                  <strong>{d.label}</strong>
                  <small>
                    {d.person.name} · {d.person.id} · Owner: {d.owner}
                  </small>
                </span>
                <Badge>{d.status}</Badge>
                <ArrowRight />
              </button>
            ))}
          </div>
        ) : (
          <Empty>No decisions in this queue.</Empty>
        )}
      </Section>
      {selection && selected && (
        <Modal
          title={
            selection.action === 'ctc'
              ? 'CTC and grade review'
              : selection.action === 'exception'
                ? 'Exception review'
                : 'Payroll sign-off'
          }
          close={() => setSelection(null)}
          kind="drawer"
        >
          <div className="role-stack">
            <Identity p={selected} />
            <div className="role-evidence">
              <strong>Decision evidence</strong>
              <div className="role-evidence-grid">
                <Stat label="Case version" value={String(selected.version)} />
                <Stat label="Rule pack" value={`v${state.policy}`} />
                <Stat label="Assigned to" value={selection.action === 'payroll' ? 'Dev Jain' : reviewer} />
                <Stat label="Replay deadline" value={`${date(selected.start)} · 09:00 IST`} />
                <Stat label="Current status" value={selectedStatus || 'Unavailable'} />
                <Stat label="Grade" value={selected.grade} />
                {selected.amount && (selection.action === 'ctc' || state.role === 'finance') && (
                  <Stat label="Offer CTC" value={selected.amount} />
                )}
                <Stat label="Offer accepted" value={selected.accepted ? 'Yes' : 'Not verified'} />
                <Stat label="Document" value={selected.document || 'Unavailable'} />
                <Stat label="CTC decision" value={selected.ctc || 'Unavailable'} />
                <Stat label="Exception" value={selected.exception || 'Unavailable'} />
                {selection.action === 'payroll' && (
                  <Stat label="Payroll draft" value={selected.draft || 'Not available'} />
                )}
              </div>
            </div>
            {selection.action === 'exception' && (
              <p className="role-note">
                <strong>Exception context:</strong>{' '}
                {selected.document === 'Failed'
                  ? 'Demo site access review with a failed document check.'
                  : 'Exception requires human review; no specific trigger is available.'}
              </p>
            )}
            <p className="role-note">
              {selection.action === 'ctc'
                ? 'A decision applies to this offer version; it does not authorise payroll.'
                : selection.action === 'exception'
                  ? 'An exception must be reviewed by the named person before blocked work can resume.'
                  : 'Sign-off requires an accepted offer, notice, approved CTC, verified document and cleared exception. It does not initiate a pay run.'}
            </p>
            {selected.reasons?.[selection.action] && (
              <p>
                <strong>Recorded decision reason</strong>
                <br />
                {selected.reasons[selection.action]}
              </p>
            )}
            {stale && (
              <p className="role-warning" role="alert">
                This review is out of date. Close it and reopen the latest case before deciding.
              </p>
            )}
            {!allowed && (
              <p className="role-warning">
                Only {selection.action === 'payroll' ? 'Finance' : reviewer} can make this decision.
              </p>
            )}
            {allowed && selectedStatus === 'Pending' && (
              <>
                <label>
                  Outcome
                  <select value={outcome} onChange={(e) => setOutcome(e.target.value)}>
                    <option>Approved</option>
                    <option>Declined</option>
                    <option>Clarification</option>
                  </select>
                </label>
                <label>
                  Reason {needsReason ? '(required)' : '(optional)'}
                  <textarea
                    maxLength={500}
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Record the basis for your decision"
                  />
                </label>
                <p className="muted">
                  <strong>
                    {selectedStatus || 'Unavailable'} → {outcome}
                  </strong>{' '}
                  ·{' '}
                  {outcome === 'Approved'
                    ? selection.action === 'ctc'
                      ? 'CTC and grade decision is approved for this case version; payroll still requires its own sign-off.'
                      : selection.action === 'exception'
                        ? 'The exception is approved; other readiness and payroll checks still apply.'
                        : 'Payroll sign-off is recorded for the draft; no pay run is initiated.'
                    : outcome === 'Declined'
                      ? 'The decision is declined and dependent work remains blocked.'
                      : 'Clarification is recorded; dependent work remains blocked.'}
                </p>
                <div className="role-actions">
                  <button className="btn" onClick={() => setSelection(null)}>
                    Cancel
                  </button>
                  <button
                    className="btn primary"
                    disabled={busy || stale || (!!needsReason && !reason.trim())}
                    onClick={async () => {
                      if (
                        await run(
                          selection.action,
                          selected,
                          JSON.stringify({ outcome, reason: reason.trim() }),
                        )
                      )
                        setSelection(null)
                    }}
                  >
                    {outcome === 'Approved'
                      ? 'Approve'
                      : outcome === 'Declined'
                        ? 'Decline'
                        : 'Request clarification'}
                  </button>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}

export function MyDay() {
  const { state, people, busy } = useWork()
  const p = people.find((x) => x.id === '59729')
  const [field, setField] = useState('name')
  const [doc, setDoc] = useState('valid')
  const [update, setUpdate] = useState('VPN')
  const [command, setCommand] = useState<Command | null>(null)
  if (!p) return <Empty>Your demo case is unavailable.</Empty>
  const preview = (action: string, value: string, title: string, description: string) =>
    setCommand({ person: { ...p }, action, value, title, description })
  const done = [p.notice, p.document === 'Verified', p.confirmed].filter(Boolean).length
  return (
    <div className="stack role-page">
      <PageTitle title={`Welcome, ${p.name.split(' ')[0]}`} sub="Your onboarding · Synthetic demo case" />
      <div className="role-hero panel">
        <div>
          <span className="role-eyebrow">YOUR FIRST DAY</span>
          <h2>Getting ready for {date(p.start)}</h2>
          <p>
            {p.site}, {p.location} · Your manager is {p.manager}
          </p>
          <Badge>{p.stage}</Badge>
        </div>
        <div className="role-hero-number">
          <strong>
            {done}
            <span>/3</span>
          </strong>
          <small>Your tasks complete</small>
        </div>
      </div>
      <Section title="Your day-one essentials" sub="Current status from your shared demo case.">
        <Readiness p={p} showTicket />
      </Section>
      <div className="role-columns">
        <div className="stack">
          <Section title="Before joining" sub="Review your details and complete your own tasks.">
            <div className="role-item">
              <span className="role-row-icon">
                <ShieldCheck />
              </span>
              <div className="grow">
                <strong>Privacy notice</strong>
                <small>Used to prepare your onboarding · Policy v{state.policy}</small>
              </div>
              <Badge>{p.notice ? 'Complete' : 'Required'}</Badge>
            </div>
            {!p.notice && (
              <Button
                disabled={busy}
                onClick={() =>
                  preview(
                    'notice',
                    '',
                    'Acknowledge privacy notice',
                    'Confirm you have reviewed the demo privacy notice for onboarding. No message is sent.',
                  )
                }
              >
                Review and acknowledge
              </Button>
            )}
            <div className="role-divider" />
            <div className="role-item">
              <span className="role-row-icon">
                <ClipboardCheck />
              </span>
              <div className="grow">
                <strong>Document check</strong>
                <small>Current result: {p.document || 'Missing'} · Synthetic fixture only</small>
              </div>
            </div>
            <div className="role-form-row">
              <label>
                Preview sample
                <select value={doc} onChange={(e) => setDoc(e.target.value)}>
                  <option value="valid">Valid sample</option>
                  <option value="invalid">Invalid sample</option>
                </select>
              </label>
              <Button
                disabled={busy}
                onClick={() =>
                  preview(
                    'document',
                    doc,
                    'Submit synthetic document',
                    `The ${doc} sample will be marked ${doc === 'valid' ? 'Verified' : 'Failed'}. No file is uploaded.`,
                  )
                }
              >
                Review sample
              </Button>
            </div>
            <div className="role-divider" />
            <strong>Profile details</strong>
            <p>These details are read-only. Request a correction without changing the source.</p>
            <div className="role-evidence-grid">
              <Stat label="Name" value={p.name} />
              <Stat label="Start date" value={date(p.start)} />
              <Stat label="Location" value={p.location} />
              <Stat label="Manager" value={p.manager} />
            </div>
            <div className="role-form-row">
              <label>
                Field to correct
                <select value={field} onChange={(e) => setField(e.target.value)}>
                  {['name', 'start', 'email', 'manager', 'location', 'site', 'grade'].map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                disabled={busy}
                onClick={() =>
                  preview(
                    'correct',
                    field,
                    'Request a correction',
                    `Ask HR to review your ${field}. The source record will not be changed.`,
                  )
                }
              >
                Request correction
              </Button>
            </div>
            {p.correction && <small>Correction requested: {p.correction}</small>}
          </Section>
        </div>
        <div className="stack">
          <Section title="First day" sub="Your access and support, in one place.">
            <div className="role-item">
              <span className="role-row-icon">
                <Laptop />
              </span>
              <div className="grow">
                <strong>Sign-in</strong>
                <small>
                  {p.login
                    ? 'IT has verified recovery.'
                    : 'IT verification is still needed; an email address does not confirm access.'}
                </small>
              </div>
              <Badge>{p.confirmed ? 'Complete' : p.login ? 'Ready' : 'Blocked'}</Badge>
            </div>
            {p.login && !p.confirmed && (
              <Button
                disabled={busy}
                onClick={() =>
                  preview(
                    'confirm',
                    '',
                    'Confirm sign-in',
                    'Acknowledge that sign-in has been verified for your demo case.',
                  )
                }
              >
                Acknowledge sign-in
              </Button>
            )}
            <div className="role-divider" />
            <strong>IT support {p.ticket && `· ${p.ticket}`}</strong>
            <p>
              {p.ticket
                ? p.login
                  ? 'IT verified recovery; the ticket receipt is retained.'
                  : 'IT is investigating your sign-in issue.'
                : 'No sign-in ticket has been opened.'}
            </p>
            {!p.ticket && !p.login && (
              <Button
                disabled={busy}
                onClick={() =>
                  preview(
                    'ticket',
                    '',
                    'Create a sign-in ticket',
                    'Create one simulated request for IT. Repeating the request will retain the existing ticket.',
                  )
                }
              >
                Review IT request
              </Button>
            )}
            {p.ticket && !p.login && (
              <div className="role-form-row">
                <label>
                  Update topic
                  <select value={update} onChange={(e) => setUpdate(e.target.value)}>
                    <option>VPN</option>
                    <option>Sign-in</option>
                  </select>
                </label>
                <Button
                  disabled={busy}
                  onClick={() =>
                    preview(
                      'update',
                      update,
                      'Add ticket update',
                      `Add ${update} context to ${p.ticket}. The ticket stays open.`,
                    )
                  }
                >
                  Review update
                </Button>
              </div>
            )}
          </Section>
          <Section title="First month" sub="Your team is here to help.">
            <div className="role-item">
              <span className="role-row-icon">
                <Users />
              </span>
              <div>
                <strong>{p.manager}</strong>
                <small>Your manager · {p.buddy ? `Buddy: ${p.buddy}` : 'Buddy not yet assigned'}</small>
              </div>
            </div>
            <p>
              {p.day30
                ? 'Your simulated Day 30 follow-up has been delivered.'
                : 'Your Day 30 follow-up is scheduled in the replay.'}
            </p>
          </Section>
        </div>
      </div>
      {command && <Confirm command={command} close={() => setCommand(null)} />}
    </div>
  )
}

export function Team() {
  const { people, busy, run } = useWork()
  const reports = people.filter((p) => p.started && !p.completedAt && p.managerId === '57899')
  const [id, setId] = useState(reports[0]?.id || '')
  const p = reports.find((x) => x.id === id)
  const [command, setCommand] = useState<Command | null>(null)
  const [goals, setGoals] = useState(() => reports[0]?.goals?.slice(0, 3) || ['', '', ''])
  const [checkin, setCheckin] = useState(() => reports[0]?.checkin || '')
  const [update, setUpdate] = useState('VPN')
  const choose = (person: Person) => {
    setId(person.id)
    setGoals(person.goals?.slice(0, 3) || ['', '', ''])
    setCheckin(person.checkin || '')
  }
  const preview = (action: string, value: string, title: string, description: string) => {
    if (p) setCommand({ person: { ...p }, action, value, title, description })
  }
  return (
    <div className="stack role-page">
      <PageTitle title="Team arrivals" sub="Direct reports · Plan the first 90 days" />
      {!reports.length ? (
        <Empty>No active onboarding journeys in your team.</Empty>
      ) : (
        <div className="role-columns">
          <div className="stack">
            <Section title="Your arrivals" sub="Select a direct report to review their plan.">
              {reports.map((x) => (
                <button
                  key={x.id}
                  className={'role-person ' + (p?.id === x.id ? 'selected' : '')}
                  aria-pressed={p?.id === x.id}
                  onClick={() => choose(x)}
                >
                  <Avatar id={x.id} name={x.name} />
                  <span className="grow">
                    <strong>{x.name}</strong>
                    <small>
                      {date(x.start)} · {x.site}
                    </small>
                  </span>
                  <Badge>{x.stage}</Badge>
                </button>
              ))}
              {p && (
                <>
                  <div className="role-divider" />
                  <Readiness p={p} />
                </>
              )}
            </Section>
            {p && (
              <Section
                title="Report a blocker"
                sub="Sign-in issues go to IT, without creating duplicate tickets."
              >
                <p>
                  {p.ticket
                    ? `Existing ticket ${p.ticket}${p.login ? ' · IT verified recovery' : ' · IT investigating'}.`
                    : p.login
                      ? 'Sign-in has been verified.'
                      : 'No sign-in ticket yet.'}
                </p>
                {!p.ticket && !p.login && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      preview(
                        'ticket',
                        '',
                        'Create sign-in ticket',
                        'Create one simulated IT request for this direct report.',
                      )
                    }
                  >
                    Review IT request
                  </Button>
                )}
                {p.ticket && !p.login && (
                  <div className="role-form-row">
                    <label>
                      Update topic
                      <select value={update} onChange={(e) => setUpdate(e.target.value)}>
                        <option>VPN</option>
                        <option>Sign-in</option>
                      </select>
                    </label>
                    <Button
                      disabled={busy}
                      onClick={() =>
                        preview(
                          'update',
                          update,
                          'Add ticket update',
                          `Add ${update} context to ${p.ticket}.`,
                        )
                      }
                    >
                      Review update
                    </Button>
                  </div>
                )}
              </Section>
            )}
          </div>
          {p && (
            <div className="stack">
              <Section title={p.name} sub={`${p.unit} · ${p.site} · ${p.id}`}>
                <div className="role-item">
                  <span className="role-row-icon">
                    <Users />
                  </span>
                  <div className="grow">
                    <strong>Buddy introduction</strong>
                    <small>
                      {p.buddy
                        ? `${p.buddy} selected · willingness unconfirmed`
                        : 'Chetan Bedi · same manager; availability and willingness unknown'}
                    </small>
                  </div>
                </div>
                {!p.buddy && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      preview(
                        'buddy',
                        'Chetan Bedi',
                        'Confirm buddy selection',
                        'Select Chetan Bedi as the demo buddy. No invitation is sent; availability remains unconfirmed.',
                      )
                    }
                  >
                    Review buddy
                  </Button>
                )}
                <div className="role-divider" />
                <strong>30 / 60 / 90 day plan</strong>
                <p>Use your own plan; no role materials have been supplied.</p>
                <div className="role-stack">
                  {['30', '60', '90'].map((n, i) => (
                    <label key={n}>
                      Day {n} goal
                      <textarea
                        rows={2}
                        maxLength={200}
                        value={goals[i] || ''}
                        onChange={(e) =>
                          setGoals((old) => {
                            const next = [...old]
                            next[i] = e.target.value
                            return next
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
                <button
                  className="btn"
                  disabled={busy || goals.some((x) => !x.trim())}
                  onClick={async () => {
                    await run('goals', p, JSON.stringify(goals))
                  }}
                >
                  Save plan
                </button>
                <div className="role-divider" />
                <div className="role-form-row">
                  <label>
                    Check-in date
                    <input
                      type="date"
                      min={p.start}
                      value={checkin}
                      onChange={(e) => setCheckin(e.target.value)}
                    />
                  </label>
                  <Button
                    disabled={busy || !checkin}
                    onClick={() =>
                      preview(
                        'checkin',
                        checkin,
                        'Schedule check-in',
                        `Record a check-in for ${date(checkin)}. No invitation is sent.`,
                      )
                    }
                  >
                    Review check-in
                  </Button>
                </div>
              </Section>
            </div>
          )}
        </div>
      )}
      {command && <Confirm command={command} close={() => setCommand(null)} />}
    </div>
  )
}

export function Tasks() {
  const { state, people, busy } = useWork()
  const [command, setCommand] = useState<Command | null>(null)
  const isIT = state.role === 'it'
  const cases = people.filter((p) => p.started && !p.completedAt)
  const task = (p: Person, action: string, title: string, description: string) =>
    setCommand({ person: { ...p }, action, value: '', title, description })
  return (
    <div className="stack role-page">
      <PageTitle
        title={isIT ? 'IT support tasks' : 'Site administration'}
        sub={
          isIT
            ? 'Verify allocation and restore sign-in · Simulated adapters'
            : 'Access card tasks · Simulated receipts'
        }
      />
      <Section title="Open cases" sub="Only started cases in your workspace are shown.">
        {cases.length ? (
          cases.map((p) => (
            <div className="role-task" key={p.id}>
              <Identity p={p} />
              <div className="role-task-details">
                {isIT ? (
                  <>
                    <p>
                      <strong>Equipment:</strong> {p.asset || 'No receipt'} · <strong>Sign-in:</strong>{' '}
                      {p.login ? 'Verified' : 'Not verified'}
                      {p.ticket ? ` · ${p.ticket}` : ' · No ticket'}
                    </p>
                    <div className="role-actions">
                      {(!p.asset || p.asset === 'Unknown') && (
                        <Button
                          disabled={busy}
                          onClick={() =>
                            task(
                              p,
                              'reconcile',
                              'Check allocation status',
                              'Look for an existing simulated provider receipt. This will not create another allocation.',
                            )
                          }
                        >
                          Reconcile allocation
                        </Button>
                      )}
                      {p.ticket && !p.login && (
                        <Button
                          disabled={busy}
                          onClick={() =>
                            task(
                              p,
                              'resolve',
                              'Verify sign-in recovery',
                              `Record simulated recovery for ${p.ticket}. The ticket receipt is retained.`,
                            )
                          }
                        >
                          Review resolution
                        </Button>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <p>
                      <strong>Site:</strong> {p.site} · Card {p.card ? 'issued' : 'not issued'}
                    </p>
                    {!p.card && (
                      <Button
                        disabled={busy}
                        onClick={() =>
                          task(
                            p,
                            'card',
                            'Issue access card',
                            `Record a simulated card receipt for ${p.site}.`,
                          )
                        }
                      >
                        Review card
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))
        ) : (
          <Empty>No started cases in this workspace.</Empty>
        )}
      </Section>
      {command && <Confirm command={command} close={() => setCommand(null)} />}
    </div>
  )
}
