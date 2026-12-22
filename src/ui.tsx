import * as Dialog from '@radix-ui/react-dialog'
import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronRight, CircleAlert, Clock3, X, Inbox } from 'lucide-react'
export function Brand() {
  return (
    <Link className="brand" to="/">
      <img alt="" src="/mark.svg" />
      VNORA
    </Link>
  )
}
export function Avatar({ id, name, size = 38 }: { id: string; name: string; size?: number }) {
  const i: Record<string, number> = {
    '59729': 0,
    '59739': 1,
    '59744': 2,
    hr: 3,
    reviewer: 4,
    '59753': 5,
    joiner: 0,
  }
  const style = { width: size, height: size, fontSize: size * 0.36 }
  return i[id] != null ? (
    <img alt="" src={`/portrait${i[id]}.webp`} className="avatar" style={style} />
  ) : (
    <span className="avatar" style={style}>
      {name
        .split(' ')
        .slice(0, 2)
        .map((n) => n[0])
        .join('')}
    </span>
  )
}
export function Badge({ children, tone }: { children: string; tone?: string }) {
  const t =
    tone ??
    (/Verified|Ready|Approved|Complete|Active|Resolved/.test(children)
      ? 'good'
      : /Blocked|Failed|Declined|blocker/.test(children)
        ? 'bad'
        : /Pending|review|Waiting|Unknown|Clarification|Required/.test(children)
          ? 'wait'
          : 'neutral')
  const I = t === 'good' ? Check : t === 'bad' ? CircleAlert : Clock3
  return (
    <span className={'badge ' + t}>
      <I />
      {children}
    </span>
  )
}
export function Modal({
  title,
  children,
  close,
  kind = '',
  actions,
}: {
  title: string
  children: ReactNode
  close: () => void
  kind?: string
  actions?: ReactNode
}) {
  const origin = useRef(document.activeElement)
  return (
    <Dialog.Root
      open
      onOpenChange={(o) => {
        if (!o) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content
          aria-describedby={undefined}
          className={'modal ' + kind}
          onCloseAutoFocus={(e) => {
            if (origin.current instanceof HTMLElement && origin.current.isConnected) {
              e.preventDefault()
              origin.current.focus()
            }
          }}
        >
          <div className="between modal-head">
            <Dialog.Title>{title}</Dialog.Title>
            <div className="line">
              {actions}
              <Dialog.Close aria-label="Close" className="icon">
                <X />
              </Dialog.Close>
            </div>
          </div>
          <div className="modal-body">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <Inbox size={26} />
      {children}
    </div>
  )
}
export function PageTitle({
  title,
  sub,
  children,
}: {
  title: string
  sub?: ReactNode
  children?: ReactNode
}) {
  return (
    <header className="between page-title wrap">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children}
    </header>
  )
}
export function Row({
  title,
  sub,
  icon,
  end,
  click,
}: {
  title: ReactNode
  sub?: ReactNode
  icon?: ReactNode
  end?: ReactNode
  click?: () => void
}) {
  const body = (
    <>
      {icon}
      <span className="grow">
        <strong>{title}</strong>
        {sub && <small>{sub}</small>}
      </span>
      {end}
      {click && <ChevronRight />}
    </>
  )
  return click ? (
    <button className="data-row" onClick={click}>
      {body}
    </button>
  ) : (
    <div className="data-row">{body}</div>
  )
}
export function date(s?: string) {
  return s
    ? new Date(s.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Unknown'
}
