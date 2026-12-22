import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  BadgeIndianRupee,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  CirclePlay,
  KeyRound,
  Laptop,
  Menu,
  PanelsTopLeft,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { Avatar, Badge, Brand, Row } from './ui'
import './landing.css'

function Flight() {
  return (
    <svg className="flight" viewBox="0 0 380 215" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="wing" x2=".9" y2="1">
          <stop stopColor="#a190ff" />
          <stop offset="1" stopColor="#5631ec" />
        </linearGradient>
      </defs>
      <path
        d="M8 204C92 210 236 136 181 99C124 63 119 192 283 70"
        stroke="#9378ec"
        strokeWidth="2"
        strokeDasharray="6 7"
        strokeLinecap="round"
      />
      <g transform="translate(246 14) rotate(-7 60 45)">
        <path d="M0 33 131 0 60 53Z" fill="#b5a7ff" />
        <path d="M46 48 131 0 52 86Z" fill="#5533d7" />
        <path d="M52 86 63 56 131 0" fill="#4121ab" />
        <path d="M54 55 131 0 90 95Z" fill="url(#wing)" />
        <path d="M0 33 131 0 46 48Z" fill="url(#wing)" />
        <path d="M46 48 131 0 54 55 52 86Z" fill="#d5c9ff" />
      </g>
    </svg>
  )
}
function Preview() {
  const [role, setRole] = useState(0),
    [sent, send] = useState(false),
    [selected, select] = useState(1)
  const roles = ['HR', 'Manager', 'New hire']
  const info: [string, string, string, typeof Laptop, string, string][] = [
    [
      'Laptop',
      'Equipment',
      'Verified',
      Laptop,
      'mint',
      'IT confirmed one device after the request timed out. Asset A17 is assigned to Tanmay.',
    ],
    [
      'Account access',
      'IT support',
      sent ? 'In progress' : 'Blocked',
      KeyRound,
      'rose',
      sent
        ? 'IT is investigating ticket IT-42. Account access stays blocked until sign-in is verified.'
        : 'The laptop is verified, but sign-in is still blocked. I can open a ticket with IT support.',
    ],
    role === 0
      ? [
          'Payroll',
          'Finance',
          'In review',
          BadgeIndianRupee,
          'gold',
          'Mira Shah needs to review compensation before Finance can prepare payroll. Only the assigned reviewer can approve.',
        ]
      : [
          'Buddy introduction',
          'Girish Das',
          'Scheduled',
          Users,
          'purple',
          'Girish has scheduled an introduction with Chetan for the first week.',
        ],
  ]
  return (
    <div className="demo-frame" id="product">
      <div className="demo-window">
        <div className="preview-top between wrap">
          <div className="line">
            <PanelsTopLeft className="violet" />
            <strong>{['Onboarding desk', 'Team arrivals', 'My first day'][role]}</strong>
            <span className="sample">Interactive preview</span>
          </div>
          <div className="switch">
            {[BriefcaseBusiness, Users, UserRound].map((I, i) => (
              <button key={i} aria-pressed={role === i} onClick={() => setRole(i)}>
                <I />
                {roles[i]}
              </button>
            ))}
          </div>
        </div>
        <div className="preview-body">
          <div className="preview-person">
            <div className="line">
              <Avatar name="Tanmay Kalra" id="59729" size={50} />
              <div className="grow">
                <h3>{role === 2 ? 'Welcome, Tanmay' : 'Tanmay Kalra'}</h3>
                <small>
                  Direct Supply Operations <span>·</span> Starts 13 Dec
                </small>
              </div>
              <Badge>1 blocker</Badge>
            </div>
            {info.map(([label, owner, state, I, tone], i) => (
              <Row
                key={label}
                title={label}
                sub={owner}
                icon={
                  <span className={'tile ' + tone}>
                    <I />
                  </span>
                }
                end={<Badge>{state}</Badge>}
                click={() => select(i)}
              />
            ))}
          </div>
          <aside className="hint" aria-live="polite">
            <div className="line">
              <span className="glint">
                <Sparkles />
              </span>
              <strong>Ask VNORA</strong>
            </div>
            <h3>
              {
                [
                  'One laptop confirmed',
                  sent ? 'IT-42 is open' : 'Sign-in needs attention',
                  role === 0 ? 'A human decision' : 'Meet your buddy',
                ][selected]
              }
            </h3>
            <p>{info[selected][5]}</p>
            {selected === 1 ? (
              <button className="btn" onClick={() => send(!sent)}>
                {sent ? <Check /> : null}
                {sent ? 'Reset preview' : 'Create IT ticket'}
                <ArrowRight />
              </button>
            ) : (
              <button className="btn" onClick={() => select(1)}>
                Review blocker
                <ChevronRight />
              </button>
            )}
          </aside>
        </div>
      </div>
    </div>
  )
}
export function DemoLink() {
  return (
    <Link to="/demo" className="btn primary">
      Explore demo <ArrowRight />
    </Link>
  )
}
export function Landing() {
  const [menu, setMenu] = useState(false)
  return (
    <main
      className="landing"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setMenu(false)
      }}
    >
      <div className="landscape" />
      <header className="public-nav between">
        <Brand />
        <nav className={menu ? 'open' : ''} onClick={() => setMenu(false)}>
          <a href="#product">Product</a>
          <a href="#how">How it works</a>
          <a href="#governance">Governance</a>
          <Link to="/signin">Sign in</Link>
        </nav>
        <div className="line">
          <Link className="sign" to="/signin">
            Sign in
          </Link>
          <DemoLink />
          <button
            className="icon hamburger"
            aria-label="Toggle navigation"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <section className="hero">
        <Flight />
        <svg className="birds" viewBox="0 0 180 90" aria-hidden="true">
          <path d="M9 52q10 -2 16 7 3-11 15-13-11 6-14 17Q17 55 9 52M76 20q14 0 21 8 5-13 23-14-14 4-22 20Q91 25 76 20M113 60q9-2 13 4 5-9 14-8-7 3-13 12Q120 62 113 60M52 77q7-1 12 3 1-6 9-8l-9 11Z" />
        </svg>
        <div className="eyebrow">
          <Sparkles /> Onboarding assistant
        </div>
        <h1>
          Will your new hire be
          <br />
          ready on <em>day one?</em>
        </h1>
        <p>
          VNORA coordinates onboarding across HR, IT, and finance, flags blockers, and keeps approvals in
          human hands.
        </p>
        <div className="line calls">
          <DemoLink />
          <a className="btn" href="#how">
            <CirclePlay />
            See how it works
          </a>
        </div>
      </section>
      <Preview />
      <section id="how" className="story">
        <div>
          <span className="kicker">How it works</span>
          <h2>
            From accepted offer
            <br />
            to a working login.
          </h2>
        </div>
        <ol>
          {[
            [
              'Start with the right person',
              'An accepted offer starts one journey. HR checks the record and sees who owns each task.',
            ],
            [
              'Check what actually happened',
              'If a request times out, VNORA looks for a receipt before trying again. One laptop stays one laptop.',
            ],
            [
              'Clear the blocker',
              'HR confirms a sign-in ticket. The new hire and manager can follow the same ticket until IT verifies access.',
            ],
          ].map(([a, b], i) => (
            <li key={i}>
              <span>0{i + 1}</span>
              <div>
                <h3>{a}</h3>
                <p>{b}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section id="governance" className="story">
        <div>
          <span className="kicker">
            <ShieldCheck />
            Governance
          </span>
          <h2>
            Agents work,
            <br />
            humans decide.
          </h2>
        </div>
        <div>
          <p>
            Ask VNORA to raise a ticket and approve pay. It can prepare the ticket, but compensation goes to a
            named reviewer. Their decision stays tied to the exact offer they reviewed.
          </p>
          <DemoLink />
        </div>
      </section>
      <footer className="between wrap">
        <Brand />
        <span>Team Kopiko · VoyageHack 4.0</span>
        <Link className="line" to="/signin">
          Sign in <ArrowUpRight />
        </Link>
      </footer>
    </main>
  )
}
