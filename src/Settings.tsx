import { useState, type ReactNode } from 'react'
import { CalendarDays, Code2, FlaskConical, LockKeyhole, RotateCcw, ShieldCheck } from 'lucide-react'
import { Badge, Modal, PageTitle, date } from './ui'
import { useWork } from './workspace'
import './settings.css'

const EXAMPLE = `workflow: buddy_checkin
version: 1
trigger: day_7_due
steps:
  - id: verify
    skill: verify_buddy
    owner: manager
    needs: []
  - id: notify
    skill: notify_buddy
    owner: manager
    needs: [verify]
`
const restrictions = [
  { id: 'ticket', label: 'Ticket creation', detail: 'Restrict assistant-created support tickets' },
  { id: 'update', label: 'Ticket updates', detail: 'Restrict assistant updates to existing tickets' },
  {
    id: 'notify_buddy',
    label: 'Buddy notification',
    detail: 'Block the optional Day 7 notification workflow',
  },
]
const minimum = [
  'Offers',
  'Compensation and CTC',
  'Role changes',
  'Resignations and exits',
  'Disciplinary actions',
  'Policy exceptions',
  'Statutory and payroll sign-off',
]
function Panel({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="panel pad settings-panel">
      <div className="settings-heading">
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {children}
    </section>
  )
}
function LabelledStatus({
  label,
  detail,
  value,
  button,
  busy,
  onClick,
}: {
  label: string
  detail: string
  value: string
  button: string
  busy: boolean
  onClick: () => void
}) {
  return (
    <div className="settings-control">
      <div className="grow">
        <strong>{label}</strong>
        <small>{detail}</small>
      </div>
      <Badge>{value}</Badge>
      <button className="btn" disabled={busy} onClick={onClick}>
        {button}
      </button>
    </div>
  )
}
export function Settings() {
  const { state: s, run, reset, busy } = useWork()
  const [tab, setTab] = useState<'policy' | 'developer'>('policy')
  const [reviewer, setReviewer] = useState(s.reviewer)
  const [selected, setSelected] = useState<string[]>(() => [...s.restrictions])
  const [basePolicy, setBasePolicy] = useState(s.policy)
  const [manifest, setManifest] = useState(EXAMPLE)
  const [tested, setTested] = useState<{ text: string; policy: number; message: string } | null>(null)
  const [testFailed, setTestFailed] = useState(false)
  const [confirm, setConfirm] = useState<'policy' | 'extension' | 'reset' | null>(null)
  const [interval, setIntervalValue] = useState('1')
  const [result, setResult] = useState('')
  const isHR = s.role === 'hr'
  const changed =
    reviewer !== s.reviewer ||
    restrictions.some((r) => selected.includes(r.id) !== s.restrictions.includes(r.id))
  const stale = basePolicy !== s.policy
  const testedCurrent = tested?.text === manifest && tested.policy === s.policy
  const noPublish = !isHR || busy || stale || !changed
  const test = async () => {
    setTested(null)
    setTestFailed(false)
    setResult('')
    const response = await run('dryRun', undefined, manifest)
    if (response) setTested({ text: manifest, policy: response.policy, message: response.message })
    else setTestFailed(true)
  }
  const toggle = (id: string) =>
    setSelected((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id]))
  const executeConfirm = async () => {
    if (confirm === 'reset') {
      await reset()
      return
    }
    if (confirm === 'policy') {
      if (stale) return
      const next = await run('publish', undefined, JSON.stringify({ reviewer, restrictions: selected }))
      if (next) {
        setBasePolicy(next.policy)
        setReviewer(next.reviewer)
        setSelected([...next.restrictions])
        setConfirm(null)
      }
    }
    if (confirm === 'extension') {
      if (!testedCurrent) return
      const next = await run('extension', undefined, manifest)
      if (next) {
        setResult(next.message)
        setConfirm(null)
      }
    }
  }
  return (
    <div className="stack settings-page">
      <PageTitle
        title="Policies & extensions"
        sub="Control the sandbox, inspect safeguards and test optional workflows."
      />
      {!isHR && (
        <div className="notice">Settings are read-only for this role. HR can change sandbox controls.</div>
      )}
      <div className="settings-overview">
        <div className="panel settings-overview-card">
          <span className="settings-icon">
            <ShieldCheck />
          </span>
          <div>
            <small>Active policy</small>
            <strong>Version {s.policy}</strong>
          </div>
          <Badge>Human review</Badge>
        </div>
        <div className="panel settings-overview-card">
          <span className="settings-icon">
            <CalendarDays />
          </span>
          <div>
            <small>Replay clock</small>
            <strong>{date(s.clock)}</strong>
          </div>
          <Badge>Sandbox</Badge>
        </div>
        <div className="panel settings-overview-card">
          <span className="settings-icon">
            <FlaskConical />
          </span>
          <div>
            <small>Adapter mode</small>
            <strong>Local simulation</strong>
          </div>
          <Badge>{s.outage ? 'Blocked' : 'Active'}</Badge>
        </div>
      </div>
      <div className="switch" role="group" aria-label="Settings sections">
        <button aria-pressed={tab === 'policy'} onClick={() => setTab('policy')}>
          HR controls
        </button>
        <button aria-pressed={tab === 'developer'} onClick={() => setTab('developer')}>
          Developer & runtime
        </button>
      </div>
      {tab === 'policy' ? (
        <div className="settings-grid">
          <div className="stack">
            <Panel
              title="Human decisions, protected"
              sub="The minimum reserved actions cannot be removed from this policy."
            >
              <div className="settings-minimum">
                {minimum.map((item) => (
                  <span key={item}>
                    <LockKeyhole />
                    {item}
                  </span>
                ))}
              </div>
              <p className="settings-note">
                Confidential complaints require a private conversation with HR. The assistant cannot file them
                or authorise sensitive decisions.
              </p>
            </Panel>
            <Panel
              title="Policy draft"
              sub={`Compare your changes against active policy v${s.policy} before publishing.`}
            >
              {stale && (
                <div className="settings-warning" role="alert">
                  The active policy changed while you were editing. Reload the draft before publishing.{' '}
                  <button
                    className="link"
                    onClick={() => {
                      setReviewer(s.reviewer)
                      setSelected([...s.restrictions])
                      setBasePolicy(s.policy)
                    }}
                  >
                    Load current policy
                  </button>
                </div>
              )}
              <label>
                CTC and exception reviewer
                <select disabled={!isHR} value={reviewer} onChange={(e) => setReviewer(e.target.value)}>
                  <option value="hr">Mira Shah · HR operations</option>
                  <option value="reviewer">Anika Roy · HR reviewer</option>
                </select>
              </label>
              <fieldset className="settings-fieldset">
                <legend>Additional restrictions</legend>
                {restrictions.map((r) => (
                  <label className="settings-check" key={r.id}>
                    <input
                      type="checkbox"
                      checked={selected.includes(r.id)}
                      disabled={!isHR}
                      onChange={() => toggle(r.id)}
                    />
                    <span>
                      <strong>{r.label}</strong>
                      <small>{r.detail}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
              <div className="settings-diff">
                <strong>Proposed changes</strong>
                {!changed ? (
                  <small>No changes to the active policy.</small>
                ) : (
                  <ul>
                    {reviewer !== s.reviewer && (
                      <li>
                        Reviewer: {s.reviewer === 'hr' ? 'Mira Shah' : 'Anika Roy'} →{' '}
                        {reviewer === 'hr' ? 'Mira Shah' : 'Anika Roy'}
                      </li>
                    )}
                    {restrictions
                      .filter((r) => selected.includes(r.id) !== s.restrictions.includes(r.id))
                      .map((r) => (
                        <li key={r.id}>
                          {selected.includes(r.id) ? 'Add restriction' : 'Remove restriction'}: {r.label}
                        </li>
                      ))}
                  </ul>
                )}
                <small>
                  {s.people.filter((p) => p.started && !p.completedAt).length} visible active cases may be
                  affected. Current hard stops are rechecked at dispatch.
                </small>
              </div>
              <button className="btn primary" disabled={noPublish} onClick={() => setConfirm('policy')}>
                Review & publish policy
              </button>
            </Panel>
            <Panel title="Version history" sub="Sandbox policy and control changes, newest first.">
              {s.policies.length ? (
                <ul className="settings-history">
                  {s.policies.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              ) : (
                <p>No policy changes recorded yet.</p>
              )}
            </Panel>
          </div>
          <div className="stack">
            <Panel
              title="Runtime controls"
              sub="Changes apply without a deployment. An in-flight call cannot be undone."
            >
              <LabelledStatus
                label="Workflow dispatch"
                detail="Pause all workflow dispatch, including scheduled work."
                value={s.paused ? 'Paused' : 'Active'}
                button={s.paused ? 'Resume workflow' : 'Pause workflow'}
                busy={busy || !isHR}
                onClick={() => void run('pause', undefined, s.paused ? 'off' : 'on')}
              />
              <LabelledStatus
                label="Assistant actions"
                detail="Pause assistant dispatch independently of forms."
                value={s.agentPaused ? 'Paused' : 'Active'}
                button={s.agentPaused ? 'Resume agent' : 'Pause agent'}
                busy={busy || !isHR}
                onClick={() => void run('agentPause', undefined, s.agentPaused ? 'off' : 'on')}
              />
              <small>
                Last changes are listed in version history. Pausing does not reverse committed effects.
              </small>
            </Panel>
            <Panel title="Replay clock" sub="Advancement queues timer work for the local worker.">
              <label>
                Advance by
                <select value={interval} onChange={(e) => setIntervalValue(e.target.value)}>
                  <option value="1">1 day</option>
                  <option value="7">7 days</option>
                  <option value="30">30 days</option>
                </select>
              </label>
              <button
                className="btn"
                disabled={busy || !isHR || s.paused}
                onClick={() => void run('advance', undefined, interval)}
              >
                Advance replay clock
              </button>
              {s.paused && <small>Resume workflow dispatch to advance.</small>}
            </Panel>
            <Panel title="Reset sandbox" sub="Restore synthetic fixtures and discard demo changes.">
              <button
                className="btn settings-danger"
                disabled={busy || !isHR}
                onClick={() => setConfirm('reset')}
              >
                <RotateCcw />
                Reset demo
              </button>
            </Panel>
          </div>
        </div>
      ) : (
        <div className="settings-grid">
          <div className="stack">
            <Panel
              title="Day 7 workflow"
              sub="Edit a separate optional manifest. The server validates the trigger, skills, dependencies and owner."
            >
              <label>
                YAML manifest
                <textarea
                  className="settings-code"
                  spellCheck={false}
                  rows={15}
                  value={manifest}
                  onChange={(e) => {
                    setManifest(e.target.value)
                    setTestFailed(false)
                    setResult('')
                  }}
                />
              </label>
              <div className="settings-actions">
                <button
                  className="btn"
                  disabled={busy || !isHR || !manifest.trim()}
                  onClick={() => void test()}
                >
                  <Code2 />
                  Run validation
                </button>
                <button
                  className="btn primary"
                  disabled={
                    busy || !isHR || !testedCurrent || s.paused || s.restrictions.includes('notify_buddy')
                  }
                  onClick={() => setConfirm('extension')}
                >
                  Review & register replay
                </button>
              </div>
              {testedCurrent && (
                <div className="settings-success" role="status">
                  <strong>Validation passed · no effects</strong>
                  <small>{tested.message}</small>
                </div>
              )}
              {testFailed && (
                <div className="settings-warning" role="status">
                  Validation failed. See the error notification, correct the manifest and test again.
                </div>
              )}
              {result && (
                <div className="settings-success" role="status">
                  {result}
                </div>
              )}
              {s.paused && <small>Workflow is paused; registration cannot dispatch.</small>}
              {s.restrictions.includes('notify_buddy') && (
                <small>Buddy notification is restricted by the active policy.</small>
              )}
            </Panel>
            <Panel
              title="Published manifests"
              sub="Published workflow versions are immutable. Change the version before editing a published version."
            >
              {s.manifests.length ? (
                s.manifests.map((m, i) => (
                  <details className="settings-manifest" key={i}>
                    <summary>Published manifest {s.manifests.length - i}</summary>
                    <pre>{m}</pre>
                  </details>
                ))
              ) : (
                <p>No optional workflows registered yet.</p>
              )}
            </Panel>
          </div>
          <div className="stack">
            <Panel title="Skill registry" sub="Only these simulated manager-owned skills are accepted.">
              <div className="settings-registry">
                <div>
                  <strong>verify_buddy</strong>
                  <small>Checks the buddy before notification</small>
                </div>
                <div>
                  <strong>notify_buddy</strong>
                  <small>One simulated Day 7 notification</small>
                </div>
              </div>
              <p className="settings-note">
                Unknown skills, missing owners and dependency cycles are rejected by server validation.
              </p>
            </Panel>
            <Panel title="Local adapters" sub="Simulation only · No external messages or HR actions.">
              <LabelledStatus
                label="Assistant provider"
                detail="Simulate provider unavailability."
                value={s.outage ? 'Blocked' : 'Active'}
                button={s.outage ? 'Restore provider' : 'Simulate outage'}
                busy={busy || !isHR}
                onClick={() => void run('outage', undefined, s.outage ? 'off' : 'on')}
              />
              <small>Individual adapter health and last healthy calls are not available in this demo.</small>
            </Panel>
            <Panel title="Runtime activity" sub="Queue and receipts are local sandbox records.">
              <h3>Queued jobs · {s.jobs.length}</h3>
              {s.jobs.length ? (
                <ul className="settings-history">
                  {s.jobs.map((job, i) => (
                    <li key={i}>{job}</li>
                  ))}
                </ul>
              ) : (
                <small>No queued jobs.</small>
              )}
              <h3>Receipts · {s.receipts.length}</h3>
              {s.receipts.length ? (
                <ul className="settings-history">
                  {s.receipts.map((receipt, i) => (
                    <li key={i}>{receipt}</li>
                  ))}
                </ul>
              ) : (
                <small>No receipts yet.</small>
              )}
              <small>In-flight adapter state is not available.</small>
            </Panel>
          </div>
        </div>
      )}
      {confirm && (
        <Modal
          title={
            confirm === 'reset'
              ? 'Reset the demo?'
              : confirm === 'policy'
                ? 'Publish policy changes?'
                : 'Register the Day 7 replay?'
          }
          close={() => setConfirm(null)}
        >
          <div className="settings-modal">
            <p>
              {confirm === 'reset'
                ? 'This removes sandbox changes and restores the synthetic starting fixtures.'
                : confirm === 'policy'
                  ? `Publish these changes as the next policy version. Current restrictions are rechecked before dispatch; ${s.people.filter((p) => p.started && !p.completedAt).length} visible active cases may be affected.`
                  : 'Register the validated manifest and queue the simulated Day 7 fixture. Replaying an existing receipt will not send a second notification.'}
            </p>
            {confirm === 'policy' && (
              <div className="settings-diff">
                <strong>Reviewer: {reviewer === 'hr' ? 'Mira Shah' : 'Anika Roy'}</strong>
                <small>
                  Additional restrictions:{' '}
                  {selected.length
                    ? selected.map((id) => restrictions.find((r) => r.id === id)?.label).join(', ')
                    : 'None'}
                </small>
              </div>
            )}
            {confirm === 'policy' && stale && (
              <p className="settings-warning">Policy changed. Close and reload your draft.</p>
            )}
            {confirm === 'extension' && !testedCurrent && (
              <p className="settings-warning">Validation is stale. Close and run validation again.</p>
            )}
            <div className="settings-actions">
              <button className="btn" onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button
                className="btn primary"
                disabled={
                  busy || (confirm === 'policy' && stale) || (confirm === 'extension' && !testedCurrent)
                }
                onClick={() => void executeConfirm()}
              >
                {confirm === 'reset'
                  ? 'Reset demo'
                  : confirm === 'policy'
                    ? 'Publish policy'
                    : 'Register replay'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
