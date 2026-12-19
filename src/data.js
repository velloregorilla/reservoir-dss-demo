// Simulated basin data for the demo. All values are illustrative.
export const NOW = new Date(2026, 11, 18, 6) // schedule run: Fri 18 Dec 2026, 06:00 IST
export const H0 = 6
export const T0 = -720
export const T1 = 168
const g = (x, c, w) => Math.exp(-(((x - c) / w) ** 2))
const storms = [[-600, 14, 8], [-430, 15, 6], [-260, 14, 8], [-90, 9, 6], [48, 40, 9], [92, 12, 5], [150, 20, 8]]
export const rainAt = t => 1 + storms.reduce((s, [c, a, w]) => s + a * g(t, c, w), 0)
export const hodOf = t => (((H0 + t) % 24) + 24) % 24

export const INPUTS = [
  { id: 'r1', name: 'Upstream R1', kind: 'Upstream reservoir', concern: 'C1' },
  { id: 'r2', name: 'Upstream R2', kind: 'Upstream reservoir', concern: 'C1' },
  { id: 'ra', name: 'Main river S1', kind: 'River gauge', concern: 'C2' },
  { id: 'rb', name: 'Tributary', kind: 'River gauge', concern: 'C2' },
]

export const DEFAULT_USERS = [
  { id: 'city', name: 'City supply', type: 'Drinking (M&I)', priority: 1, minPct: 99, profile: 'city', base: 40, lang: 'Telugu' },
  { id: 'irr', name: 'Irrigation canal', type: 'Irrigation', priority: 3, minPct: 70, profile: 'irr', base: 100, lang: 'Telugu' },
  { id: 'ind', name: 'Industry', type: 'Industry', priority: 4, minPct: 80, profile: 'flat', base: 25, lang: 'English' },
  { id: 'eco', name: 'River e-flow', type: 'Ecology commitment', priority: 2, minPct: 100, profile: 'flat', base: 20, lang: '-' },
  { id: 'r3', name: 'Next state R3', type: 'Inter-state commitment', priority: 2, minPct: 100, profile: 'flat', base: 60, lang: 'English' },
]

export function demandAt(u, hod) {
  if (u.profile === 'city') return u.base + 12 * (g(hod, 8, 2) + g(hod, 20, 2))
  if (u.profile === 'irr') return hod >= 6 && hod < 18 ? u.base : u.base * 0.7
  if (u.profile === 'power') return u.base * (0.6 + 0.8 * (g(hod, 9, 2) + g(hod, 19, 2)))
  return u.base
}

export const RULE = 80, FRL = 100, MDDL = 0
// Level in metres above sea level. L is % of live storage (MDDL to FRL); the elevation-capacity curve is non-linear.
export const BED_M = 296.0, MDDL_M = 305.0, FRL_M = 318.5, MWL_M = 320.2
export const elev = L => MDDL_M + (FRL_M - MDDL_M) * Math.pow(Math.max(0, L) / 100, 0.8)
export const lvl = L => elev(L).toFixed(2) + ' m'
export const GROSS_MCM = L => 85 + 300 * L / 100
const LIVE_MCM = 300

// Run the basin forward. factors: {r1,r2,ra,rb, [userId]: multiplier}, hedge: fraction cut on low-priority users
export function simulate(users = DEFAULT_USERS, factors = {}, opts = {}) {
  const f = k => factors[k] ?? 1
  const infMul = opts.inflowMul ?? 1
  const S = { t: [], rain: [], r1: [], r2: [], ra: [], rb: [], inflow: [], sp: [], L: [], out: [] }
  users.forEach(u => { S[u.id] = []; S['d_' + u.id] = [] })
  let L = 65.5
  for (let t = T0; t <= T1; t++) {
    const hod = hodOf(t), R = rainAt(t)
    const fut = t >= 0
    const m = fut ? infMul : 1
    const w = fut && t >= (opts.win?.[0] ?? 0) && t < (opts.win?.[1] ?? T1 + 1)
    const r1 = (70 + 1.5 * rainAt(t - 12)) * (w ? f('r1') : 1) * m
    const r2 = (fut && opts.r2 != null ? opts.r2 : (45 + rainAt(t - 10))) * (w ? f('r2') : 1) * m
    const ra = (42 + 7 * rainAt(t - 6)) * (w ? f('ra') : 1) * m
    const rb = (55 + 3.5 * rainAt(t - 8)) * (w ? f('rb') : 1) * m
    const inflow = r1 + r2 + ra + rb + 1.6 * R * m
    let out = 0
    users.forEach(u => {
      const d = demandAt(u, hod) * (w ? f(u.id) : 1)
      let s = d
      if (!fut && u.id === 'irr' && t > -480 && t < -336) s = d * 0.8
      if (fut && opts.hedge && u.priority >= 3) s = d * (1 - opts.hedge)
      if (fut && opts.preRelease && t >= 24 && t < 72 && u.id === 'r3') s = d + 90
      S['d_' + u.id].push(d); S[u.id].push(s); out += s
    })
    const sp = opts.sop ? (L > 97 ? Math.min(1400, (L - 97) * 600) : 0) : L > RULE ? Math.min(650, (L - RULE) * 160) : 0
    out += sp
    S.t.push(t); S.rain.push(R); S.r1.push(r1); S.r2.push(r2); S.ra.push(ra); S.rb.push(rb)
    S.inflow.push(inflow); S.sp.push(sp); S.L.push(L); S.out.push(out)
    L = Math.min(FRL, Math.max(0, L + ((inflow - out) * 3600) / 1e6 / LIVE_MCM * 100))
  }
  return S
}

export const idx = t => t - T0

// Formatting
export const dt = t => new Date(NOW.getTime() + t * 3600e3)
export const fDate = t => dt(t).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const fShort = t => dt(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
export const hh = t => String(dt(t).getHours()).padStart(2, '0') + ':00'
export const q = v => Math.round(v) + ' m³/s'
export const mcm = v => (v * 0.0864).toFixed(1) + ' MCM'

export const unc = t => (t <= 0 ? 0 : 0.35 * (Math.min(t, 168) / 120) ** 0.7)

export const RESERVOIRS = [
  { id: 'R', name: 'Reservoir R', status: 'Draft v3', tone: 'am', level: 74, mode: 'Normal supply' },
  { id: 'R1', name: 'Upstream R1', status: 'Published 05:40', tone: 'gr', level: 61, mode: 'Normal supply' },
  { id: 'R2', name: 'Upstream R2', status: 'Input missing', tone: 'rd', level: 55, mode: 'Normal supply' },
  { id: 'B1', name: 'Barrage B1', status: 'Published 07:05', tone: 'gr', level: 88, mode: 'Pond level OK' },
  { id: 'T', name: 'Tank cascade T-12', status: 'Satellite estimate', tone: 'bl', level: 42, mode: '212 tanks' },
]
