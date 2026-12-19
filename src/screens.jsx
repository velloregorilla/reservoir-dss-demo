import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Bar } from 'react-chartjs-2'
import { useApp } from './App.jsx'
import { Basin, TimeChart, Clock, buckets, val, fmt, Pill } from './components.jsx'
import { RESERVOIRS, simulate, idx, fShort, hh, fDate, dt, RULE, DEFAULT_USERS, elev, lvl, FRL_M, GROSS_MCM } from './data.js'

const NAMES = { res: 'Reservoir R (level)', r1: 'Upstream R1 release', r2: 'Upstream R2 release', ra: 'Main river S1 flow', rb: 'Tributary flow', sp: 'Spillway', inflow: 'Total inflow' }
const nameOf = (k, users) => NAMES[k] || users.find(u => u.id === k)?.name || k
const sum = (S, k, a, b) => { let s = 0; for (let t = a; t < b; t++) s += S[k][idx(t)]; return s }

/* ---------------- Login ---------------- */
export function Login() {
  const { go, setRole } = useApp()
  const [f, setF] = useState({ user: 'ae.reservoir.r', pass: '', otp: '', role: 'Operator' })
  const [err, setErr] = useState('')
  const [lvl, setLvl] = useState(false)
  const submit = e => {
    e.preventDefault()
    if (!f.user || !f.pass) return setErr('Enter your username and password.')
    if (f.otp !== '246810') return setErr('Enter the 6-digit OTP. For this demo it is 246810.')
    setErr(''); setRole(f.role); setLvl(true)
    setTimeout(() => go(f.role === 'Approver' ? 'pick' : f.role === 'Administrator' ? 'admin' : 'home'), 1300)
  }
  return (
    <div className="login">
      <div className="art">
        <div><h1 style={{ fontSize: 30 }}>Reservoir Operations DSS</h1><p style={{ opacity: .85, maxWidth: 420 }}>Hourly release schedules for the next five days, checked inputs, what-if trade-offs, one-click dissemination and efficiency reporting.</p></div>
        <svg viewBox="0 0 300 220" style={{ maxWidth: 420 }}>
          <path d="M0 200 L60 120 L110 160 L170 80 L230 150 L300 100 L300 220 L0 220z" fill="rgba(255,255,255,.12)" />
          <rect x="90" y="40" width="130" height="160" rx="6" fill="none" stroke="#fff" strokeWidth="2" />
          <rect x="90" y="83" width="130" height="117" fill="#85B7EB" opacity=".75" className={lvl ? 'fillanim' : ''} style={{ display: lvl ? 'block' : 'block' }} />
          <line x1="90" x2="220" y1="56" y2="56" stroke="#F09595" /><text x="96" y="52" fill="#fff" fontSize="10">FRL</text>
          <text x="155" y="150" fill="#fff" textAnchor="middle" fontSize="22" fontFamily="Space Grotesk">{lvl ? '315.59 m' : ''}</text>
        </svg>
        <div className="small" style={{ opacity: .8 }}>Demo build for the Vassar Labs PM case study · simulated data</div>
      </div>
      <form onSubmit={submit}>
        <h2 style={{ fontSize: 22, marginBottom: 6 }}>Sign in</h2>
        <p className="mut">Your role decides what you see first.</p>
        <label className="lb" htmlFor="u">Username</label><input id="u" type="text" style={{ width: '100%' }} value={f.user} onChange={e => setF({ ...f, user: e.target.value })} />
        <label className="lb" htmlFor="p">Password</label><input id="p" type="password" style={{ width: '100%' }} value={f.pass} onChange={e => setF({ ...f, pass: e.target.value })} placeholder="Any password for the demo" />
        <label className="lb" htmlFor="o">OTP sent to registered mobile</label><input id="o" type="text" inputMode="numeric" style={{ width: '100%' }} value={f.otp} onChange={e => setF({ ...f, otp: e.target.value })} placeholder="246810" />
        <label className="lb" htmlFor="r">Role</label>
        <select id="r" style={{ width: '100%' }} value={f.role} onChange={e => setF({ ...f, role: e.target.value })}>{['Operator', 'Approver', 'Field officer', 'Administrator'].map(r => <option key={r}>{r}</option>)}</select>
        {err && <p style={{ color: 'var(--red)', fontSize: 13, margin: '10px 0 0' }}>{err}</p>}
        <button className="pri" style={{ width: '100%', marginTop: 18 }}>{lvl ? 'Loading Reservoir R…' : 'Sign in'}</button>
        <p className="small mut" style={{ marginTop: 14 }}>EN · తెలుగు · हिन्दी · मराठी</p>
      </form>
    </div>
  )
}

/* ---------------- Picker ---------------- */
export function Picker() {
  const { go } = useApp()
  const [qs, setQ] = useState(''), [msg, setMsg] = useState('')
  return <div>
    <h1>Select reservoir</h1><p className="mut">Basin managers and approvers see every reservoir's schedule status at a glance.</p>
    <input type="text" placeholder="Search reservoir or basin" value={qs} onChange={e => setQ(e.target.value)} style={{ width: 320, margin: '6px 0 14px' }} />
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))' }}>
      {RESERVOIRS.filter(r => r.name.toLowerCase().includes(qs.toLowerCase())).map(r => <button key={r.id} className="card" style={{ textAlign: 'left', padding: 14 }} onClick={() => r.id === 'R' ? go('home') : setMsg(r.id)}>
        <div className="row" style={{ justifyContent: 'space-between' }}><h3>{r.name}</h3><Pill tone={r.tone}>{r.status}</Pill></div>
        <div className="bar" style={{ margin: '10px 0 6px' }}><i style={{ width: r.level + '%', background: '#378ADD' }} /></div>
        <div className="small mut">Live storage {r.level}% · {r.mode}</div>
        {msg === r.id && <div className="small" style={{ marginTop: 6, color: 'var(--amb)' }}>This demo has simulated data for Reservoir R only.</div>}
      </button>)}
    </div>
  </div>
}

/* ---------------- Home ---------------- */
function useTimeline(defStart = 0, defWin = 120) {
  const [mode, setMode] = useState('H'), [start, setStart] = useState(defStart), [win, setWin] = useState(defWin)
  const B = useMemo(() => buckets(mode, start, win), [mode, start, win])
  const [pos, setPos] = useState(0)
  useEffect(() => { const p = B.findIndex(b => b.t1 > 0 && b.t0 <= 0); setPos(p < 0 ? 0 : p) }, [B])
  const [play, setPlay] = useState(false)
  useEffect(() => { if (!play) return; const id = setInterval(() => setPos(p => { if (p >= B.length - 1) { setPlay(false); return p } return p + 1 }), mode === 'D' ? 700 : Math.max(40, Math.min(150, 9000 / B.length))); return () => clearInterval(id) }, [play, B, mode])
  return { mode, setMode, start, setStart, win, setWin, B, pos, setPos, play, setPlay, b: B[pos] }
}
function TimeControls({ tl }) {
  return <div>
    <span className="lb" style={{ marginTop: 0 }}>View</span>
    <div className="seg"><button className={tl.mode === 'H' ? 'on' : ''} onClick={() => tl.setMode('H')}>Hourly</button><button className={tl.mode === 'D' ? 'on' : ''} onClick={() => tl.setMode('D')}>Daily</button></div>
    <label className="lb">Start from</label>
    <select style={{ width: '100%' }} value={tl.start} onChange={e => tl.setStart(+e.target.value)}><option value={-720}>1 month ago</option><option value={-168}>1 week ago</option><option value={-24}>Yesterday</option><option value={0}>Now</option><option value={24}>Tomorrow</option></select>
    <label className="lb">Window</label>
    <select style={{ width: '100%' }} value={tl.win} onChange={e => tl.setWin(+e.target.value)}><option value={24}>24 hours</option><option value={120}>5 days</option><option value={168}>7 days</option><option value={720}>30 days</option></select>
    {tl.start + tl.win > 168 && <p className="small" style={{ color: 'var(--red)' }}>Forecast runs 7 days ahead. Window trimmed.</p>}
    <span className="lb">Period</span><div className="small">{fShort(tl.B[0].t0)}{tl.mode === 'H' ? ', ' + hh(tl.B[0].t0) : ''} to {fShort(tl.B[tl.B.length - 1].t1)}{tl.mode === 'H' ? ', ' + hh(tl.B[tl.B.length - 1].t1) : ''} · {tl.B.length} {tl.mode === 'H' ? 'hours' : 'days'}</div>
  </div>
}
function Player({ tl }) {
  return <div className="row" style={{ margin: '10px 0' }}>
    <button className="pri" onClick={() => { if (tl.pos >= tl.B.length - 1) tl.setPos(0); tl.setPlay(!tl.play) }} style={{ minWidth: 80 }}>{tl.play ? 'Pause' : '▶ Play'}</button>
    <input type="range" min="0" max={tl.B.length - 1} value={tl.pos} onChange={e => { tl.setPlay(false); tl.setPos(+e.target.value) }} style={{ flex: 1 }} aria-label="Step" />
    <span className="small mut" style={{ minWidth: 100, textAlign: 'right' }}>Step {tl.pos + 1} of {tl.B.length}</span>
  </div>
}
export function Home() {
  const { S, users, go, r2Fixed, status } = useApp()
  const tl = useTimeline()
  const [sel, setSel] = useState('res')
  const b = tl.b; if (!b) return null
  const L = val(S, 'L', b, tl.mode), inf = val(S, 'inflow', b, tl.mode), out = val(S, 'out', b, tl.mode), sp = val(S, 'sp', b, tl.mode)
  const R = val(S, 'rain', b, tl.mode), rh = tl.mode === 'H' ? R : R / 24
  const short = users.filter(u => val(S, u.id, b, tl.mode) < val(S, 'd_' + u.id, b, tl.mode) * 0.95)
  const st = L > 95 ? ['Near FRL', 'rd'] : short.length ? ['Supply shortfall', 'rd'] : sp > 0.5 ? ['Spilling above rule curve', 'am'] : rh > 12 ? ['Heavy rain', 'am'] : ['Normal', 'gr']
  const modeName = rh > 12 || L > RULE ? 'Flood watch' : 'Normal supply (post-monsoon)'
  const k = sel === 'res' ? 'L' : sel
  return <div>
    <Clock b={b} mode={tl.mode} modeName={modeName} />
    <div className="grid" style={{ gridTemplateColumns: '180px minmax(0,1fr)' }}>
      <div className="card"><TimeControls tl={tl} />
        <span className="lb">Schedule</span><Pill tone={status === 'Published' ? 'gr' : 'am'}>v3 · {status}</Pill>
        <div className="grid" style={{ marginTop: 12 }}><button onClick={() => go('readiness')}>Data readiness</button><button onClick={() => go('schedule')}>Schedule table</button><button onClick={() => go('whatif')}>What-if</button></div>
      </div>
      <div className="card" style={{ padding: 8 }}><Basin S={S} b={b} mode={tl.mode} users={users} sel={sel} onSelect={setSel} /></div>
    </div>
    <Player tl={tl} />
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))' }}>
        <div className="kpi"><div className="l">Water level{tl.mode === 'D' ? ', end of day' : ''}</div><div className="v">{lvl(L)}</div><div className="small mut">{L.toFixed(0)}% of live storage · {Math.abs(elev(RULE) - elev(L)).toFixed(2)} m {L < RULE ? 'below' : 'above'} rule curve</div></div>
        <div className="kpi"><div className="l">Inflow / release</div><div className="v" style={{ fontSize: 16 }}>{fmt(inf, tl.mode)}<br />{fmt(out, tl.mode)}</div></div>
        <div className="kpi"><div className="l">Status</div><Pill tone={st[1]}>{st[0]}</Pill></div>
        <div className="kpi"><div className="l">Alerts</div>
          <div className="row" style={{ gap: 6, marginTop: 4 }}><span className="pill am">Heavy rain 20 Dec</span>{!r2Fixed && <a href="#readiness" className="pill rd">R2 forecast stale</a>}<a href="#satellite" className="pill gr">Satellite agrees 1.8%</a></div></div>
        <div className="kpi"><div className="l">Last 7 days</div><div className="row" style={{ gap: 6, marginTop: 4 }}><span className="pill gr">Demand 98%</span><span className="pill gr">Commitments 100%</span><span className="pill am">Spill 0.4 MCM</span></div></div>
    </div>
    <div className="card" style={{ marginTop: 12 }}><div className="row" style={{ justifyContent: 'space-between' }}><h3>{nameOf(sel, users)}: actual, forecast and range</h3><span className="small mut">Click any element in the basin to chart it · click the chart to jump to that hour</span></div>
      <TimeChart S={S} B={tl.B} mode={tl.mode} k={k} demandKey={users.find(u => u.id === sel) ? 'd_' + sel : null} levels={sel === 'res'} at={b.t0} onPick={tl.setPos} /></div>
  </div>
}

/* ---------------- Readiness ---------------- */
export function Readiness() {
  const { S, go, r2Fixed, setR2Fixed, version } = useApp()
  const now = k => Math.round(S[k][idx(0)]) + ' m³/s'
  const [sel, setSel] = useState('r2'), [modal, setModal] = useState(false), [sent, setSent] = useState(false), [ov, setOv] = useState(false), [reason, setReason] = useState(''), [err, setErr] = useState('')
  const [entry, setEntry] = useState({ val: String(Math.round(S.r2[idx(-1)])), note: 'Phone confirmation from R2 Executive Engineer' })
  const B = buckets('H', -48, 168)
  const rows = [
    { id: 'r1', input: 'Upstream R1 release', c: 'C1', cur: now('r1'), fc: '✓', src: 'R1 DSS API', upd: '05:40', type: 'Telemetric', comp: '100%', conf: 'High', st: ['Ready', 'gr'] },
    { id: 'r2', input: 'Upstream R2 release', c: 'C1', cur: r2Fixed ? r2Fixed + ' m³/s' : Math.round(S.r2[idx(-12)]) + ' m³/s', fc: r2Fixed ? '✓ manual' : '✗ last 17 Dec', src: r2Fixed ? 'Manual entry' : 'Email file', upd: r2Fixed ? '06:12' : '17 Dec 18:10', type: 'Manual', comp: r2Fixed ? '100%' : '60%', conf: 'Medium', st: r2Fixed ? ['Ready (manual)', 'am'] : ['Stale', 'rd'] },
    { id: 'ra', input: 'Main river S1', c: 'C2', cur: now('ra'), fc: '✓ 90/75/50%', src: 'CWC gauge + ML forecast', upd: '05:55', type: 'Telemetric', comp: '98%', conf: 'Rating curve R² 0.96 · NSE 0.81', st: ['Ready', 'gr'] },
    { id: 'rb', input: 'Tributary', c: 'C2', cur: now('rb'), fc: '✓ 90/75/50%', src: 'State gauge + ML forecast', upd: '05:50', type: 'Telemetric', comp: '96%', conf: 'NSE 0.74', st: ['Ready', 'gr'] },
    { id: 'rain', input: 'Rainfall', c: '', cur: S.rain[idx(0)].toFixed(0) + ' mm/h', fc: '✓', src: 'IMD + rain gauges', upd: '05:30', type: 'Telemetric', comp: '100%', conf: 'High', st: ['Ready', 'gr'] },
    { id: 'irr', input: 'Demands D1 to D5', c: 'C3', cur: '✓', fc: '✓ 4 of 5', src: 'Indent portal + crop map', upd: '17 Dec 16:00', type: 'Portal + AI', comp: '90%', conf: 'Irrigation indent 18% above crop-map need', st: ['Check', 'am'] },
    { id: 'r3', input: 'Commitments S4, S5', c: 'C4', cur: '✓', fc: '✓', src: 'Policy store', upd: 'Award 2014', type: 'Rule', comp: '100%', conf: 'High', st: ['Ready', 'gr'] },
    { id: 'sat', input: 'Storage check (satellite)', c: '', cur: '312 MCM', fc: '-', src: 'SAR 16 Dec 18:20', upd: '16 Dec', type: 'AI', comp: '100%', conf: 'Gauge difference 1.8%', st: ['Agrees', 'gr'] },
  ]
  const ready = rows.filter(r => r.st[1] !== 'rd').length
  const save = () => { if (!entry.val || isNaN(+entry.val)) return setErr('Enter the release in m³/s.'); if (!entry.note) return setErr('Add a reason for the manual entry.'); if (!(+entry.val >= 1 && +entry.val <= 2000)) return setErr('Release must be between 1 and 2,000 m³/s.'); setR2Fixed(+entry.val); setModal(false); setErr('') }
  const blocked = !r2Fixed && !ov
  return <div>
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}><div><h1>Data readiness</h1><div className="mut">Run 06:00, Friday 18 December 2026 · answers concerns C1 to C4</div></div><Pill tone={blocked ? 'rd' : 'gr'}>{ready} of {rows.length} inputs ready</Pill></div>
    <div className="card" style={{ padding: 0, overflowX: 'auto' }}><table><thead><tr><th>Input</th><th>Concern</th><th>Current</th><th>Forecast 120 h</th><th>Source</th><th>Last updated</th><th>Type</th><th>Complete</th><th>Confidence</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>{rows.map(r => <tr key={r.id} className={'click ' + (sel === r.id ? 'sel' : '')} onClick={() => r.id === 'sat' ? go('satellite') : setSel(r.id)}>
        <td><b>{r.input}</b></td><td>{r.c}</td><td>{r.cur}</td><td>{r.fc}</td><td>{r.src}</td><td>{r.upd}</td><td>{r.type === 'AI' || r.type === 'Portal + AI' ? <span className="pill pk">{r.type}</span> : r.type}</td><td>{r.comp}</td><td className="small">{r.conf}</td><td><Pill tone={r.st[1]}>{r.st[0]}</Pill></td>
        <td onClick={e => e.stopPropagation()}>{r.id === 'r2' && !r2Fixed && <div className="row" style={{ gap: 4 }}><button onClick={() => setSent(true)}>{sent ? 'Requested ✓' : 'Request'}</button><button onClick={() => setModal(true)}>Enter</button><button onClick={() => go('sources')}>Feed</button></div>}{r.id === 'sat' && <button onClick={() => go('satellite')}>View</button>}{r.id === 'irr' && <button onClick={() => go('entitlements')}>Compare</button>}</td></tr>)}</tbody></table></div>
    <div className="grid" style={{ gridTemplateColumns: '2fr 1fr', marginTop: 12 }}>
      <div className="card"><h3>{rows.find(r => r.id === sel)?.input}: last 2 days and forecast</h3>
        {sel === 'r2' && !r2Fixed && <p className="small" style={{ color: 'var(--red)', margin: 0 }}>No forecast received after 17 Dec 18:00. The schedule cannot plan R2's contribution.</p>}
        <TimeChart S={S} B={B} mode="H" k={['r1', 'r2', 'ra', 'rb', 'rain'].includes(sel) ? sel : sel === 'irr' ? 'irr' : 'r3'} demandKey={sel === 'irr' ? 'd_irr' : null} height={200} /></div>
      <div className="card"><h3>Generate schedule</h3>
        {blocked ? <><p className="small">Generation is blocked while a mandatory input is red.</p><button disabled>Generate schedule</button><p className="small mut" style={{ marginTop: 10 }}>Approver override</p><input type="text" placeholder="Reason for running with a red input" value={reason} onChange={e => setReason(e.target.value)} style={{ width: '100%' }} /><button style={{ marginTop: 6 }} onClick={() => reason.trim().length > 5 ? (setOv(true), setErr('')) : setErr('Write a reason of at least 6 characters.')}>Override and allow</button>{err && !modal && <p className="small" style={{ color: 'var(--red)', margin: '6px 0 0' }}>{err}</p>}</>
          : <><p className="small">All mandatory inputs are usable{ov ? ' (approver override recorded)' : ''}. AI-derived values show their confidence.</p><button className="pri" onClick={() => go('schedule')}>Generate schedule v{version}</button></>}
      </div></div>
    {modal && <div className="modal" onClick={() => setModal(false)}><div className="box" onClick={e => e.stopPropagation()}><h2>Enter R2 release manually</h2><p className="small mut">Manual values are tagged everywhere they are used.</p>
      <label className="lb">Release for next 120 hours (m³/s, flat)</label><input type="text" value={entry.val} onChange={e => setEntry({ ...entry, val: e.target.value })} />
      <label className="lb">Reason</label><textarea style={{ width: '100%' }} rows="2" value={entry.note} onChange={e => setEntry({ ...entry, note: e.target.value })} />
      {err && <p className="small" style={{ color: 'var(--red)' }}>{err}</p>}
      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12 }}><button onClick={() => setModal(false)}>Cancel</button><button className="pri" onClick={save}>Save manual entry</button></div></div></div>}
  </div>
}

/* ---------------- Satellite ---------------- */
export function Satellite() {
  return <div>
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}><div><h1>Satellite storage check</h1><div className="mut">Reservoir R · SAR scene 16 Dec 2026, 18:20 IST</div></div><Pill tone="gr">Gauge and satellite agree</Pill></div>
    <div className="grid" style={{ gridTemplateColumns: '1.2fr 1fr 1fr' }}>
      <div className="card"><h3>SAR scene with detected water boundary</h3>
        <svg viewBox="0 0 300 190" width="100%"><defs><pattern id="sp" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#7b806d" /><circle cx="1" cy="1" r=".6" fill="#8d927d" /></pattern></defs><rect width="300" height="190" fill="url(#sp)" />
          <path d="M40 120 C55 50 140 25 200 55 C250 80 245 140 190 155 C130 172 60 165 40 120z" fill="#1d3a73" /><path d="M200 55 C230 40 270 30 290 20" stroke="#1d3a73" strokeWidth="6" fill="none" />
          <path d="M40 120 C55 50 140 25 200 55 C250 80 245 140 190 155 C130 172 60 165 40 120z" fill="none" stroke="#5DCAA5" strokeWidth="2" /><text x="8" y="182" fill="#fff" fontSize="10">Sentinel-1 / NISAR · HH and HV bands · works through cloud</text></svg></div>
      <div className="card"><h3>Two independent methods</h3><table><tbody><tr><td>U-Net segmentation</td><td><b>118.4 km²</b></td></tr><tr><td>Statistical test on HH/HV (likelihood ratio, calibrated on held-out pixels)</td><td><b>117.9 km²</b></td></tr><tr><td>Pixel agreement</td><td><b>99.4%</b> <Pill tone="gr">Trusted</Pill></td></tr></tbody></table><p className="small mut">High agreement lets the model be trusted on scenes with no ground truth.</p></div>
      <div className="card"><h3>Storage comparison</h3><table><tbody><tr><td>From area-capacity table</td><td><b>312 MCM</b></td></tr><tr><td>From level gauge (315.59 m)</td><td><b>306 MCM</b></td></tr><tr><td>Difference</td><td><b>1.8%</b> <Pill tone="gr">OK</Pill></td></tr></tbody></table><p className="small mut">Amber above 5%, red above 10%. Disagreement flags data readiness before the schedule runs.</p></div>
    </div>
    <div className="card" style={{ marginTop: 12 }}><h3>Tank cascade without telemetry · T-12 (212 tanks)</h3><div className="row"><Pill tone="gr">195 estimated, high confidence</Pill><Pill tone="am">14 low confidence (small area)</Pill><Pill tone="rd">3 gauge readings disagree</Pill></div>
      <table style={{ marginTop: 10 }}><thead><tr><th>Tank</th><th>Gauge</th><th>Satellite estimate</th><th>Difference</th><th>Status</th></tr></thead><tbody>
        {[['Tank 041', '0.82 MCM', '0.80 MCM', '2%', 'gr'], ['Tank 117', '-', '0.34 MCM', 'No gauge', 'bl'], ['Tank 158', '1.10 MCM', '0.71 MCM', '35%', 'rd'], ['Tank 203', '-', '0.05 MCM', 'Low confidence', 'am']].map(r => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td><td><Pill tone={r[4]}>{r[4] === 'rd' ? 'Check gauge' : r[4] === 'gr' ? 'Agrees' : r[4] === 'bl' ? 'Satellite used' : 'Review'}</Pill></td></tr>)}</tbody></table></div>
  </div>
}

/* ---------------- Schedule ---------------- */
export function Schedule() {
  const { S, users, status, setStatus, version, overrides, setOverrides, go, option , simOpts } = useApp()
  const B = buckets('H', 0, 120)
  const [all, setAll] = useState(false), [edit, setEdit] = useState(null), [err, setErr] = useState('')
  const cols = [...users, { id: 'sp', name: 'Spillway' }]
  const rows = B.slice(0, all ? 120 : 24)
  const ovMap = Object.fromEntries(overrides.map(o => [o.hour + '|' + o.outlet, o]))
  const csv = () => {
    const head = ['Date', 'Hour', ...cols.map(c => c.name), 'Level (m)'].join(',')
    const body = B.map(b => [fShort(b.t0), hh(b.t0), ...cols.map(c => Math.round(S[c.id][idx(b.t0)])), elev(S.L[idx(b.t0)]).toFixed(2)].join(',')).join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([head + '\n' + body], { type: 'text/csv' })); a.download = `reservoir-R-schedule-v${version}.csv`; a.click()
  }
  const day = d => cols.map(c => `${c.name.split(' ')[0].toLowerCase()} ${(sum(S, c.id, d * 24, d * 24 + 24) * 0.0036).toFixed(1)}`).join(' · ')
  const sop = useMemo(() => simulate(users, {}, { sop: true, r2: simOpts.r2 }), [users, simOpts.r2])
  const sopMax = Math.max(...sop.L.slice(idx(0), idx(120))), dssMax = Math.max(...S.L.slice(idx(0), idx(120)))
  const peak = s => Math.max(...s.sp.slice(idx(0), idx(120)).map((v, i) => v + s.eco[idx(i)] + s.r3[idx(i)]))
  const spill = sum(S, 'sp', 0, 120) * 0.0036
  const saveEdit = () => { if (!edit.reason) return setErr('Choose a reason code.'); setOverrides([...overrides.filter(o => !(o.hour === edit.hour && o.outlet === edit.outlet)), edit]); setEdit(null); setErr('') }
  return <div>
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
      <div><h1>Release schedule v{version}</h1><div className="mut">Generated 06:04 · Friday 18 December 2026 · option {option === 'default' ? 'policy default' : option} · <span className="pill gy">Day 1 firm · days 2 to 5 indicative</span></div></div>
      <div className="row"><button onClick={csv}>Export CSV</button><button onClick={() => go('whatif')}>Run what-if</button><button className="pri" disabled={status !== 'Draft' && status !== 'Returned'} onClick={() => { setStatus('Submitted'); go('approve') }}>{status === 'Draft' || status === 'Returned' ? 'Submit for approval' : status}</button></div>
    </div>
    <div className="card"><h3>Projected level against bands (75% dependable inflow)</h3><TimeChart S={S} B={B} mode="H" k="L" levels height={200} /></div>
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', marginTop: 12 }}>
      <div className="card"><h3>Plausibility and policy checks</h3><div className="row" style={{ gap: 6 }}><Pill tone="gr">Mass balance OK</Pill><Pill tone="gr">Outlet capacity OK</Pill><Pill tone="gr">Ramp rate within 40 m³/s per hour</Pill><Pill tone={spill > 0 ? 'am' : 'gr'}>{spill > 0 ? `Spill ${spill.toFixed(1)} MCM on 20 to 21 Dec` : 'No spill'}</Pill><Pill tone="am">Turbine no-go band 20 Dec 02:00</Pill></div></div>
      <div className="card"><h3>Applied</h3><div className="small">Mode: Normal supply · Rule curve v2026.1 · Curtailment ladder v3 · Policy pack AP-Godavari v4 · Inputs as of 06:00 · Inflow case: 75% dependable</div></div>
      <div className="card"><h3>Versus standard operating policy</h3><table><tbody><tr><td></td><th>DSS</th><th>Standard policy</th></tr><tr><td>Highest level</td><td>{lvl(dssMax)}</td><td>{lvl(sopMax)}</td></tr><tr><td>Flood cushion below FRL</td><td>{(FRL_M - elev(dssMax)).toFixed(2)} m</td><td>{(FRL_M - elev(sopMax)).toFixed(2)} m</td></tr><tr><td>Peak river release</td><td>{Math.round(peak(S))} m³/s</td><td>{Math.round(peak(sop))} m³/s</td></tr></tbody></table><div className="small mut">Standard policy stores everything and spills only near FRL, leaving no room for the next storm.</div></div>
    </div>
    <div className="card" style={{ marginTop: 12, padding: 0, overflowX: 'auto' }}>
      <table><thead><tr><th>Date, hour (IST)</th>{cols.map(c => <th key={c.id}>{c.name} (m³/s)</th>)}<th>Level (m)</th><th>Firm</th></tr></thead>
        <tbody>{rows.map(b => { const key = `${fShort(b.t0)} ${hh(b.t0)}`; return <tr key={b.t0}><td>{key}</td>{cols.map(c => { const o = ovMap[key + '|' + c.name]; const v = o ? o.to : Math.round(S[c.id][idx(b.t0)]); return <td key={c.id} style={{ cursor: 'pointer', background: o ? '#FAEEDA' : undefined }} title="Click to override" onClick={() => setEdit({ hour: key, outlet: c.name, from: Math.round(S[c.id][idx(b.t0)]), to: v, reason: o?.reason || '' })}>{v}{o ? ' ✎' : ''}</td> })}<td>{elev(S.L[idx(b.t0)]).toFixed(2)}</td><td>{b.t0 < 24 ? <Pill tone="bl">Firm</Pill> : <span className="small mut">Indicative</span>}</td></tr> })}</tbody></table>
      <div className="row" style={{ padding: 10, justifyContent: 'space-between' }}><span className="small mut">Daily totals 18 Dec (MCM): {day(0)}</span><button onClick={() => setAll(!all)}>{all ? 'Show first 24 hours' : 'Show all 120 hours'}</button></div>
    </div>
    {edit && <div className="modal" onClick={() => setEdit(null)}><div className="box" onClick={e => e.stopPropagation()}><h2>Override {edit.outlet}, {edit.hour}</h2><p className="small mut">Model value {edit.from} m³/s. Checks rerun after saving.</p>
      <label className="lb">New release (m³/s)</label><input type="text" value={edit.to} onChange={e => setEdit({ ...edit, to: +e.target.value || 0 })} />
      <label className="lb">Reason code</label><select value={edit.reason} onChange={e => setEdit({ ...edit, reason: e.target.value })} style={{ width: '100%' }}><option value="">Choose…</option><option>Main-line repair, municipal request</option><option>Canal maintenance</option><option>Gate fault</option><option>Festival demand</option><option>Flood safety</option></select>
      {err && <p className="small" style={{ color: 'var(--red)' }}>{err}</p>}
      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12 }}><button onClick={() => setEdit(null)}>Cancel</button><button className="pri" onClick={saveEdit}>Save override</button></div></div></div>}
  </div>
}

/* ---------------- What-if ---------------- */
export function WhatIf() {
  const { S, users, option, setOption, setVersion, setStatus, version, go, simOpts } = useApp()
  const keys = [['r1', 'Upstream R1'], ['r2', 'Upstream R2'], ['ra', 'Main river S1'], ...users.map(u => [u.id, u.name])]
  const [fac, setFac] = useState({ r1: 20, irr: -10 }), [custom, setCustom] = useState(null), [choice, setChoice] = useState(option === 'default' ? 'B' : option), [reason, setReason] = useState(''), [err, setErr] = useState(''), [done, setDone] = useState(false), [win, setWin] = useState('all'), [ran, setRan] = useState(null)
  const B = buckets('H', 0, 120)
  const run = () => { setCustom(simulate(users, Object.fromEntries(Object.entries(fac).map(([k, v]) => [k, 1 + v / 100])), { ...simOpts, ...(win === 'mid' ? { win: [18, 90] } : {}) })); setRan({ fac: { ...fac }, win }) }
  const rng = (s, k) => s[k].slice(idx(0), idx(120))
  const metric = s => [
    ['Highest level', Math.max(...rng(s, 'L')), v => lvl(v), (a, b) => (elev(b) - elev(a)).toFixed(2) + ' m'],
    ['End level (23 Dec)', s.L[idx(119)], v => lvl(v), (a, b) => (elev(b) - elev(a)).toFixed(2) + ' m'],
    ['Flood cushion below FRL', FRL_M - elev(Math.max(...rng(s, 'L'))), v => v.toFixed(2) + ' m', (a, b) => (b - a).toFixed(2) + ' m'],
    ['Spill', sum(s, 'sp', 0, 120) * 0.0036, v => v.toFixed(1) + ' MCM', (a, b) => (b - a).toFixed(1) + ' MCM'],
    ['Peak river release', Math.max(...rng(s, 'sp').map((x, i) => x + rng(s, 'eco')[i] + rng(s, 'r3')[i])), v => Math.round(v) + ' m³/s', (a, b) => Math.round(b - a) + ' m³/s'],
    ['Total inflow', sum(s, 'inflow', 0, 120) * 0.0036, v => v.toFixed(0) + ' MCM', (a, b) => (b - a).toFixed(0) + ' MCM'],
    ['Demand met (all users)', users.reduce((t, u) => t + sum(s, u.id, 0, 120), 0) / users.reduce((t, u) => t + sum(s, 'd_' + u.id, 0, 120), 0) * 100, v => v.toFixed(0) + '%', (a, b) => (b - a).toFixed(0) + ' pts'],
  ]
  const mp = metric(S), mc = custom ? metric(custom) : null
  const changed = ran ? Object.entries(ran.fac).filter(([, v]) => v).map(([k, v]) => `${keys.find(x => x[0] === k)?.[1] || k} ${v > 0 ? '+' : ''}${v}%`).join(', ') || 'no change' : ''
  const decide = () => { if (reason.trim().length < 10) return setErr('Write a short reason (at least 10 characters). It goes to the approver.'); setOption(choice); setVersion(version + 1); setStatus('Draft'); setDone(true); setErr('') }
  const T = [['End level', lvl(81), lvl(84), lvl(78), lvl(82)], ['Spill risk (50% dependable case)', ['18%', 'am'], ['32%', 'rd'], ['4%', 'gr'], ['20%', 'am']], ['City supply met', '100%', '100%', '100%', '100%'], ['Irrigation met', '100%', '100%', '100% now; 95% in March', '96% now; 96% in March'], ['Commitment to R3', '100%', '100%', '100%', '100%'], ['Peak downstream flow', '310 m³/s', '720 m³/s', '420 m³/s', '300 m³/s'], ['Max shortfall to June (90% dependable)', '22%', '12%', '25%', ['9%', 'gr']], ['Generation (5 days)', '1.1 GWh', '1.0 GWh', '1.3 GWh', '1.0 GWh']]
  return <div>
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}><div><h1>What-if and trade-offs</h1><div className="mut">Base: schedule v{version} · concern C6</div></div><Pill tone="rd">Conflict detected: space (flood cushion vs storage) · binding constraint: rule curve on 20 Dec</Pill></div>
    <div className="grid" style={{ gridTemplateColumns: '280px minmax(0,1fr)' }}>
      <div className="card"><h3>Adjust inputs (% change)</h3>
        {keys.map(([k, n]) => <div key={k} style={{ marginBottom: 6 }}><div className="row small" style={{ justifyContent: 'space-between' }}><span>{n}</span><b>{(fac[k] || 0) > 0 ? '+' : ''}{fac[k] || 0}%</b></div><input type="range" min="-50" max="50" step="5" value={fac[k] || 0} onChange={e => setFac({ ...fac, [k]: +e.target.value })} style={{ width: '100%' }} /></div>)}
        <label className="lb">Apply to</label><select style={{ width: '100%' }} value={win} onChange={e => setWin(e.target.value)}><option value="all">Whole window (18 to 23 Dec)</option><option value="mid">19 to 21 Dec only</option></select>
        <div className="row" style={{ marginTop: 10 }}><button className="pri" onClick={run}>Run scenario</button><button onClick={() => { setFac({}); setCustom(null); setRan(null) }}>Reset</button></div>
        {custom && <div className="small mut" style={{ marginTop: 10 }}>Last run: {changed} · {ran.win === 'mid' ? '19 to 21 Dec' : 'whole window'}</div>}
      </div>
      <div className="grid">
        <div className="card"><h3>Projected level: plan vs your scenario</h3><TimeChart S={S} B={B} mode="H" k="L" levels height={220} yMin={312} extra={custom ? [{ label: 'Your scenario', S: custom, k: 'L', borderColor: '#D4537E', borderWidth: 2 }] : []} />
          {mc ? <table style={{ marginTop: 8 }}><thead><tr><th>Result (next 5 days)</th><th>Current plan</th><th>Your scenario</th><th>Change</th></tr></thead><tbody>{mp.map((r, i) => <tr key={r[0]}><td>{r[0]}</td><td>{r[2](r[1])}</td><td><b>{r[2](mc[i][1])}</b></td><td>{(() => { const d = r[3](r[1], mc[i][1]); return /^-?0(\.0+)?( |$)/.test(d) ? <span className="mut">no change</span> : (d[0] === '-' ? d : '+' + d) })()}</td></tr>)}</tbody></table>
            : <p className="small mut" style={{ margin: '8px 0 0' }}>Move the sliders and press Run scenario to compare with the current plan.</p>}</div>
        <div className="card" style={{ overflowX: 'auto' }}><h3>Trade-off card · 75% dependable inflow (hover a value in the product to see 90% and 50% cases)</h3>
          <table><thead><tr><th>Measure (5 days)</th><th>Policy default</th><th>A: hold for rabi</th><th>B: pre-release 15 MCM</th><th>C: hedged</th></tr></thead>
            <tbody>{T.map(r => <tr key={r[0]}><td>{r[0]}</td>{r.slice(1).map((c, i) => <td key={i}>{Array.isArray(c) ? <Pill tone={c[1]}>{c[0]}</Pill> : c}</td>)}</tr>)}</tbody></table>
          <p className="small mut">Option C spreads the projected late-season shortage now, lowering the maximum shortfall from 22% to 9%. Option B lowers spill risk ahead of the forecast heavy rain on 20 Dec.</p>
          <div className="row"><span className="small"><b>Decision:</b></span>{['default', 'A', 'B', 'C'].map(o => <button key={o} className={choice === o ? 'on' : ''} onClick={() => setChoice(o)}>{o === 'default' ? 'Keep default' : 'Choose ' + o}</button>)}</div>
          <textarea rows="2" style={{ width: '100%', marginTop: 8 }} placeholder="Reason for the approver" value={reason} onChange={e => { setReason(e.target.value); setErr('') }} />
          {err && <p className="small" style={{ color: 'var(--red)', margin: 0 }}>{err}</p>}
          <div className="row" style={{ marginTop: 8 }}><button className="pri" onClick={decide}>Promote to draft schedule</button>{done && <><Pill tone="gr">Saved as v{version} draft · departures from policy go to the approver</Pill><button onClick={() => go('schedule')}>Open schedule</button></>}</div>
        </div>
      </div></div>
  </div>
}

/* ---------------- Approve ---------------- */
export function Approve() {
  const { S, status, setStatus, version, option, overrides, r2Fixed, comments, setComments, go } = useApp()
  const [c, setC] = useState(''), [err, setErr] = useState('')
  const rel = (sum(S, 'out', 0, 120) * 0.0036).toFixed(0)
  const B = buckets('H', 0, 120)
  return <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px', alignItems: 'start' }}>
    <div><h1>Review and approve</h1><p className="mut">The Superintending Engineer receives a push notification and approves from a phone. Only items that need judgement are shown.</p>
      <div className="card"><h3>Status</h3><div className="row">{['Draft', 'Submitted', 'Approved', 'Published'].map((s, i) => <React.Fragment key={s}><Pill tone={s === status ? 'bl' : ['Draft', 'Submitted', 'Approved', 'Published'].indexOf(status) > i ? 'gr' : 'gy'}>{s}</Pill>{i < 3 && <span className="mut">→</span>}</React.Fragment>)}</div>
        {status === 'Draft' && <p className="small">Nothing to approve yet. <a href="#schedule">Submit the schedule</a> first.</p>}
        {status === 'Approved' && <div className="row" style={{ marginTop: 10 }}><Pill tone="gr">Approved and locked</Pill><button className="pri" onClick={() => go('publish')}>Go to publish</button></div>}
        {comments.length > 0 && <div style={{ marginTop: 10 }}>{comments.map((x, i) => <div key={i} className="small">↩ Returned: {x}</div>)}</div>}</div>
    </div>
    <div className="phone">
      <div className="row" style={{ justifyContent: 'space-between' }}><b>Approval</b><span className="small mut">06:35</span></div>
      <div className="small mut">Reservoir R · schedule v{version} · submitted by AE (Operator) 06:30</div>
      <div className="card" style={{ marginTop: 10 }}><h3>Summary</h3><div className="small">Release {rel} MCM over 5 days · end level {lvl(S.L[idx(119)])} · city and commitments 100%</div></div>
      <div className="card" style={{ marginTop: 8 }}><h3>Needs attention</h3><div className="row" style={{ gap: 5 }}>{option !== 'default' && <Pill tone="am">Option {option} chosen</Pill>}{overrides.map((o, i) => <Pill key={i} tone="am">Override: {o.outlet} {o.hour.split(' ').slice(-1)}</Pill>)}{r2Fixed && <Pill tone="rd">R2 input manual</Pill>}<Pill tone="am">Spill risk 20 Dec</Pill></div></div>
      <div className="card" style={{ marginTop: 8, padding: 6 }}><TimeChart S={S} B={B} mode="D" k="L" levels height={130} /></div>
      <textarea rows="2" style={{ width: '100%', marginTop: 8 }} placeholder="Comment (needed to return)" value={c} onChange={e => { setC(e.target.value); setErr('') }} />
      {err && <p className="small" style={{ color: 'var(--red)', margin: 0 }}>{err}</p>}
      <div className="row" style={{ marginTop: 8 }}>
        <button disabled={status !== 'Submitted'} onClick={() => { if (!c.trim()) return setErr('Add a comment for the operator.'); setComments([...comments, c]); setC(''); setStatus('Returned') }}>Return</button>
        <button className="pri" disabled={status !== 'Submitted'} onClick={() => setStatus('Approved')} style={{ flex: 1 }}>Approve v{version}</button></div>
      {status !== 'Submitted' && <p className="small mut" style={{ marginTop: 8 }}>{status === 'Approved' || status === 'Published' ? 'Approved. Version locked.' : 'Waiting for the operator to submit.'}</p>}
    </div>
  </div>
}

/* ---------------- Publish ---------------- */
export function Publish() {
  const { status, setStatus, version, published, setPublished } = useApp()
  const aud = [['Field officers (12)', 'App, WhatsApp', 'Telugu', 'Branch 3 canal: 100 m³/s from 19 Dec 06:00 to 18:00, 70 m³/s at night. Confirm gate setting in the app.'], ['Farmers and WUAs (8,400)', 'SMS, voice call', 'Telugu', 'Water reaches Branch 3 from 19 Dec, 06:00. Next turn 22 Dec. Reply HELP for questions.'], ['Downstream R3 operator', 'API, email PDF', 'English', 'Hourly release to S5 for 18 to 23 Dec attached (JSON and PDF). Day 1 firm.'], ['District administration', 'Email', 'English', 'Bulletin: no flood release planned; heavy rain forecast 20 Dec under watch.'], ['Industry and city utility', 'Email, SMS', 'English', 'Supply 100% of indent; city main-line repair window 08:00 to 09:00 on 18 Dec.']]
  const [pv, setPv] = useState(1), [n, setN] = useState(0)
  useEffect(() => { if (!published) return; const id = setInterval(() => setN(x => Math.min(x + 437, 8416)), 60); return () => clearInterval(id) }, [published])
  const can = status === 'Approved'
  return <div>
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}><div><h1>One-click publish</h1><div className="mut">Schedule v{version} · concern C7</div></div>{!can && !published && <Pill tone="am">Approve the schedule first</Pill>}</div>
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)' }}>
      <div className="card" style={{ padding: 0 }}><table><thead><tr><th>Audience</th><th>Channel</th><th>Language</th><th></th></tr></thead><tbody>{aud.map((a, i) => <tr key={i} className={'click ' + (pv === i ? 'sel' : '')} onClick={() => setPv(i)}><td>{a[0]}</td><td>{a[1]}</td><td>{a[2]}</td><td><span className="small mut">Preview</span></td></tr>)}</tbody></table></div>
      <div className="card"><h3>Preview: {aud[pv][0]}</h3><div className="phone" style={{ minHeight: 0, width: '100%', borderWidth: 6, borderRadius: 18 }}><div className="msg a">{aud[pv][3]}</div><div className="small mut">Sent in {aud[pv][2]}{aud[pv][2] === 'Telugu' ? '; English shown here for review' : ''}. Drafted by Copilot, edited by operator.</div></div></div>
    </div>
    <div style={{ textAlign: 'center', margin: '18px 0' }}><button className="pri" style={{ fontSize: 16, padding: '10px 36px' }} disabled={!can} onClick={() => { setPublished(true); setStatus('Published') }}>{published ? 'Published' : 'Publish to all audiences'}</button></div>
    {published && <div className="card"><h3>Delivery tracker</h3><div className="row"><Pill tone="gr">Sent {n.toLocaleString('en-IN')}</Pill><Pill tone="gr">Delivered {Math.round(n * 0.963).toLocaleString('en-IN')}</Pill><Pill tone="bl">Acknowledged: R3 operator 06:58</Pill><Pill tone="am">Failed {Math.round(n * 0.037)} · resend queued</Pill></div>
      <p className="small mut">Escalation to the R3 Executive Engineer if not acknowledged within 2 hours. Revision notices are sent only to affected audiences when the schedule changes.</p></div>}
  </div>
}

/* ---------------- Performance & MIS ---------------- */
export function Performance() {
  const { S, users } = useApp()
  const [per, setPer] = useState('Weekly')
  const days = per === 'Daily' ? 1 : per === 'Weekly' ? 7 : 30
  const a = -24 * days, b = 0
  const rowsA = users.map(u => { const d = sum(S, 'd_' + u.id, a, b) * 0.0036, act = sum(S, u.id, a, b) * 0.0036, plan = d; const pct = Math.min(act, d) / d * 100; return { u, d, plan, act, pct, tone: pct >= (u.priority === 1 ? 99 : 95) ? 'gr' : pct >= 85 ? 'am' : 'rd' } })
  const vol = rowsA.reduce((s, r) => s + Math.min(r.act, r.d), 0) / rowsA.reduce((s, r) => s + r.d, 0) * 100
  const csv = () => { const t = 'User,Type,Demand MCM,Planned MCM,Actual MCM,Fulfilment %\n' + rowsA.map(r => [r.u.name, r.u.type, r.d.toFixed(2), r.plan.toFixed(2), r.act.toFixed(2), r.pct.toFixed(1)].join(',')).join('\n'); const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' })); el.download = `MIS-${per}.csv`; el.click() }
  const K = [['Demand met (C8a)', vol.toFixed(1) + '%', vol >= 95 ? 'gr' : 'am'], ['Commitments honoured (C8b)', '100%', 'gr'], ['E-flow hours', '99.1%', 'gr'], ['Schedule adherence', '91%', 'am'], ['Avoidable spill', '0.4 MCM', 'am'], ['Water saved vs standard policy', '6.2 MCM', 'gr'], ['Head-to-tail equity', '0.71', 'rd'], ['Data readiness', '86%', 'am']]
  return <div>
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}><div><h1>Performance and MIS</h1><div className="mut">Reservoir R · period ending 18 Dec 2026, 06:00 · concern C8</div></div>
      <div className="row"><div className="seg">{['Daily', 'Weekly', 'Monthly'].map(p => <button key={p} className={per === p ? 'on' : ''} onClick={() => setPer(p)}>{p}</button>)}</div><button onClick={csv}>Export CSV</button></div></div>
    <div className="grid" style={{ gridTemplateColumns: 'repeat(4,minmax(0,1fr))' }}>{K.map(k => <div className="kpi" key={k[0]}><div className="l">{k[0]}</div><div className="v">{k[1]}</div><Pill tone={k[2]}>{k[2] === 'gr' ? 'Green' : k[2] === 'am' ? 'Amber' : 'Red'}</Pill></div>)}</div>
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', marginTop: 12 }}>
      <div className="card"><h3>Demand vs delivered by user (MCM)</h3><div style={{ height: 220 }}><Bar data={{ labels: rowsA.map(r => r.u.name), datasets: [{ label: 'Demand or commitment', data: rowsA.map(r => r.d), backgroundColor: '#B5D4F4' }, { label: 'Delivered', data: rowsA.map(r => r.act), backgroundColor: '#185FA5' }] }} options={{ maintainAspectRatio: false, plugins: { legend: { labels: { boxWidth: 12, font: { size: 11 } } } }, scales: { x: { ticks: { font: { size: 11 } } }, y: { ticks: { font: { size: 11 } } } } }} /></div></div>
      <div className="card"><h3>Exceptions and decisions</h3><table><tbody>
        <tr><td>3 to 9 Dec</td><td>Irrigation 80% · canal breach, field report</td><td><Pill tone="am">Explained</Pill></td></tr>
        <tr><td>16 Dec</td><td>Override city +5% · festival demand</td><td><Pill tone="gr">Approved</Pill></td></tr>
        <tr><td>17 Dec</td><td>Option B pre-release · spill avoided</td><td><Pill tone="gr">Good outcome</Pill></td></tr>
        <tr><td>Season</td><td>Rule-curve review flag: irrigation demand 14% above design</td><td><Pill tone="am">Sent to planning</Pill></td></tr></tbody></table></div></div>
    <div className="card" style={{ marginTop: 12, padding: 0, overflowX: 'auto' }}><div style={{ padding: '12px 14px 0' }}><h3>Table A · user and commitment performance ({per.toLowerCase()})</h3></div>
      <table><thead><tr><th>User</th><th>Type</th><th>Priority</th><th>Demand / commitment (MCM)</th><th>Planned (MCM)</th><th>Delivered (MCM)</th><th>Fulfilment</th><th>Status</th></tr></thead><tbody>
        {rowsA.map(r => <tr key={r.u.id}><td>{r.u.name}</td><td>{r.u.type}</td><td>{r.u.priority}</td><td>{r.d.toFixed(2)}</td><td>{r.plan.toFixed(2)}</td><td>{r.act.toFixed(2)}</td><td>{r.pct.toFixed(1)}%</td><td><Pill tone={r.tone}>{r.tone === 'gr' ? 'Green' : r.tone === 'am' ? 'Amber' : 'Red'}</Pill></td></tr>)}</tbody></table></div>
    <div className="card" style={{ marginTop: 12 }}><h3>Table B · reservoir summary</h3><div className="grid" style={{ gridTemplateColumns: 'repeat(4,minmax(0,1fr))' }}>
      {[['Closing level', lvl(S.L[idx(0)]) + ' (' + S.L[idx(0)].toFixed(0) + '% live)'], ['Rule-curve deviation', (elev(S.L[idx(0)]) - elev(RULE)).toFixed(2) + ' m'], ['Inflow forecast error (day 1)', '6.4%'], ['Satellite vs gauge', '1.8%'], ['Spill / avoidable', '0.9 / 0.4 MCM'], ['Water-balance error', '0.7%'], ['Published at · ack rate', '06:44 · 100%'], ['Overrides · policy departures', '2 · 1']].map(x => <div key={x[0]}><div className="small mut">{x[0]}</div><b>{x[1]}</b></div>)}</div></div>
  </div>
}

/* ---------------- Entitlements ---------------- */
export function Entitlements() {
  const W = [['WUA 03', 'Head', 2.1, 2.0, 2.08], ['WUA 07', 'Head', 1.9, 1.8, 1.79], ['WUA 11', 'Middle', 1.8, 1.7, 1.62], ['WUA 15', 'Middle', 1.6, 1.5, 1.31], ['WUA 19', 'Tail', 1.5, 1.4, 1.0], ['WUA 22', 'Tail', 1.2, 1.1, 0.79]]
  const tone = (d, e) => d > e * 1.02 ? ['Over-draw', 'am'] : d < e * 0.85 ? ['Short', 'rd'] : ['OK', 'gr']
  return <div>
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}><div><h1>Entitlements and live view</h1><div className="mut">Irrigation canal command · rabi 2026-27 · week 51</div></div><Pill tone="rd">Head-to-tail equity 0.71</Pill></div>
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.1fr) minmax(0,1fr)' }}>
      <div className="card"><h3>Command map · supply as % of entitlement</h3>
        <svg viewBox="0 0 420 240" width="100%"><rect width="420" height="240" fill="#f3f5ea" /><path d="M20 20 C120 60 220 120 400 220" stroke="#378ADD" strokeWidth="6" fill="none" />
          {W.map((w, i) => { const p = w[4] / w[3]; const c = p > 1.02 ? '#FAC775' : p < 0.85 ? '#F09595' : '#97C459'; const x = 40 + i * 60, y = 70 + i * 22; return <g key={w[0]}><rect x={x} y={y} width="56" height="34" rx="4" fill={c} /><text x={x + 28} y={y + 15} fontSize="10" textAnchor="middle">{w[0]}</text><text x={x + 28} y={y + 28} fontSize="10" textAnchor="middle">{Math.round(p * 100)}%</text></g> })}
          <text x="30" y="40" fontSize="11">Head</text><text x="392" y="236" fontSize="11" textAnchor="end">Tail</text></svg>
        <div className="row small"><Pill tone="gr">Within entitlement</Pill><Pill tone="am">Over-draw</Pill><Pill tone="rd">Short</Pill></div></div>
      <div className="card" style={{ padding: 0 }}><div style={{ padding: '12px 14px 0' }}><h3>By water users' association (MCM per week)</h3><p className="small mut">Entitlement = crop-map need × policy share. Estimates improve as field surveys are added.</p></div>
        <table><thead><tr><th>WUA</th><th>Reach</th><th>Crop-map need</th><th>Entitlement</th><th>Drawn</th><th></th></tr></thead><tbody>{W.map(w => { const t = tone(w[4], w[3]); return <tr key={w[0]}><td>{w[0]}</td><td>{w[1]}</td><td>{w[2]}</td><td>{w[3]}</td><td>{w[4]}</td><td><Pill tone={t[1]}>{t[0]}</Pill></td></tr> })}</tbody></table></div></div>
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', marginTop: 12 }}>
      <div className="card"><h3>Actions for section officers</h3><ul style={{ margin: 0, paddingLeft: 18 }}><li>Reduce WUA 03 outlet by 4%.</li><li>Open tail regulator 2 hours longer on 19 and 20 Dec.</li><li>Inspect WUA 15 outlet gate (actual 13% below plan).</li></ul></div>
      <div className="card"><h3>Farmer complaints via chatbot (WhatsApp and voice)</h3><table><tbody>{[['WUA 19', 'Water did not reach field channel 12', 'Section officer 4', 'Open'], ['WUA 22', 'When is the next turn?', 'Answered by chatbot', 'Closed'], ['WUA 19', 'Outlet gate jammed', 'Section officer 4', 'In progress']].map((r, i) => <tr key={i}><td>{r[0]}</td><td>{r[1]}</td><td className="small">{r[2]}</td><td><Pill tone={r[3] === 'Closed' ? 'gr' : r[3] === 'Open' ? 'rd' : 'am'}>{r[3]}</Pill></td></tr>)}</tbody></table></div></div>
  </div>
}

/* ---------------- Admin ---------------- */
export function Admin() {
  const { users, setUsers } = useApp()
  const blank = { name: '', type: 'Industry', priority: 4, minPct: 80, base: 15, profile: 'flat', lang: 'English' }
  const [f, setF] = useState(blank), [err, setErr] = useState(''), [drought, setDrought] = useState(false), [ok, setOk] = useState('')
  const add = () => { if (!f.name.trim()) return setErr('Name the water user.'); if (!(+f.base > 0)) return setErr('Base demand must be above 0 m³/s.'); setUsers([...users, { ...f, id: 'u' + Date.now(), base: +f.base, priority: +f.priority, minPct: +f.minPct }]); setOk(`${f.name} added. It now appears in the basin, schedule, what-if and MIS.`); setF(blank); setErr('') }
  return <div>
    <h1>Basin and policies</h1><p className="mut">The case-study diagram is one configuration. Any basin is built from nodes and links; every screen reads from this setup.</p>
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
      <div className="card"><h3>Water users and commitments</h3><table><thead><tr><th>Name</th><th>Type</th><th>Priority</th><th>Min %</th><th>Base (m³/s)</th><th>Profile</th><th></th></tr></thead><tbody>{users.map(u => <tr key={u.id}><td>{u.name}</td><td className="small">{u.type}</td><td>{u.priority}</td><td>{u.minPct}%</td><td>{u.base}</td><td className="small">{u.profile}</td><td>{!DEFAULT_USERS.find(d => d.id === u.id) && <button onClick={() => setUsers(users.filter(x => x.id !== u.id))}>Remove</button>}</td></tr>)}</tbody></table>
        <h3 style={{ marginTop: 14 }}>Add water user</h3>
        <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div><label className="lb">Name</label><input type="text" style={{ width: '100%' }} placeholder="Construction cluster" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
          <div><label className="lb">Type</label><select style={{ width: '100%' }} value={f.type} onChange={e => setF({ ...f, type: e.target.value, profile: e.target.value === 'Hydropower' ? 'power' : e.target.value === 'Irrigation' ? 'irr' : 'flat' })}>{['Industry', 'Construction', 'Drinking (M&I)', 'Irrigation', 'Hydropower', 'Navigation', 'Ecology commitment'].map(t => <option key={t}>{t}</option>)}</select></div>
          <div><label className="lb">Priority (1 highest)</label><select style={{ width: '100%' }} value={f.priority} onChange={e => setF({ ...f, priority: e.target.value })}>{[1, 2, 3, 4, 5].map(p => <option key={p}>{p}</option>)}</select></div>
          <div><label className="lb">Minimum acceptable supply %</label><input type="text" style={{ width: '100%' }} value={f.minPct} onChange={e => setF({ ...f, minPct: e.target.value })} /></div>
          <div><label className="lb">Base demand (m³/s)</label><input type="text" style={{ width: '100%' }} value={f.base} onChange={e => setF({ ...f, base: e.target.value })} /></div>
          <div><label className="lb">Message language</label><select style={{ width: '100%' }} value={f.lang} onChange={e => setF({ ...f, lang: e.target.value })}>{['English', 'Telugu', 'Hindi', 'Marathi'].map(t => <option key={t}>{t}</option>)}</select></div>
        </div>
        {err && <p className="small" style={{ color: 'var(--red)' }}>{err}</p>}{ok && <p className="small" style={{ color: 'var(--teal)' }}>{ok}</p>}
        <button className="pri" style={{ marginTop: 10 }} onClick={add}>Add water user</button></div>
      <div className="grid" style={{ alignContent: 'start' }}>
        <div className="card"><h3>Operating modes</h3><table><thead><tr><th>Mode</th><th>Trigger</th><th>Target</th></tr></thead><tbody>
          {[['Flood control', '1 Jun to 30 Sep, or heavy-rain forecast', 'Below flood-season curve'], ['Conservation', 'Late monsoon', 'Refill to FRL'], ['Normal supply', 'Oct to May', 'Conservation rule curve'], ['Drought or scarcity', drought ? 'Active: drought declared' : 'Below trigger curve or declaration', 'Protect reserve above MDDL'], ['Emergency', 'Cyclone or dam-safety alarm', 'Dam-safety protocol']].map(r => <tr key={r[0]}><td>{r[0]}</td><td className="small">{r[1]}</td><td className="small">{r[2]}</td></tr>)}</tbody></table></div>
        <div className="card"><h3>Curtailment ladder v3</h3><table><tbody>{[['Above upper curve', 'Spill down to curve'], ['Upper to hydropower curve', 'Full supply'], ['Hydropower to irrigation curve', 'Hydropower −25%'], ['Irrigation to water-supply curve', 'Irrigation −25%'], ['Below water-supply curve', 'Drinking water only']].map(r => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td></tr>)}</tbody></table></div>
        <div className="card"><h3>Location policy pack · AP-Godavari v4</h3><div className="small">South-west monsoon 1 Jun to 30 Sep · north-east monsoon not applied · water year from 1 Jun · kharif and rabi crop calendar · priority: drinking, commitments, irrigation, industry · inter-state award 2014 · e-flow 20 m³/s · rule curves from 90/75/50% dependable inflow, review flag at 10% demand drift</div>
          <label className="row small" style={{ marginTop: 8 }}><input type="checkbox" checked={drought} onChange={e => setDrought(e.target.checked)} /> District declared drought-prone (earlier trigger curve, larger carry-over)</label>{drought && <p className="small" style={{ color: 'var(--amb)', margin: '6px 0 0' }}>Saved as policy pack v5 draft. Applies from the next run once the approver accepts it.</p>}</div>
      </div></div>
  </div>
}

/* ---------------- Data sources (ingestion) ---------------- */
export function Sources() {
  const { r2Fixed, go } = useApp()
  const [sel, setSel] = useState('r2'), [s1Fail, setS1Fail] = useState(false), [backfill, setBackfill] = useState(null), [upload, setUpload] = useState(null), [notified, setNotified] = useState({})
  const feeds = [
    { id: 'r1', name: 'R1 reservoir DSS', method: 'API', owner: 'EE, R1 dam', freq: 'Hourly', last: '05:40', c7: 100, c30: 99, st: ['Healthy', 'gr'], map: [['R1 "Total release"', 'node R1'], ['Unit', 'm³/s (no conversion)']], fb: ['API', 'Manual entry', 'Last known value'], log: ['No errors in 30 days'] },
    { id: 'r2', name: 'R2 release schedule', method: 'Email parser', owner: 'EE, R2 dam', freq: 'Daily 18:00', last: '17 Dec 18:10', c7: 71, c30: 82, st: r2Fixed ? ['Failing · manual in use', 'am'] : ['Failing · no fallback yet', 'rd'], map: [['R2 outlet "Main sluice"', 'node R2'], ['Unit', 'cusecs → m³/s (÷ 35.31)'], ['Time zone', 'IST']], fb: ['Email file', 'Manual entry by operator', 'Last known value'], fbUse: r2Fixed ? 1 : 2, log: ['17 Dec 18:00 no file received', '18 Dec 05:00 retry failed', '18 Dec 05:30 owner alerted by SMS'] },
    { id: 's1', name: 'CWC gauge, main river S1', method: 'API', owner: 'CWC division', freq: '15 min', last: s1Fail ? '04:10' : '05:55', c7: s1Fail ? 88 : 98, c30: 97, st: s1Fail ? ['Failing · fallback in use', 'rd'] : ['Healthy', 'gr'], map: [['Station "S1 gauge"', 'node Main river S1'], ['Level → flow', 'Rating curve 2025 (R² 0.96)'], ['Units', 'level in m, flow in m³/s']], fb: ['CWC API', 'State telemetry gauge', 'Satellite estimate', 'Last known value'], fbUse: s1Fail ? 1 : 0, log: s1Fail ? ['18 Dec 04:15 API timeout', '18 Dec 04:30 switched to state telemetry gauge'] : ['No errors in 7 days'] },
    { id: 'tb', name: 'State gauge, tributary', method: 'Telemetry', owner: 'State hydromet', freq: '15 min', last: '05:50', c7: 96, c30: 95, st: ['Healthy', 'gr'], map: [['Station "Trib-2"', 'node Tributary'], ['Level → flow', 'Rating curve 2024 (R² 0.91)']], fb: ['Telemetry', 'Manual reading', 'Last known value'], log: ['16 Dec 02:00 spike removed (sensor)'] },
    { id: 'rain', name: 'Rain gauges (42) and IMD forecast', method: 'Telemetry + API', owner: 'State hydromet, IMD', freq: '15 min', last: '05:45', c7: 93, c30: 95, st: ['3 stations late', 'am'], map: [['42 gauges', 'Catchments of R1, R2, S1'], ['Forecast grid', '0.25° IMD, 7 days']], fb: ['Gauge', 'Neighbouring gauges (interpolated)', 'IMD gridded value'], log: ['18 Dec 03:00 gauges 07, 19, 33 late'] },
    { id: 'ind', name: 'Demand indents', method: 'Portal', owner: 'Demand centres', freq: 'Daily 16:00', last: '17 Dec 16:00', c7: 80, c30: 88, st: ['1 of 5 missing', 'am'], map: [['5 demand centres', 'nodes D1 to D5']], fb: ['Indent', 'Crop-map demand (irrigation)', 'Seasonal profile'], log: ['17 Dec 16:00 Industry indent missing, profile used'] },
    { id: 'sar', name: 'SAR water spread', method: 'Satellite pipeline', owner: 'Geo team', freq: 'About 5 days', last: '16 Dec 18:20', c7: 100, c30: 100, st: ['Healthy', 'gr'], map: [['Reservoir R and 212 tanks', 'Area-capacity tables']], fb: ['SAR scene', 'Optical scene (outside monsoon)', 'Last scene'], log: ['Method agreement 99.4%'] },
    { id: 'pol', name: 'Policies and commitments', method: 'Policy store', owner: 'Data steward', freq: 'On change', last: 'Award 2014', c7: 100, c30: 100, st: ['Healthy', 'gr'], map: [['Inter-state award', 'node Next state R3'], ['E-flow order', 'node River e-flow']], fb: ['Policy store'], log: ['Version AP-Godavari v4 active'] },
  ]
  const f = feeds.find(x => x.id === sel)
  const counts = { gr: feeds.filter(x => x.st[1] === 'gr').length, am: feeds.filter(x => x.st[1] === 'am').length, rd: feeds.filter(x => x.st[1] === 'rd').length }
  const runBackfill = () => { setBackfill('Backfilling 18 Dec 04:15 to 05:55…'); setTimeout(() => setBackfill('Backfilled 7 readings for 18 Dec 04:15 to 05:55. Values re-validated.'), 1200) }
  const onFile = e => { const file = e.target.files?.[0]; if (!file) return; const r = new FileReader(); r.onload = () => { const lines = String(r.result).trim().split(/\r?\n/); setUpload({ name: file.name, rows: lines.length - 1, head: lines.slice(0, 4) }) }; r.readAsText(file) }
  return <div>
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}><div><h1>Data sources</h1><div className="mut">Ingestion and feed health · owned by the data steward · {feeds.length} feeds</div></div>
      <div className="row"><Pill tone="gr">{counts.gr} healthy</Pill><Pill tone="am">{counts.am} late or partial</Pill><Pill tone="rd">{counts.rd} failing</Pill><button onClick={() => setS1Fail(!s1Fail)}>{s1Fail ? 'Restore S1 feed' : 'Simulate S1 feed failure'}</button></div></div>
    <div className="card" style={{ padding: 0, overflowX: 'auto' }}><table><thead><tr><th>Source</th><th>Method</th><th>Owner</th><th>Frequency</th><th>Last received</th><th>Completeness 7 d / 30 d</th><th>Status</th></tr></thead>
      <tbody>{[...feeds].sort((a, b) => ({ rd: 0, am: 1, gr: 2 }[a.st[1]] - { rd: 0, am: 1, gr: 2 }[b.st[1]])).map(x => <tr key={x.id} className={'click ' + (sel === x.id ? 'sel' : '')} onClick={() => setSel(x.id)}>
        <td><b>{x.name}</b></td><td>{x.method}</td><td>{x.owner}</td><td>{x.freq}</td><td>{x.last}</td>
        <td><div className="row" style={{ gap: 6 }}><div className="bar" style={{ width: 70 }}><i style={{ width: x.c7 + '%', background: x.c7 >= 95 ? '#1D9E75' : x.c7 >= 85 ? '#BA7517' : '#D63B3B' }} /></div><span className="small">{x.c7}% / {x.c30}%</span></div></td>
        <td><Pill tone={x.st[1]}>{x.st[0]}</Pill></td></tr>)}</tbody></table></div>
    <div className="grid" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', marginTop: 12 }}>
      <div className="card"><h3>Mapping · {f.name}</h3><table><tbody>{f.map.map(m => <tr key={m[0]}><td>{m[0]}</td><td>→ {m[1]}</td></tr>)}<tr><td>Validation</td><td className="small">Range, spike, flat line, gaps, staleness after 2 × frequency</td></tr></tbody></table></div>
      <div className="card"><h3>Fallback order</h3><ol style={{ margin: 0, paddingLeft: 18 }}>{f.fb.map((s, i) => <li key={s} style={{ marginBottom: 4 }}>{s} {i === (f.fbUse ?? 0) && <Pill tone={i === 0 ? 'gr' : 'bl'}>{i === 0 ? 'Primary in use' : 'In use'}</Pill>}{i < (f.fbUse ?? 0) && <Pill tone="rd">unavailable</Pill>}</li>)}</ol>
        <p className="small mut">Values from a fallback carry their source tag on data readiness, the schedule and the approval summary.</p>
        {f.id === 'r2' && !r2Fixed && <button onClick={() => go('readiness')}>Enter R2 manually in data readiness</button>}</div>
      <div className="card"><h3>Error log and actions</h3>{f.log.map(l => <div key={l} className="small">{l}</div>)}
        <div className="row" style={{ marginTop: 10, gap: 6 }}>
          <button onClick={() => setNotified({ ...notified, [f.id]: true })}>{notified[f.id] ? 'Owner notified ✓' : 'Notify owner'}</button>
          <button onClick={runBackfill}>Backfill</button>
          <label style={{ border: '1px solid var(--line)', borderRadius: 7, padding: '6px 12px', cursor: 'pointer', background: '#fff' }}>Upload CSV<input type="file" accept=".csv,text/csv" onChange={onFile} style={{ display: 'none' }} /></label></div>
        {backfill && <p className="small" style={{ color: 'var(--teal)' }}>{backfill}</p>}
        {upload && <div className="small" style={{ marginTop: 8 }}><b>{upload.name}</b>: {upload.rows} rows read · validated against template<pre style={{ background: '#f6f7fb', padding: 6, borderRadius: 6, overflowX: 'auto', margin: '4px 0 0' }}>{upload.head.join('\n')}</pre></div>}
        <a className="small" href="data:text/csv;charset=utf-8,station_id,date_time_ist,value,unit%0AR2_MAIN_SLUICE,2026-12-18 06:00,2472,cusecs" download="ingestion-template.csv">Download CSV template</a></div>
    </div>
  </div>
}
