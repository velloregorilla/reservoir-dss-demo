import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { DEFAULT_USERS, simulate } from './data.js'
import * as Scr from './screens.jsx'
import { Copilot } from './copilot.jsx'

export const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

const NAV = [
  ['Operate', [['home', 'Basin home'], ['readiness', 'Data readiness'], ['schedule', 'Release schedule'], ['whatif', 'What-if and trade-offs']]],
  ['Decide and share', [['approve', 'Review and approve'], ['publish', 'One-click publish']]],
  ['Measure', [['performance', 'Performance and MIS'], ['entitlements', 'Entitlements'], ['satellite', 'Satellite storage check']]],
  ['Configure', [['sources', 'Data sources'], ['admin', 'Basin and policies'], ['pick', 'Switch reservoir']]],
]
export const OPTS = { default: {}, A: {}, B: { preRelease: true }, C: { hedge: 0.04 } }

export default function App() {
  const [route, setRoute] = useState(() => location.hash.slice(1) || 'login')
  useEffect(() => { const f = () => setRoute(location.hash.slice(1) || 'login'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const go = r => { location.hash = r }
  const [role, setRole] = useState('Operator')
  const [users, setUsers] = useState(DEFAULT_USERS)
  const [status, setStatus] = useState('Draft')
  const [version, setVersion] = useState(3)
  const [option, setOption] = useState('default')
  const [overrides, setOverrides] = useState([{ hour: '18 Dec 08:00', outlet: 'City supply', from: 52, to: 48, reason: 'Main-line repair, municipal request' }])
  const [r2Fixed, setR2Fixed] = useState(false)
  const [published, setPublished] = useState(null)
  const [copilot, setCopilot] = useState(false)
  const [comments, setComments] = useState([])
  const S = useMemo(() => simulate(users, {}, { ...OPTS[option], r2: r2Fixed || null }), [users, option, r2Fixed])
  const simOpts = { ...OPTS[option], r2: r2Fixed || null }
  const value = { simOpts, route, go, role, setRole, users, setUsers, status, setStatus, version, setVersion, option, setOption, overrides, setOverrides, r2Fixed, setR2Fixed, published, setPublished, copilot, setCopilot, comments, setComments, S }

  if (route === 'login') return <Ctx.Provider value={value}><Scr.Login /></Ctx.Provider>
  const Screen = { pick: Scr.Picker, home: Scr.Home, readiness: Scr.Readiness, satellite: Scr.Satellite, schedule: Scr.Schedule, whatif: Scr.WhatIf, approve: Scr.Approve, publish: Scr.Publish, performance: Scr.Performance, entitlements: Scr.Entitlements, admin: Scr.Admin, sources: Scr.Sources }[route] || Scr.Home
  const tone = { Draft: 'am', Submitted: 'bl', Approved: 'gr', Published: 'gr', Returned: 'rd' }[status]
  return (
    <Ctx.Provider value={value}>
      <div className="app">
        <header className="top">
          <div className="brand"><svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13z" fill="#fff" /></svg>Reservoir Operations DSS</div>
          <span className="chip">Reservoir R · Godavari lower</span>
          <span className="chip">Schedule v{version} · <b>{status}</b></span>
          <span className="sp" />
          <button onClick={() => setCopilot(!copilot)} style={{ background: copilot ? '#fff' : undefined, color: copilot ? '#72243E' : undefined }}>✦ Copilot</button>
          <span className="chip">{role}</span>
          <button onClick={() => go('login')}>Sign out</button>
        </header>
        <nav className="nav">
          {NAV.map(([g, items]) => <div key={g}><div className="grp">{g}</div>{items.map(([r, n]) => <a key={r} href={'#' + r} className={route === r ? 'act' : ''}>{n}{(r === 'readiness' || r === 'sources') && !r2Fixed && <span className="pill rd badge">1</span>}{r === 'approve' && status === 'Submitted' && <span className="pill bl badge">1</span>}</a>)}</div>)}
          <div className="small mut" style={{ margin: '24px 10px 0' }}>Demo with simulated data. Times in IST. "Now" is Fri 18 Dec 2026, 06:00.</div>
        </nav>
        <main className="main" style={{ paddingRight: copilot ? 400 : 22 }}><Screen /></main>
        {copilot && <Copilot />}
      </div>
    </Ctx.Provider>
  )
}
