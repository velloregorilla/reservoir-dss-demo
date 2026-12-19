import React, { useEffect, useRef, useState } from 'react'
import { useApp } from './App.jsx'
import { idx, lvl } from './data.js'

const sumK = (S, k, a, b) => { let s = 0; for (let t = a; t < b; t++) s += S[k][idx(t)]; return s }

function answer(qRaw, ctx) {
  const q = qRaw.toLowerCase(), { S, version, option, status, r2Fixed } = ctx
  const irrPct = Math.round(sumK(S, 'irr', 24, 48) / sumK(S, 'd_irr', 24, 48) * 100)
  const spill = (sumK(S, 'sp', 0, 120) * 0.0036).toFixed(1)
  if (q.includes('irrigation') || q.includes('cut') || q.includes('why'))
    return { t: option === 'C' ? `Irrigation is at ${irrPct}% on 19 Dec because hedged option C was approved. The 90% dependable inflow case projects a 22% shortfall by May, so the curtailment ladder spreads a 4% cut now and the maximum shortfall falls to 9%.` : `Irrigation is planned at ${irrPct}% of demand on 19 Dec. No curtailment applies: the level stays above the irrigation curve in the 75% dependable case.`, c: ['Schedule v' + version + ' rows 25-48', 'Curtailment ladder v3', option === 'C' ? 'Decision 17 Dec' : 'Rule curve v2026.1'] }
  if (q.includes('spill') || q.includes('rain') || q.includes('flood'))
    return { t: `Planned spill over the next 5 days is ${spill} MCM, concentrated on 20 to 21 Dec when the forecast heavy rain lifts the level above the rule curve. ${option === 'B' ? 'Option B pre-releases 15 MCM to R3 before the rain, which lowers spill risk to 4%.' : 'Option B (pre-release 15 MCM) would lower spill risk from 18% to 4%.'}`, c: ['ML inflow forecast 06:00 (NSE 0.81)', 'Trade-off card', 'Flood-mode rule curve'] }
  if (q.includes('r2') || q.includes('data') || q.includes('missing'))
    return { t: r2Fixed ? 'Upstream R2 forecast was entered manually at 06:12 from a phone confirmation; it is tagged manual on every screen and in the approval summary.' : 'Upstream R2 has not sent a forecast since 17 Dec 18:10. Generation is blocked until you request it, enter it manually, or the approver overrides.', c: ['Data readiness 06:00', 'R2 feed log'] }
  if (q.includes('change') || q.includes('yesterday'))
    return { t: `Since yesterday: inflow forecast for 20 Dec up 28% after the IMD upgrade; one override on city supply at 08:00 (main-line repair); schedule moved to v${version}, status ${status}. Satellite storage agrees with the gauge within 1.8%.`, c: ['Schedule v' + (version - 1) + ' vs v' + version, 'Audit log'] }
  return { t: 'I can explain the schedule, shortfalls, spill, data gaps and what changed, and draft notes and bulletins. I read the schedule, policies, decisions and data; I cannot change them.', c: [] }
}

export function Copilot() {
  const ctx = useApp()
  const { setCopilot, route, S, version, option } = ctx
  const [msgs, setMsgs] = useState([{ a: true, t: `I have the context of this screen (${route}). Ask why the schedule looks the way it does, or use a quick action.`, c: [] }])
  const [q, setQ] = useState('')
  const end = useRef(null)
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs])
  const ask = text => { if (!text.trim()) return; const r = answer(text, ctx); setMsgs(m => [...m, { a: false, t: text }, { a: true, t: r.t, c: r.c }]); setQ('') }
  const rel = (sumK(S, 'out', 0, 120) * 0.0036).toFixed(0)
  const draft = kind => setMsgs(m => [...m, { a: false, t: kind === 'note' ? 'Draft approval note' : 'Draft farmer bulletin' }, { a: true, draft: true, c: ['Schedule v' + version], t: kind === 'note' ? `Approval note, Reservoir R, schedule v${version}\n\nThe schedule releases ${rel} MCM over 18 to 23 Dec and ends at ${lvl(S.L[idx(119)])} (${S.L[idx(119)].toFixed(0)}% of live storage). City supply and inter-state commitments are met in full. ${option !== 'default' ? `Option ${option} was chosen over the policy default; reason recorded by the operator.` : 'The policy default is followed.'} One override (city supply 08:00, main-line repair). Inputs ready except where tagged manual. Recommended for approval.` : `Branch 3 farmers: water from 19 Dec, 06:00. Canal runs full in daytime and at reduced flow at night. Next turn 22 Dec. Reply HELP or call the toll-free line for questions. (Telugu version sent; English shown for review.)` }])
  return <aside className="copilot" aria-label="Copilot">
    <div className="hd"><b>✦ Copilot</b><span className="row"><span className="pill pk">Read-only · cites sources</span><button onClick={() => setCopilot(false)} aria-label="Close">✕</button></span></div>
    <div className="body">
      {msgs.map((m, i) => <div key={i} className={'msg ' + (m.a ? 'a' : 'u')}><div style={{ whiteSpace: 'pre-wrap' }}>{m.t}</div>{m.c?.length > 0 && <div style={{ marginTop: 4 }}>{m.c.map(c => <span className="cite" key={c}>{c}</span>)}</div>}{m.draft && <div className="row" style={{ marginTop: 6 }}><button onClick={() => navigator.clipboard?.writeText(m.t)}>Copy</button><span className="small mut">Edit and approve before sending</span></div>}</div>)}
      <div ref={end} />
    </div>
    <div style={{ padding: 12, borderTop: '1px solid var(--line)' }}>
      <div className="row" style={{ gap: 6, marginBottom: 8 }}>
        <button onClick={() => ask('Why is irrigation cut on 19 Dec?')}>Why is irrigation cut?</button>
        <button onClick={() => ask('What changed since yesterday?')}>What changed?</button>
        <button onClick={() => ask('Will we spill this week?')}>Spill risk?</button>
        <button onClick={() => draft('note')}>Draft approval note</button>
        <button onClick={() => draft('bulletin')}>Draft farmer bulletin</button>
      </div>
      <form className="row" onSubmit={e => { e.preventDefault(); ask(q) }}><input type="text" style={{ flex: 1 }} placeholder="Ask about this schedule" value={q} onChange={e => setQ(e.target.value)} /><button className="pri">Ask</button></form>
    </div>
  </aside>
}
