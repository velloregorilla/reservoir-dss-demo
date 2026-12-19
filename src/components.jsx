import React, { useMemo } from 'react'
import { Chart as ChartJS, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend, BarElement, CategoryScale } from 'chart.js'
import { Line } from 'react-chartjs-2'
import { idx, hodOf, T0, T1, fDate, fShort, hh, unc, RULE, FRL, MDDL, elev, lvl, BED_M, MDDL_M, FRL_M, MWL_M } from './data.js'
ChartJS.register(LinearScale, PointElement, LineElement, Filler, Tooltip, Legend, BarElement, CategoryScale)

export function buckets(mode, start, win) {
  const out = []
  if (mode === 'H') { for (let s = start; s < Math.min(start + win, T1); s++) out.push({ t0: s, t1: s + 1 }) }
  else { let s = start - hodOf(start); if (s < T0) s += 24; const end = Math.min(start + win, T1); for (; s < end; s += 24) out.push({ t0: s, t1: Math.min(s + 24, T1) }) }
  return out
}
export function val(S, k, b, mode) {
  const a = S[k]
  if (k === 'L') return a[idx(b.t1 - 1)]
  let s = 0, n = 0
  for (let t = b.t0; t < b.t1; t++) { s += a[idx(t)]; n++ }
  return k === 'rain' ? (mode === 'H' ? s / n : s) : s / n
}
export const fmt = (v, mode) => (mode === 'H' ? Math.round(v) + ' m³/s' : (v * 0.0864).toFixed(1) + ' MCM/day')

export function Clock({ b, mode, modeName, extra }) {
  if (!b) return null
  const kind = b.t1 <= 0 ? 'Actual' : b.t0 >= 0 ? 'Forecast' : 'Actual and forecast'
  const rel = (() => { const t = b.t0; if (mode === 'D') { const dd = Math.round((t + hodOf(0)) / 24); return dd === 0 ? 'Today' : dd === 1 ? 'Tomorrow' : dd === -1 ? 'Yesterday' : dd > 0 ? `In ${dd} days` : `${-dd} days ago` } if (t === 0) return 'Current hour'; const a = Math.abs(t), s = a >= 24 ? `${Math.floor(a / 24)}d ${a % 24}h` : `${a}h`; return t > 0 ? `+${s} from now` : `${s} ago` })()
  return (
    <div className="clock">
      <div><div className="d">{fDate(b.t0)}</div><div className="t">{mode === 'H' ? `${hh(b.t0)} to ${hh(b.t1)} IST` : 'Full day, 00:00 to 24:00 IST (daily totals)'}</div></div>
      <div className="row">{extra}<span className="pill gy">Mode: {modeName}</span><span className="mut small">{rel}</span>
        <span className={'pill ' + (kind === 'Forecast' ? 'bl' : kind === 'Actual' ? 'gy' : 'am')}>{kind}</span></div>
    </div>
  )
}

export function Basin({ S, b, mode, users, onSelect, sel, width = 640 }) {
  const n = users.length + 1
  const H = Math.max(360, 60 + n * 52)
  const tankTop = 100, tankBot = H - 20
  const v = k => val(S, k, b, mode)
  const flowStyle = qv => ({ strokeWidth: Math.min(9, 0.8 + qv / 40), opacity: qv < 1 ? 0.12 : 1, animationDuration: Math.max(0.35, 2.4 - qv / 200) + 's' })
  const R = v('rain'), rh = mode === 'H' ? R : R / 24
  const nd = Math.round(Math.min(14, rh / 2.5))
  const L = v('L'), yE = z => tankBot - 4 - (z - BED_M) * ((tankBot - 4 - (tankTop + 6)) / (MWL_M + 1 - BED_M)), yOf = p => yE(elev(p))
  const inputs = [['r1', 'Upstream R1'], ['r2', 'Upstream R2'], ['ra', 'Main river S1'], ['rb', 'Tributary']]
  const outs = [{ id: 'sp', name: 'Spillway' }, ...users]
  const ox = width - 140
  const jx = 140, jy = (tankTop + tankBot) / 2
  return (
    <svg viewBox={`0 0 ${width} ${H}`} width="100%" role="img" aria-label="Basin schematic">
      <ellipse cx="255" cy="34" rx="36" ry="14" fill="#d5d8df" /><ellipse cx="292" cy="30" rx="32" ry="16" fill="#d5d8df" />
      {Array.from({ length: 14 }, (_, i) => <line key={i} x1={232 + i * 7.5} y1={52 + (i % 3) * 7} x2={229 + i * 7.5} y2={62 + (i % 3) * 7} stroke="#378ADD" strokeWidth="1.3" strokeLinecap="round" opacity={i < nd ? 0.9 : 0} />)}
      <text className="ts" x="330" y="36">Rain {R.toFixed(0)} {mode === 'H' ? 'mm/h' : 'mm/day'}</text>
      {inputs.map(([k, name], i) => {
        const y = jy - 120 + i * 62
        return <g key={k}>
          <g className={'nd cb'} onClick={() => onSelect?.(k)}><rect x="6" y={y} width="112" height="46" rx="6" strokeWidth={sel === k ? 2 : 0.6} /><text className="th" x="62" y={y + 18} textAnchor="middle">{name}</text><text className="ts" x="62" y={y + 35} textAnchor="middle">{fmt(v(k), mode)}</text></g>
          <path className="flow" stroke="#378ADD" d={`M118 ${y + 23} L${jx - 8} ${jy}`} style={flowStyle(v(k))} />
        </g>
      })}
      <circle cx={jx} cy={jy} r="7" fill="none" stroke="#333" />
      <path className="flow" stroke="#378ADD" d={`M${jx + 7} ${jy} L178 ${jy}`} style={flowStyle(v('inflow'))} />
      <rect x="180" y={yOf(L)} width="130" height={tankBot - yOf(L)} fill="#378ADD" opacity="0.35" />
      <g className="nd" onClick={() => onSelect?.('res')}><rect x="180" y={tankTop} width="130" height={tankBot - tankTop} rx="6" fill="transparent" stroke={sel === 'res' ? '#1240e0' : '#333'} strokeWidth={sel === 'res' ? 2 : 1} /></g>
      <line x1="180" x2="310" y1={yE(MWL_M)} y2={yE(MWL_M)} stroke="#A32D2D" strokeDasharray="2 2" /><text className="ts" x="185" y={yE(MWL_M) - 3}>MWL {MWL_M} m</text><line x1="180" x2="310" y1={yOf(FRL)} y2={yOf(FRL)} stroke="#E24B4A" /><text className="ts" x="185" y={yOf(FRL) - 3}>FRL {FRL_M} m</text>
      <line x1="180" x2="310" y1={yOf(RULE)} y2={yOf(RULE)} stroke="#BA7517" strokeDasharray="4 3" /><text className="ts" x="185" y={yOf(RULE) - 4}>Rule curve</text>
      <line x1="180" x2="310" y1={yOf(MDDL)} y2={yOf(MDDL)} stroke="#888" /><text className="ts" x="185" y={yOf(MDDL) - 3}>MDDL {MDDL_M} m</text><text className="ts" x="185" y={tankBot - 8} opacity="0.7">Dead storage</text>
      <text className="th" x="245" y={(yOf(L) + yOf(MDDL)) / 2 + 2} textAnchor="middle" style={{ font: '600 18px "Space Grotesk", Inter, sans-serif' }}>{lvl(L)}</text><text className="ts" x="245" y={(yOf(L) + yOf(MDDL)) / 2 + 20} textAnchor="middle">{L.toFixed(0)}% of live storage</text>
      {outs.map((u, i) => {
        const y = 44 + i * ((H - 70) / outs.length)
        const s = v(u.id), d = u.id === 'sp' ? null : v('d_' + u.id)
        const pct = d ? Math.round((s / d) * 100) : null
        const cls = u.id === 'sp' ? 'ca' : pct < 95 ? 'cr' : 'ct'
        const sy = tankTop + 20 + i * ((tankBot - tankTop - 30) / (outs.length - 1 || 1))
        return <g key={u.id}>
          <path className="flow" stroke={u.id === 'sp' ? '#BA7517' : '#1D9E75'} d={`M310 ${sy} L${ox - 2} ${y + 23}`} style={flowStyle(s)} />
          <g className={'nd ' + cls} onClick={() => onSelect?.(u.id)} opacity={u.id === 'sp' && s < 0.5 ? 0.5 : 1}><rect x={ox} y={y} width="134" height="46" rx="6" strokeWidth={sel === u.id ? 2 : 0.6} /><text className="th" x={ox + 67} y={y + 18} textAnchor="middle">{u.name}</text><text className="ts" x={ox + 67} y={y + 35} textAnchor="middle">{u.id === 'sp' ? fmt(s, mode) : `${pct}% of ${fmt(d, mode)}`}</text></g>
        </g>
      })}
    </svg>
  )
}

const cursorPlugin = { id: 'cursor', afterDraw(c, a, o) { const x = c.scales.x, y = c.scales.y, ctx = c.ctx; ctx.save(); const p0 = x.getPixelForValue(0); if (p0 >= x.left && p0 <= x.right) { ctx.strokeStyle = '#888'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(p0, y.top); ctx.lineTo(p0, y.bottom); ctx.stroke(); ctx.fillStyle = '#888'; ctx.font = '11px Inter'; ctx.fillText('Now', p0 + 4, y.top + 10) } if (o.at != null) { const pc = x.getPixelForValue(o.at); ctx.setLineDash([]); ctx.strokeStyle = '#D85A30'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(pc, y.top); ctx.lineTo(pc, y.bottom); ctx.stroke() } ctx.restore() } }

export function TimeChart({ S, B, mode, k, demandKey, levels, at, onPick, height = 240, extra = [], yMin = 302 }) {
  const data = useMemo(() => {
    const isL = k === 'L'
    const conv = v => (isL ? elev(v) : mode === 'H' ? v : v * 0.0864)
    const rawL = b => val(S, k, b, mode)
    const pts = B.map(b => ({ x: b.t0, y: conv(val(S, k, b, mode)) }))
    const ds = [
      { label: 'High', data: pts.map(p => ({ x: p.x, y: p.x >= 0 ? (isL ? elev(Math.min(100, rawL(B[pts.indexOf(p)]) + 12 * unc(p.x) * 2)) : p.y * (1 + unc(p.x))) : null })), borderWidth: 0, pointRadius: 0, fill: '+1', backgroundColor: 'rgba(55,138,221,0.15)' },
      { label: 'Low', data: pts.map(p => ({ x: p.x, y: p.x >= 0 ? (isL ? elev(Math.max(0, rawL(B[pts.indexOf(p)]) - 12 * unc(p.x) * 2)) : p.y * (1 - unc(p.x))) : null })), borderWidth: 0, pointRadius: 0, fill: false },
      { label: 'Actual', data: pts.map((p, i) => ({ x: p.x, y: B[i].t0 < 0 ? p.y : null })), borderColor: '#185FA5', borderWidth: 1.6, pointRadius: mode === 'D' ? 2 : 0 },
      { label: 'Forecast (75% dependable)', data: pts.map((p, i) => ({ x: p.x, y: B[i].t1 > 0 ? p.y : null })), borderColor: '#378ADD', borderDash: [5, 4], borderWidth: 1.6, pointRadius: mode === 'D' ? 2 : 0 },
      ...extra.map(e => ({ ...e, data: B.map(b => ({ x: b.t0, y: conv(val(e.S || S, e.k, b, mode)) })), pointRadius: 0, borderWidth: 1.4 })),
    ]
    if (demandKey) ds.push({ label: 'Demand', data: B.map(b => ({ x: b.t0, y: conv(val(S, demandKey, b, mode)) })), borderColor: '#777', borderDash: [2, 3], borderWidth: 1, pointRadius: 0 })
    if (levels) [['MWL', MWL_M, '#A32D2D', [2, 2]], ['FRL', FRL_M, '#E24B4A', []], ['Rule curve', elev(RULE), '#BA7517', [4, 3]], ['MDDL', MDDL_M, '#888', []]].filter(x => x[1] >= yMin).forEach(([n, v, c, d]) => ds.push({ label: n, data: [{ x: B[0].t0, y: v }, { x: B[B.length - 1].t0, y: v }], borderColor: c, borderDash: d, borderWidth: 1, pointRadius: 0 }))
    return { datasets: ds }
  }, [S, B, mode, k, demandKey, levels, extra])
  const short = B.length && B[B.length - 1].t0 - B[0].t0 <= 24
  return <div style={{ height }}><Line data={data} plugins={[cursorPlugin]} options={{
    animation: false, parsing: false, maintainAspectRatio: false, interaction: { mode: 'nearest', axis: 'x', intersect: false },
    onClick: (e, els, c) => { if (!onPick) return; const v = c.scales.x.getValueForPixel(e.x); let bi = 0, bd = 1e9; B.forEach((b, i) => { const d = Math.abs(b.t0 - v); if (d < bd) { bd = d; bi = i } }); onPick(bi) },
    plugins: { cursor: { at }, legend: { labels: { boxWidth: 12, font: { size: 11 }, filter: i => !/^(High|Low)$/.test(i.text) } }, tooltip: { callbacks: { title: it => { const t = it[0].parsed.x; return mode === 'H' ? `${fShort(t)}, ${hh(t)} IST` : fDate(t) } } } },
    scales: { x: { type: 'linear', min: B[0]?.t0, max: B[B.length - 1]?.t0, ticks: { maxTicksLimit: 8, font: { size: 11 }, callback: v => (mode === 'H' && short ? hh(v) : mode === 'H' ? [fShort(v), hh(v)] : fShort(v)) } }, y: { ...(k === 'L' ? { min: yMin, max: 321 } : {}), title: { display: true, text: k === 'L' ? 'Water level (m)' : mode === 'H' ? 'm³/s' : 'MCM/day', font: { size: 11 } }, ticks: { font: { size: 11 } } } }
  }} /></div>
}

export function Pill({ tone = 'gy', children }) { return <span className={'pill ' + tone}>{children}</span> }
