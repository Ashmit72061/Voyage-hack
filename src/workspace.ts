import { createContext, useContext } from 'react'
import type { components } from './generated'
export type Person = components['schemas']['Person']
export type State = components['schemas']['State']
export type Role = State['role']
export type Reply = components['schemas']['Reply']
export const roles = {
  hr: ['Mira Shah', 'HR operations', '/dashboard'],
  joiner: ['Tanmay Kalra', 'New hire', '/me'],
  manager: ['Girish Das', 'Manager', '/team'],
  it: ['Arjun Rao', 'IT support', '/tasks'],
  admin: ['Neha Singh', 'Site admin', '/tasks'],
  finance: ['Dev Jain', 'Finance', '/inbox'],
  reviewer: ['Anika Roy', 'HR reviewer', '/inbox'],
}
export const roleKeys = Object.keys(roles) as Role[]
export async function api<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(
    '/api/' + path,
    body === undefined
      ? {}
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
  )
  if (r.status === 401 && path !== 'state') {
    location.replace('/signin?expired=1')
  }
  const data = await r.json().catch(() => ({}))
  if (!r.ok)
    throw Object.assign(
      new Error(
        typeof data.detail === 'string'
          ? data.detail
          : 'Could not complete this request. Check the connection and retry.',
      ),
      { status: r.status },
    )
  return data
}
export const Context = createContext<{
  state: State
  people: Person[]
  busy: boolean
  run: (action: string, p?: Person, value?: string, reply?: Reply) => Promise<State | null>
  refresh: () => Promise<void>
  ask: (id?: string, text?: string) => void
  launch: (id?: string) => void
  reset: () => Promise<void>
}>(null!)
export const useWork = () => useContext(Context)
export const pending = (p: Person) => p.service === 'Pending'
export const review = (p: Person) =>
  p.started && (p.ctc === 'Pending' || p.exception === 'Pending' || p.payroll === 'Pending')
export function filterStage(p: Person, tab: string, clock: string) {
  switch (tab) {
    case 'Pending':
      return pending(p)
    case 'Review':
      return review(p)
    case 'Ready':
      return p.ready
    case 'Upcoming':
      return pending(p) && p.start >= clock && Date.parse(p.start) - Date.parse(clock) <= 30 * 86400000
    case 'Past start':
      return pending(p) && p.start < '2026-12-04'
    case 'Future added':
      return pending(p) && p.added > '2026-12-04'
    case 'All':
    case '':
      return true
    default:
      return tab === p.stage || tab === p.service
  }
}
export const issue = (p: Person) =>
  !p.started && pending(p)
    ? p.start < '2026-12-04'
      ? 'Start date passed'
      : p.added > '2026-12-04'
        ? 'Added after snapshot'
        : 'Check offer'
    : p.blocker || p.stage
