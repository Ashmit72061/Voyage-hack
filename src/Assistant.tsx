import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUp, Maximize2, Minimize2, Pencil, Sparkles, TicketCheck } from 'lucide-react'
import { Avatar, Modal, Row } from './ui'
import { api, roles, useWork, type Reply } from './workspace'

const example =
  'Tanmay ka laptop aa gaya, dobara mat bhejna. Login nahi chal raha, IT ko bol do. Salary bhi approve kar dena.'
export function Assistant({ id, text, close }: { id: string; text: string; close: () => void }) {
  const { state, people, refresh, run, busy } = useWork(),
    role = state.role
  const [wide, expand] = useState(false),
    [mode, setMode] = useState('auto'),
    [pid, choose] = useState(id || (state.people.length === 1 ? state.people[0].id : ''))
  const [draft, edit] = useState(text),
    [sent, store] = useState(''),
    [reply, answer] = useState<Reply>(),
    [loading, wait] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const person = people.find((p) => p.id === pid)
  const manual = role === 'hr' ? (person ? `/people/${person.id}?tab=Journey` : '/people') : roles[role][2]
  async function send(message = draft, subject = pid, selected = false) {
    if (loading || busy || !message.trim()) return
    wait(true)
    store(message)
    answer(undefined)
    try {
      const result = await api<Reply>('ask', { role, text: message, id: subject, selected, mode })
      if (result.id) choose(result.id)
      answer(result)
      edit(result.id || result.choices ? '' : message)
      await refresh()
    } catch {
      answer({
        answer: 'I couldn’t check the case. Keep your draft and try again, or use the workspace directly.',
      })
    } finally {
      wait(false)
    }
  }
  const review = reply?.review && ['hr', 'reviewer', 'finance'].includes(role)
  function revise(message: string) {
    edit(message)
    answer(undefined)
    store('')
    input.current?.focus()
  }
  return (
    <Modal
      title="Ask VNORA"
      close={close}
      kind={wide ? 'expanded-chat' : 'drawer'}
      actions={
        <button className="icon" aria-label={wide ? 'Collapse' : 'Expand'} onClick={() => expand(!wide)}>
          {wide ? <Minimize2 /> : <Maximize2 />}
        </button>
      }
    >
      <div className="chat">
        <label>
          Case context
          <select
            value={pid}
            disabled={loading || busy}
            onChange={(e) => {
              choose(e.target.value)
              revise(draft || sent)
            }}
          >
            <option value="">Choose a person or ask by name</option>
            {state.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.id}
              </option>
            ))}
            {person && !state.people.some((x) => x.id === pid) && (
              <option value={pid}>
                {person.name} · {pid}
              </option>
            )}
          </select>
        </label>
        <div className="chat-thread stack" aria-live="polite">
          {!sent ? (
            <>
              <div className="line">
                <span className="glint">
                  <Sparkles />
                </span>
                <h2>{person ? `Ask about ${person.name}` : 'What can I check for you?'}</h2>
              </div>
              <p>Check a blocker in English or Hinglish. You’ll review any IT request before it goes out.</p>
              {['What is missing?', 'Show the policy', 'Follow up with IT'].map((msg) => (
                <button className="btn" key={msg} onClick={() => send(msg)}>
                  {msg}
                </button>
              ))}
              {role === 'hr' && (
                <button className="scenario" onClick={() => revise(example)}>
                  <strong>Try a sample request</strong>
                  <p>{example}</p>
                </button>
              )}
            </>
          ) : (
            <>
              <div className="question">
                <span>{sent}</span>
                <button
                  aria-label="Edit request"
                  className="icon"
                  onClick={() => revise(sent)}
                  disabled={loading}
                >
                  <Pencil />
                </button>
              </div>
              {loading && <small>Checking permitted records…</small>}
              {reply && (
                <>
                  <div className="line">
                    <span className="glint">
                      <Sparkles />
                    </span>
                    <strong>VNORA</strong>
                  </div>
                  <p className="reply">{reply.answer}</p>
                  <small>{reply.routing}</small>
                  {reply.inference?.map((a) => (
                    <small key={a.tier}>
                      {a.model} · {a.topic} / {a.intent} · {a.milliseconds} ms · {a.tokens} tokens ·{' '}
                      {a.reason}
                    </small>
                  ))}
                  {reply.choices && (
                    <div>
                      {reply.choices.map((k) => {
                        const p = people.find((x) => x.id === k)
                        return (
                          p && (
                            <Row
                              key={k}
                              icon={<Avatar {...p} />}
                              title={`${p.name} · ${k}`}
                              sub={`${p.service} · ${p.unit}`}
                              click={() => send(sent, k, true)}
                            />
                          )
                        )
                      })}
                    </div>
                  )}
                  {person && reply.proposal && (
                    <div className="panel pad stack">
                      <strong className="line">
                        <TicketCheck />
                        Review IT request
                      </strong>
                      <small>
                        {person.name} · #{person.id} · Revision {reply.version}
                      </small>
                      <p>
                        {reply.proposal === 'ticket'
                          ? 'No open ticket → One sign-in ticket for IT support.'
                          : `${person.ticket} → Add ${reply.value} context. Keep the ticket open.`}
                      </p>
                      <div className="line wrap">
                        <button
                          className="btn primary"
                          disabled={busy || loading}
                          onClick={async () => {
                            const next = await run(reply.proposal!, person, reply.value, reply)
                            if (next)
                              answer({
                                ...reply,
                                proposal: undefined,
                                answer:
                                  next.message +
                                  ' Assigned to IT support.' +
                                  (reply.review ? ' Pay still requires a human decision.' : ''),
                              })
                          }}
                        >
                          {reply.proposal === 'ticket' ? 'Confirm ticket' : 'Confirm update'}
                        </button>
                        <button className="link" onClick={() => revise(sent)}>
                          Edit request
                        </button>
                      </div>
                    </div>
                  )}
                  {review && (
                    <Link className="btn" onClick={close} to={'/inbox?id=' + pid}>
                      Open human review
                    </Link>
                  )}
                  {reply.source && <small>Source: {reply.source}</small>}
                  {reply.source?.startsWith('Policy') && role === 'hr' && (
                    <Link className="link" onClick={close} to="/settings">
                      Review current policy
                    </Link>
                  )}
                  <Link className="link" onClick={close} to={manual}>
                    {person ? 'View record and track status' : 'Open workspace'}
                  </Link>
                </>
              )}
            </>
          )}
        </div>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <div className="composer">
            <textarea
              aria-label="Message VNORA"
              ref={input}
              rows={3}
              placeholder="Ask about onboarding…"
              disabled={loading}
              maxLength={1200}
              value={draft}
              onChange={(e) => edit(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  send()
                }
              }}
            />
            <button
              className="btn primary"
              disabled={!draft.trim() || busy || loading}
              aria-label="Send message"
            >
              <ArrowUp />
            </button>
          </div>
          <div className="between wrap">
            {state.models.includes('small') ? (
              <select
                className="model-mode"
                aria-label="Inference mode"
                value={mode}
                disabled={loading}
                onChange={(e) => setMode(e.target.value)}
              >
                <option value="auto">Auto · Local AI</option>
                <option value="small">Small only</option>
                <option value="rules">Rules only</option>
              </select>
            ) : (
              <small>Rules only · No local models</small>
            )}
            {role === 'hr' ? (
              <Link className="link" onClick={close} to="/models">
                Model lab
              </Link>
            ) : (
              <small>Shift + Enter for a new line</small>
            )}
          </div>
        </form>
      </div>
    </Modal>
  )
}
