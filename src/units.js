// All lengths are stored in inches. These helpers convert for display.
export const IN_TO_CM = 2.54

const FRAC = { 0: '', 0.25: '¼', 0.5: '½', 0.75: '¾' }

export function fmt(inches, units = 'imperial', { feet = true } = {}) {
  if (inches === Infinity) return 'open'
  if (inches == null || !isFinite(inches)) return '–'
  if (units === 'metric') {
    const cm = inches * IN_TO_CM
    return cm >= 100 ? `${(cm / 100).toFixed(2)} m` : `${cm.toFixed(1)} cm`
  }
  const neg = inches < 0 ? '-' : ''
  let q = Math.round(Math.abs(inches) * 4) / 4
  let ft = feet ? Math.floor(q / 12) : 0
  let rem = q - ft * 12
  const whole = Math.floor(rem)
  const frac = FRAC[rem - whole] ?? ''
  const inchStr = `${whole || !frac ? whole : ''}${frac}"`
  if (ft > 0) return `${neg}${ft}' ${inchStr}`
  return `${neg}${inchStr}`
}

export const toDisplay = (inches, units) =>
  units === 'metric' ? Math.round(inches * IN_TO_CM * 10) / 10 : Math.round(inches * 100) / 100
export const fromDisplay = (v, units) => (units === 'metric' ? v / IN_TO_CM : v)
export const unitSuffix = (units) => (units === 'metric' ? 'cm' : 'in')

export function fmtArea(sqin, units = 'imperial') {
  if (units === 'metric') return `${(sqin * 0.00064516).toFixed(2)} m²`
  return `${(sqin / 144).toFixed(1)} sq ft`
}

export function fmtDims(it, units) {
  const f = (v) => fmt(v, units, { feet: false })
  return `${f(it.w)} W × ${f(it.d)} D × ${f(it.h)} H`
}
