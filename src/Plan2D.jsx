import React, { useMemo, useRef, useState, useEffect } from 'react'
import { useStore, viewOf } from './store.js'
import { byId, FLOORS, COUNTERTOPS, CABINET_FINISHES, APPLIANCE_FINISHES, WOODS, WALL_COLORS, FABRICS } from './materials.js'
import { solidParts, sideLine } from './house.js'
import { fin } from './models.jsx'
import { corners, worldToLocal, localToWorld, hasCountertop, clearancesFor, clampToRoom, normDeg, deg } from './geometry.js'
import { kindGroup } from './Scene3D.jsx'
import { fmt } from './units.js'

const ACCENT = '#0e8f7e'
const FONT = 'Inter, system-ui, -apple-system, Segoe UI, sans-serif'
const MARGIN = 26
export const planApi = { svg: null }

const clearColor = (d) => (d < 24 ? '#d93f3f' : d < 36 ? '#c9820a' : '#2b8a57')

function Dim({ a, b, label, color = '#2f6fdd', fs = 3.3, dashed }) {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const len = Math.hypot(dx, dy)
  if (len < 0.5) return null
  const nx = -dy / len, ny = dx / len
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2
  const t = 1.6
  return (
    <g pointerEvents="none">
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth="1.2" vectorEffect="non-scaling-stroke" strokeDasharray={dashed ? '4 3' : undefined} />
      <line x1={a[0] - nx * t} y1={a[1] - ny * t} x2={a[0] + nx * t} y2={a[1] + ny * t} stroke={color} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      <line x1={b[0] - nx * t} y1={b[1] - ny * t} x2={b[0] + nx * t} y2={b[1] + ny * t} stroke={color} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      <text x={mx} y={my} fontSize={fs} fontFamily={FONT} fontWeight="600" fill={color} textAnchor="middle" dominantBaseline="central"
        stroke="#ffffff" strokeWidth={fs * 0.32} paintOrder="stroke" strokeLinejoin="round">{label}</text>
    </g>
  )
}

function itemFill(it, design) {
  switch (it.kind) {
    case 'cabinet':
      return hasCountertop(it) ? byId(COUNTERTOPS, it.props.topMaterial || design.countertop.material).color : fin(CABINET_FINISHES, it.props.color).color
    case 'dishwasher': return it.props.countertop ? byId(COUNTERTOPS, design.countertop.material).color : fin(APPLIANCE_FINISHES, it.props.finish).color
    case 'counter': return byId(COUNTERTOPS, it.props.material === 'inherit' ? design.countertop.material : it.props.material).color
    case 'fridge': case 'range': case 'hood': case 'microwave': case 'small': return fin(APPLIANCE_FINISHES, it.props.finish).color
    case 'table': return fin(WOODS, it.props.top).color
    case 'chair': return fin(WOODS, it.props.seat || it.props.frame).color
    case 'rug': return it.props.color
    case 'shelf': case 'storage': return fin(CABINET_FINISHES, it.props.color).color
    case 'light': return '#fff3c4'
    case 'sofa': return fin(FABRICS, it.props.fabric).color
    case 'bed': return it.props.bedding || '#e9e6df'
    case 'bath': return it.props.model === 'vanity' ? fin(CABINET_FINISHES, it.props.color).color : '#f7f7f5'
    case 'stairs': return fin(WOODS, it.props.color).color
    case 'tv': return '#1c1d1f'
    case 'partition': return '#55595e' // drawn like the house walls
    case 'furniture': return it.props.model === 'ottoman' ? it.props.color : fin(WOODS, it.props.top || 'walnut').color
    default: return it.props.color?.startsWith?.('#') ? it.props.color : '#c7b9a0'
  }
}

const Glyph = React.memo(function Glyph({ it, design, selected, colliding, hovered, showLabel }) {
  const { w, d } = it
  const hw = w / 2, hd = d / 2
  const fill = itemFill(it, design)
  const high = it.mount === 'wall' || it.mount === 'ceiling'
  const stroke = colliding ? '#d93f3f' : selected ? ACCENT : hovered ? '#4fb3a4' : '#3c4046'
  const sw = selected || colliding ? 2.2 : 1
  const common = { stroke, strokeWidth: sw, vectorEffect: 'non-scaling-stroke' }
  const thin = { stroke: '#3c4046', strokeWidth: 0.8, vectorEffect: 'non-scaling-stroke', fill: 'none', opacity: 0.7 }
  let body
  const round = it.props.shape === 'round'
  if (it.kind === 'light') {
    const r = Math.max(4, Math.min(hw, hd))
    body = (<><ellipse rx={Math.max(hw, 3)} ry={Math.max(hd, 3)} fill={fill} fillOpacity="0.55" {...common} strokeDasharray="3 2" /><line x1={-r * 0.5} y1="0" x2={r * 0.5} y2="0" {...thin} /><line y1={-r * 0.5} x1="0" y2={r * 0.5} x2="0" {...thin} /></>)
  } else if (it.kind === 'table' && round) {
    body = <ellipse rx={hw} ry={hd} fill={fill} {...common} />
  } else if (it.kind === 'chair') {
    const st = it.props.style
    if (st === 'stool') body = <ellipse rx={hw} ry={hd} fill={fill} {...common} />
    else body = (<>
      <rect x={-hw} y={-hd} width={w} height={d} rx={Math.min(3, hw * 0.3)} fill={fill} {...common} />
      {st !== 'bench' && <rect x={-hw} y={-hd} width={w} height={Math.min(3.2, d * 0.2)} rx="1" fill="#3c4046" fillOpacity="0.55" stroke="none" />}
    </>)
  } else if (it.kind === 'sofa') {
    const bk = Math.min(9, d * 0.28), arm = it.props.arms ? Math.min(7, w * 0.12) : 0
    body = (<>
      <rect x={-hw} y={-hd} width={w} height={d} rx="3" fill={fill} {...common} />
      <rect x={-hw} y={-hd} width={w} height={bk} rx="2" fill="#000" fillOpacity="0.18" stroke="none" />
      {arm > 0 && <><rect x={-hw} y={-hd} width={arm} height={d} rx="2" fill="#000" fillOpacity="0.14" stroke="none" /><rect x={hw - arm} y={-hd} width={arm} height={d} rx="2" fill="#000" fillOpacity="0.14" stroke="none" /></>}
      {Array.from({ length: Math.max(0, (it.props.seats || 1) - 1) }, (_, i) => { const x = -hw + arm + ((w - 2 * arm) * (i + 1)) / (it.props.seats || 1); return <line key={i} x1={x} y1={-hd + bk} x2={x} y2={hd - 1} {...thin} /> })}
    </>)
  } else if (it.kind === 'bed') {
    const pw = Math.min(26, (w - 6) / 2)
    body = (<>
      <rect x={-hw} y={-hd} width={w} height={d} rx="2" fill={fill} {...common} />
      <rect x={-hw} y={-hd} width={w} height="3" fill="#3c4046" fillOpacity="0.5" stroke="none" />
      {(w > 50 ? [-1, 1] : [0]).map((k) => <rect key={k} x={k * (pw / 2 + 1.5) - pw / 2} y={-hd + 5} width={pw} height="11" rx="3" fill="#fff" {...thin} opacity="1" />)}
      <line x1={-hw} y1={-hd + d * 0.3} x2={hw} y2={-hd + d * 0.3} {...thin} />
    </>)
  } else if (it.kind === 'bath') {
    const m = it.props.model
    if (m === 'toilet') body = (<><rect x={-hw + 1} y={-hd} width={w - 2} height={d * 0.3} rx="1.5" fill={fill} {...common} /><ellipse cx="0" cy={hd - d * 0.36} rx={hw} ry={d * 0.36} fill={fill} {...common} /></>)
    else if (m === 'tub') body = (<><rect x={-hw} y={-hd} width={w} height={d} rx="3" fill={fill} {...common} /><rect x={-hw + 3} y={-hd + 3} width={w - 6} height={d - 6} rx={Math.min(10, d / 2 - 3)} {...thin} /></>)
    else if (m === 'shower') body = (<><rect x={-hw} y={-hd} width={w} height={d} fill={fill} {...common} /><line x1={-hw} y1={-hd} x2={hw} y2={hd} {...thin} /><line x1={hw} y1={-hd} x2={-hw} y2={hd} {...thin} /></>)
    else body = (<><rect x={-hw} y={-hd} width={w} height={d} fill={fill} {...common} /><ellipse cx="0" cy="1" rx={Math.min(hw - 3, 9)} ry={Math.min(hd - 3, 6.5)} fill="#e9ecee" {...thin} opacity="1" /></>)
  } else if (it.kind === 'stairs') {
    const n = Math.max(2, it.props.steps || 13)
    body = (<>
      <rect x={-hw} y={-hd} width={w} height={d} fill={fill} fillOpacity="0.7" {...common} />
      {Array.from({ length: n - 1 }, (_, i) => { const y = -hd + (d * (i + 1)) / n; return <line key={i} x1={-hw} y1={y} x2={hw} y2={y} {...thin} /> })}
      <path d={`M0 ${hd - 4} V${-hd + 8} m-3 4 l3 -4 l3 4`} fill="none" stroke="#3c4046" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
    </>)
  } else if (it.kind === 'furniture' && it.props.model === 'side') {
    body = <ellipse rx={hw} ry={hd} fill={fill} fillOpacity="0.6" {...common} />
  } else if (it.kind === 'rug') {
    body = (<><rect x={-hw} y={-hd} width={w} height={d} fill={fill} fillOpacity="0.45" {...common} strokeDasharray="5 3" /><rect x={-hw + 3} y={-hd + 3} width={Math.max(0, w - 6)} height={Math.max(0, d - 6)} {...thin} /></>)
  } else {
    body = <rect x={-hw} y={-hd} width={w} height={d} fill={fill} fillOpacity={high ? 0.22 : 1} {...common} strokeDasharray={high ? '5 3' : undefined} />
  }
  const extra = []
  if (it.kind === 'cabinet' && !high) {
    extra.push(<line key="f" x1={-hw + 1} y1={hd - 1.4} x2={hw - 1} y2={hd - 1.4} {...thin} />)
    if (it.props.sub === 'sink') {
      const bw = Math.min(w - 9, it.props.basin === 'double' ? 30 : 24), bd = Math.min(16, d - 8)
      extra.push(<rect key="b" x={-bw / 2} y={-bd / 2 + 0.5} width={bw} height={bd} rx="2" fill="#cfd3d6" stroke="#3c4046" strokeWidth="0.8" vectorEffect="non-scaling-stroke" />)
      extra.push(<circle key="dr" cx="0" cy="0.5" r="1.1" fill="#3c4046" />)
      extra.push(<line key="fa" x1="0" y1={-bd / 2 - 2.5} x2="0" y2={-bd / 2 + 4} stroke="#3c4046" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />)
    }
  }
  if (it.kind === 'range') {
    for (const [fx, fz] of [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.22], [0.24, 0.22]]) extra.push(<circle key={fx + '' + fz} cx={fx * w} cy={fz * d - 1} r={Math.min(w, d) * 0.13} {...thin} />)
  }
  if (it.kind === 'fridge' || it.kind === 'dishwasher') extra.push(<line key="f" x1={-hw + 1} y1={hd - 2} x2={hw - 1} y2={hd - 2} {...thin} />)
  if (it.kind === 'table' && it.props.extendable && it.props.extended) {
    extra.push(<line key="l1" x1={-it.props.leaf / 2} y1={-hd} x2={-it.props.leaf / 2} y2={hd} {...thin} />)
    extra.push(<line key="l2" x1={it.props.leaf / 2} y1={-hd} x2={it.props.leaf / 2} y2={hd} {...thin} />)
  }
  const lum = (() => { const c = fill.replace('#', ''); if (c.length < 6) return 1; const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16); return (0.299 * r + 0.587 * g + 0.114 * b) / 255 })()
  const short = LABELS[it.kind === 'cabinet' && it.props.sub === 'sink' ? 'sink' : it.kind]
  const label = showLabel && !['chair', 'light', 'decor', 'small', 'rug'].includes(it.kind) && Math.min(w, d) >= 9 && (short || it.name)
  const fs = Math.min(3.3, Math.max(2.2, Math.min(w, d) * 0.2))
  return (
    <g transform={`translate(${it.x} ${it.y}) rotate(${-it.rot})`}>
      {body}{extra}
      {label && (
        <text transform={`rotate(${it.rot})`} fontSize={fs} fontFamily={FONT} fontWeight="600" fill={high ? '#2b2f33' : lum > 0.55 ? '#2b2f33' : '#f4f4f2'} textAnchor="middle" dominantBaseline="central" pointerEvents="none">
          {short || (it.name.length > 16 ? it.name.slice(0, 15) + '…' : it.name)}
        </text>
      )}
      {it.locked && (
        <g transform={`rotate(${it.rot}) translate(${-2} ${Math.min(hd, hw) > 8 ? -7.2 : -2})`} pointerEvents="none">
          <rect x="0" y="1.6" width="4" height="3.1" rx="0.6" fill="#b8770f" />
          <path d="M0.8 1.7 V1 a1.2 1.2 0 0 1 2.4 0 V1.7" fill="none" stroke="#b8770f" strokeWidth="0.6" />
        </g>
      )}
    </g>
  )
})
const LABELS = { sink: 'SINK', dishwasher: 'DW', fridge: 'FRIDGE', range: 'RANGE', hood: '', microwave: 'MW', table: 'TABLE', stairs: 'STAIRS', tv: 'TV' }

function WallsLayer({ space, units }) {
  const wc = '#55595e'
  const byId_ = Object.fromEntries(space.house.rooms.map((r) => [r.id, r]))
  const out = []
  for (const p of space.pieces) {
    const R = (a, b, key, fill = wc, extra = {}) => {
      const r = p.axis === 'h' ? { x: a, y: p.p0, width: b - a, height: p.p1 - p.p0 } : { x: p.p0, y: a, width: p.p1 - p.p0, height: b - a }
      out.push(<rect key={key} {...r} fill={fill} {...extra} />)
    }
    const parts = solidParts(p, 1000).filter((q) => q.floor && !q.riser)
    parts.forEach((q, i) => R(q.a, q.b, p.id + 's' + i))
    const inView = p.rooms.filter((id) => space.ids.includes(id))
    const mid = (p.p0 + p.p1) / 2
    for (const o of p.openings) {
      const key = p.id + o.id + o.roomId
      if (o.type === 'window') {
        R(o.a, o.b, key + 'w', '#ffffff', { stroke: wc, strokeWidth: 1, vectorEffect: 'non-scaling-stroke' })
        out.push(p.axis === 'h'
          ? <line key={key + 'l'} x1={o.a} y1={mid} x2={o.b} y2={mid} stroke="#3b82c4" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
          : <line key={key + 'l'} x1={mid} y1={o.a} x2={mid} y2={o.b} stroke="#3b82c4" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />)
      } else if (o.type === 'door') {
        // swing arc into the room that owns the door
        const host = byId_[o.roomId]
        if (!host) continue
        const side = p.sides[host.id], f = sideLine(host, side).at, n = side === 'N' || side === 'W' ? 1 : -1, r = o.b - o.a
        const H = p.axis === 'h' ? [o.a, f] : [f, o.a]
        const L = p.axis === 'h' ? [o.a, f + n * r] : [f + n * r, o.a]
        const E = p.axis === 'h' ? [o.b, f] : [f, o.b]
        const angL = Math.atan2(L[1] - H[1], L[0] - H[0]), angE = Math.atan2(E[1] - H[1], E[0] - H[0])
        let dA = angE - angL; while (dA > Math.PI) dA -= 2 * Math.PI; while (dA <= -Math.PI) dA += 2 * Math.PI
        out.push(<path key={key + 'd'} d={`M${H[0]} ${H[1]} L${L[0]} ${L[1]} A${r} ${r} 0 0 ${dA > 0 ? 1 : 0} ${E[0]} ${E[1]}`} fill="none" stroke="#6b7178" strokeWidth="1" strokeDasharray="3 2.5" vectorEffect="non-scaling-stroke" />)
      } else if (o.type === 'open' || o.type === 'opening') {
        if (inView.length === 2) continue // both rooms shown: just a passage
        const host = byId_[inView[0]]
        const other = p.rooms.find((id) => id !== host.id)
        const f = sideLine(host, p.sides[host.id]).at
        const pts = p.axis === 'h' ? [o.a, f, o.b, f] : [f, o.a, f, o.b]
        out.push(<line key={key + 'o'} x1={pts[0]} y1={pts[1]} x2={pts[2]} y2={pts[3]} stroke="#8a8f95" strokeWidth="1.4" strokeDasharray="7 5" vectorEffect="non-scaling-stroke" />)
        if (o.b - o.a > 30) {
          const o2 = p.sides[host.id], k = o2 === 'N' || o2 === 'W' ? -6 : 6
          const tx = p.axis === 'h' ? (o.a + o.b) / 2 : f + k, ty = p.axis === 'h' ? f + k : (o.a + o.b) / 2
          out.push(<text key={key + 't'} x={tx} y={ty} fontSize="3" fontFamily={FONT} fill="#7a8087" textAnchor="middle" dominantBaseline="central" transform={p.axis === 'h' ? undefined : `rotate(-90 ${tx} ${ty})`}>open to {other ? byId_[other]?.name.toLowerCase() : 'outside'}</text>)
        }
      }
    }
  }
  void units
  return <g pointerEvents="none">{out}</g>
}

/**
 * Click targets over every wall, removed stretches included, so any wall can be picked and edited.
 * Drawn under the furniture, so a cabinet against a wall still gets the click.
 */
function WallHits({ space, toPlan, tool }) {
  if (tool === 'measure') return null
  return (
    <g>
      {space.pieces.map((p) => {
        const t = Math.max(p.p1 - p.p0, 6), mid = (p.p0 + p.p1) / 2
        const r = p.axis === 'h' ? { x: p.a, y: mid - t / 2, width: p.b - p.a, height: t } : { x: mid - t / 2, y: p.a, width: t, height: p.b - p.a }
        return (
          <rect key={p.id} {...r} fill="transparent" style={{ cursor: 'pointer' }}
            onPointerDown={(e) => {
              if (e.button !== 0) return
              e.stopPropagation()
              const [x, y] = toPlan(e)
              useStore.getState().selectWall(p.id, Math.max(p.a, Math.min(p.b, p.axis === 'h' ? x : y)))
            }}><title>Click to edit this wall</title></rect>
        )
      })}
    </g>
  )
}
function WallSelected({ space }) {
  const wall = useStore((s) => s.wall)
  const p = wall && space.pieces.find((q) => q.id === wall.pid)
  if (!p) return null
  const t = Math.max(p.p1 - p.p0, 5), mid = (p.p0 + p.p1) / 2
  const r = p.axis === 'h' ? { x: p.a, y: mid - t / 2, width: p.b - p.a, height: t } : { x: mid - t / 2, y: p.a, width: t, height: p.b - p.a }
  const m = p.axis === 'h' ? { cx: wall.at, cy: mid } : { cx: mid, cy: wall.at }
  return (
    <g pointerEvents="none">
      <rect {...r} fill={ACCENT} fillOpacity="0.25" stroke={ACCENT} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <circle {...m} r={2.2} fill="#fff" stroke={ACCENT} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </g>
  )
}

function WalkOverlay({ grid }) {
  const { cols, rows, cell, reach, blocked, ox = 0, oy = 0 } = grid
  const paths = useMemo(() => {
    let ok = '', tight = ''
    for (let r = 0; r < rows; r++) {
      let c = 0
      while (c < cols) {
        const i = r * cols + c
        const kind = reach[i] ? 1 : blocked[i] ? 0 : 2
        let e = c
        while (e + 1 < cols && (reach[r * cols + e + 1] ? 1 : blocked[r * cols + e + 1] ? 0 : 2) === kind) e++
        const seg = `M${c * cell} ${r * cell}h${(e - c + 1) * cell}v${cell}h${-(e - c + 1) * cell}z`
        if (kind === 1) ok += seg; else if (kind === 2) tight += seg
        c = e + 1
      }
    }
    return { ok, tight }
  }, [grid])
  return (<g pointerEvents="none" transform={`translate(${ox} ${oy})`}><path d={paths.ok} fill="#34a36b" fillOpacity="0.2" /><path d={paths.tight} fill="#e0a12a" fillOpacity="0.2" /></g>)
}

export default function Plan2D({ design: designProp, readOnly = false, validation }) {
  const storeDesign = useStore((s) => s.design)
  const viewRooms = useStore((s) => s.ui.viewRooms)
  const design = viewOf(designProp || storeDesign, viewRooms)
  const { room, items } = design
  const space = room
  const selection = useStore((s) => (readOnly ? EMPTY : s.selection))
  const hover = useStore((s) => (readOnly ? null : s.hover))
  const ui = useStore((s) => s.ui)
  const guides = useStore((s) => s.guides)
  const measure = useStore((s) => s.measure)
  const units = ui.units
  const svgRef = useRef()
  const [vb, setVb] = useState(null)
  const base = { x: space.x0 - MARGIN, y: space.y0 - MARGIN, w: space.w + MARGIN * 2, h: space.d + MARGIN * 2 }
  const view = (!readOnly && vb && vb.key === space.key && vb) || base
  useEffect(() => { if (!readOnly) planApi.svg = svgRef.current; return () => { if (!readOnly) planApi.svg = null } }, [readOnly])

  const toPlan = (e) => {
    const svg = svgRef.current
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM().inverse())
    return [p.x, p.y]
  }
  const track = (onMove, onUp) => {
    const mv = (ev) => onMove(ev)
    const up = (ev) => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); onUp?.(ev) }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up)
  }

  const onItemDown = (e, it0) => {
    if (readOnly || e.button !== 0) return
    const st = useStore.getState()
    if (st.ui.tool === 'measure') return
    e.stopPropagation()
    // A ceiling light drawn over something (the pendant above the sink): the first click
    // picks what is underneath, a second click on the same spot picks the light.
    let it = it0
    if (it0.mount === 'ceiling' && !st.selection.includes(it0.id)) {
      const [px, py] = toPlan(e)
      const under = st.design.items.filter((o) => o.id !== it0.id && !o.hidden && o.mount !== 'ceiling' && o.kind !== 'rug').filter((o) => {
        const [lx, ly] = worldToLocal(o, px, py)
        return Math.abs(lx) <= o.w / 2 && Math.abs(ly) <= o.d / 2
      }).sort((a, b) => a.w * a.d - b.w * b.d)[0]
      if (under && !st.selection.includes(under.id)) it = under
    }
    // Shift (or Ctrl/Cmd) + click adds a piece to the selection; pressing a piece that is already selected
    // keeps the selection so all of it can be dragged together. A Shift-click without dragging removes it again.
    const additive = e.shiftKey || e.metaKey || e.ctrlKey
    const wasSelected = st.selection.includes(it.id)
    if (!wasSelected) st.select(it.id, additive, e.altKey)
    const p0 = toPlan(e)
    let session = null, moved = false
    const sx = e.clientX, sy = e.clientY
    track((ev) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 3) return
      if (!moved) {
        moved = true
        session = useStore.getState().dragStart(it.id)
        if (!session) { const cur = useStore.getState().design.items.find((i) => i.id === it.id); if (cur?.locked) useStore.getState().notify(`${cur.name} is locked${cur.fixed ? ' (fixed element)' : ''}. Unlock it in the properties panel to move it.`, 'warn') }
      }
      if (!session) return
      const p = toPlan(ev)
      useStore.getState().dragMove(session, p[0] - p0[0], p[1] - p0[1])
    }, () => {
      if (session) useStore.getState().dragEnd()
      else if (!moved && additive && wasSelected) useStore.getState().select(it.id, true, e.altKey) // Shift-click on a selected piece: unselect it
    })
  }

  const onBgDown = (e) => {
    if (readOnly) return
    const st = useStore.getState()
    const p0 = toPlan(e)
    if (st.ui.tool === 'measure' && e.button === 0) {
      const snap = (p) => (st.ui.snapGrid ? [Math.round(p[0] / st.ui.gridSize) * st.ui.gridSize, Math.round(p[1] / st.ui.gridSize) * st.ui.gridSize] : p)
      st.setMeasure({ a: snap(p0), b: snap(p0) })
      track((ev) => useStore.getState().setMeasure({ a: snap(p0), b: snap(toPlan(ev)) }))
      return
    }
    let moved = false
    const start = { ...view }
    const sx = e.clientX, sy = e.clientY
    const rect = svgRef.current.getBoundingClientRect()
    const scale = Math.max(view.w / rect.width, view.h / rect.height)
    track((ev) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 3) return
      moved = true
      setVb({ ...start, key: space.key, x: start.x - (ev.clientX - sx) * scale, y: start.y - (ev.clientY - sy) * scale })
    }, () => { if (!moved) useStore.getState().clearSelection() })
  }
  useEffect(() => {
    const el = svgRef.current
    if (!el || readOnly) return
    const onWheel = (e) => {
      e.preventDefault()
      const pt = el.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY
      const p = pt.matrixTransform(el.getScreenCTM().inverse())
      setVb((cur) => {
        const b0 = { key: space.key, x: space.x0 - MARGIN, y: space.y0 - MARGIN, w: space.w + MARGIN * 2, h: space.d + MARGIN * 2 }
        const v = cur && cur.key === space.key ? cur : b0
        const k = Math.exp(e.deltaY * 0.0015)
        const nw = Math.min(Math.max(v.w * k, 30), b0.w * 2.5)
        const f = nw / v.w
        return { key: space.key, x: p.x - (p.x - v.x) * f, y: p.y - (p.y - v.y) * f, w: nw, h: v.h * f }
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [readOnly, space.key])

  const sel = selection.length === 1 ? items.find((i) => i.id === selection[0]) : null
  const selClear = useMemo(() => (sel && sel.kind !== 'table' ? clearancesFor(sel, items, design) : []), [sel, items, design])

  const startResize = (e, it, axis, sign) => {
    e.stopPropagation()
    useStore.getState().begin()
    track((ev) => {
      const cur = useStore.getState().design.items.find((i) => i.id === it.id)
      const p = toPlan(ev)
      const [lx, lz] = worldToLocal(cur, p[0], p[1])
      const size = sign * (axis === 'w' ? lx : lz) + cur[axis] / 2
      useStore.getState().resizeTo(it.id, axis, sign, size)
    }, () => useStore.getState().end())
  }
  const startRotate = (e, it) => {
    e.stopPropagation()
    useStore.getState().begin()
    track((ev) => {
      const st = useStore.getState()
      const cur = st.design.items.find((i) => i.id === it.id)
      const p = toPlan(ev)
      let rot = normDeg(deg(Math.atan2(p[0] - cur.x, p[1] - cur.y)))
      const step = ev.shiftKey ? 1 : st.ui.snapGrid ? 15 : 1
      rot = normDeg(Math.round(rot / step) * step)
      if (rot === cur.rot) return
      const [x, y] = clampToRoom({ ...cur, rot }, cur.x, cur.y, viewOf(st.design, st.ui.viewRooms).room)
      st.patchItems([it.id], { rot, x, y }, { live: true })
    }, () => useStore.getState().end())
  }

  const onDrop = (e) => {
    if (readOnly) return
    const type = e.dataTransfer.getData('application/x-kitchen-item')
    if (!type) return
    e.preventDefault()
    const [x, y] = toPlan(e)
    useStore.getState().addItem(type, {}, { x, y })
  }

  const order = (it) => (it.kind === 'rug' ? -1 : it.mount === 'ceiling' ? 300 : it.z)
  const sorted = useMemo(() => [...items].filter((i) => !i.hidden && !(ui.hiddenKinds[kindGroup(i)] && !readOnly)).sort((a, b) => order(a) - order(b)), [items, ui.hiddenKinds, readOnly])
  const show = readOnly ? { dims: true, zones: true, walkable: false, labels: true, grid: true } : ui.show
  const colliding = validation?.collidingIds
  const k = view.w / base.w // zoom factor for handle sizes
  const hs = 3.2 * Math.min(1.4, Math.max(0.5, k))

  return (
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" className="plan-svg" viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} preserveAspectRatio="xMidYMid meet"
      onPointerDown={onBgDown} onDragOver={(e) => e.preventDefault()} onDrop={onDrop}
      style={{ cursor: !readOnly && ui.tool === 'measure' ? 'crosshair' : 'default', touchAction: 'none', background: '#f3f2ef' }}>
      <defs>
        <pattern id="grid12" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M12 0H0V12" fill="none" stroke="#000" strokeOpacity="0.16" strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
        </pattern>
        <pattern id="grid3" width="3" height="3" patternUnits="userSpaceOnUse">
          <path d="M3 0H0V3" fill="none" stroke="#000" strokeOpacity="0.05" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
        </pattern>
      </defs>
      {space.rects.map((q, i) => {
        const r = q.connector ? null : space.rooms.find((x) => x.id === q.roomId)
        const fl = byId(FLOORS, (r || space.rooms.find((x) => x.id === q.roomId) || space.rooms[0]).floor)
        const a = { x: q.x0, y: q.y0, width: q.x1 - q.x0, height: q.y1 - q.y0 }
        return (
          <g key={'f' + i}>
            <rect {...a} fill={fl.color} fillOpacity="0.22" />
            <rect {...a} fill="#ffffff" fillOpacity="0.5" />
            {show.grid && k < 0.75 && <rect {...a} fill="url(#grid3)" pointerEvents="none" />}
            {show.grid && <rect {...a} fill="url(#grid12)" pointerEvents="none" />}
          </g>
        )
      })}
      {space.rooms.length > 1 && show.labels && space.rooms.map((r) => (
        <g key={'lbl' + r.id} pointerEvents="none" opacity="0.55">
          <text x={r.x + r.w / 2} y={r.y + r.d / 2 - 3} fontSize={Math.min(9, r.w / 9)} fontFamily={FONT} fontWeight="700" fill="#7b8087" textAnchor="middle" dominantBaseline="central">{r.name.toUpperCase()}</text>
          <text x={r.x + r.w / 2} y={r.y + r.d / 2 + Math.min(9, r.w / 9) * 0.9} fontSize={Math.min(6, r.w / 13)} fontFamily={FONT} fill="#7b8087" textAnchor="middle" dominantBaseline="central">{fmt(r.w, units)} × {fmt(r.d, units)}</text>
        </g>
      ))}
      {!readOnly && <WallHits space={space} toPlan={toPlan} tool={ui.tool} />}
      {show.walkable && validation && <WalkOverlay grid={validation.grid} />}
      {show.zones && validation?.zones.map((z) => (
        <polygon key={z.id} points={z.cs.map((c) => c.join(',')).join(' ')} fill={z.blocked || z.unreachable ? '#d93f3f' : '#2f6fdd'} fillOpacity={z.blocked || z.unreachable ? 0.16 : 0.06}
          stroke={z.blocked || z.unreachable ? '#d93f3f' : '#2f6fdd'} strokeOpacity="0.7" strokeWidth="1" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" pointerEvents="none" />
      ))}
      {sorted.map((it) => (
        <g key={it.id} onPointerDown={(e) => onItemDown(e, it)} onPointerEnter={readOnly ? undefined : () => useStore.getState().setHover(it.id)} onPointerLeave={readOnly ? undefined : () => useStore.getState().setHover(null)}
          style={{ cursor: readOnly || ui.tool === 'measure' ? 'inherit' : it.locked ? 'not-allowed' : 'move' }}>
          <Glyph it={it} design={design} selected={selection.includes(it.id)} colliding={colliding?.has(it.id)} hovered={hover === it.id} showLabel={show.labels} />
        </g>
      ))}
      <WallsLayer space={space} units={units} />
      {!readOnly && <WallSelected space={space} />}
      {/* overall dimensions (one room: the room; several: each room's own width / depth along its top and left) */}
      {space.rooms.length === 1
        ? <>
          <Dim a={[space.x0, space.y0 - 15]} b={[space.x1, space.y0 - 15]} label={fmt(space.w, units)} color="#4b5057" fs={3.8} />
          <Dim a={[space.x0 - 15, space.y0]} b={[space.x0 - 15, space.y1]} label={fmt(space.d, units)} color="#4b5057" fs={3.8} />
        </>
        : show.dims && <>
          <Dim a={[space.x0, space.y0 - 15]} b={[space.x1, space.y0 - 15]} label={fmt(space.w, units)} color="#4b5057" fs={4.2} />
          <Dim a={[space.x0 - 15, space.y0]} b={[space.x0 - 15, space.y1]} label={fmt(space.d, units)} color="#4b5057" fs={4.2} />
        </>}
      {/* table clearances */}
      {show.dims && validation?.tableInfo.map((t) => t.sides.filter((s) => s.dist > 0.5 && isFinite(s.dist)).map((s) => (
        <Dim key={t.id + s.side} a={s.from} b={s.to} label={fmt(s.dist, units)} color={clearColor(s.dist)} dashed />
      )))}
      {show.dims && validation && Object.entries(validation.chairInfo).filter(([id, pb]) => pb.dist < 16 || selection.includes(id)).map(([id, pb]) => (
        pb.dist > 0.5 && isFinite(pb.dist) && <Dim key={'pb' + id} a={pb.from} b={pb.to} label={fmt(pb.dist, units)} color={pb.dist < 8 ? '#d93f3f' : pb.dist < 16 ? '#c9820a' : '#2b8a57'} fs={2.8} />
      ))}
      {show.dims && selClear.filter((c) => c.dist > 0.5 && isFinite(c.dist)).map((c) => <Dim key={c.side} a={c.from} b={c.to} label={fmt(c.dist, units)} />)}
      {guides.map((g, i) => <line key={i} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke="#e0369a" strokeWidth="1.2" strokeDasharray="5 3" vectorEffect="non-scaling-stroke" pointerEvents="none" />)}
      {/* selection handles */}
      {!readOnly && sel && !sel.locked && ui.tool !== 'measure' && (
        <g transform={`translate(${sel.x} ${sel.y}) rotate(${-sel.rot})`}>
          <line x1="0" y1={sel.d / 2} x2="0" y2={sel.d / 2 + 9 * Math.min(1.3, Math.max(0.6, k))} stroke={ACCENT} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          <circle cx="0" cy={sel.d / 2 + 9 * Math.min(1.3, Math.max(0.6, k))} r={hs * 0.62} fill="#fff" stroke={ACCENT} strokeWidth="1.6" vectorEffect="non-scaling-stroke" style={{ cursor: 'grab' }} onPointerDown={(e) => startRotate(e, sel)}><title>Drag to rotate (Shift = 1° steps)</title></circle>
          {[['w', 1, sel.w / 2, 0], ['w', -1, -sel.w / 2, 0], ['d', 1, 0, sel.d / 2], ['d', -1, 0, -sel.d / 2]].map(([axis, sign, x, y]) => (
            <rect key={axis + sign} x={x - hs / 2} y={y - hs / 2} width={hs} height={hs} rx="0.5" fill="#fff" stroke={ACCENT} strokeWidth="1.6" vectorEffect="non-scaling-stroke"
              style={{ cursor: axis === 'w' ? 'ew-resize' : 'ns-resize' }} onPointerDown={(e) => startResize(e, sel, axis, sign)}><title>Drag to resize</title></rect>
          ))}
        </g>
      )}
      {!readOnly && measure && <Dim a={measure.a} b={measure.b} label={fmt(Math.hypot(measure.b[0] - measure.a[0], measure.b[1] - measure.a[1]), units)} color="#b3247c" fs={3.8} />}
    </svg>
  )
}
const EMPTY = []
void corners; void localToWorld; void WALL_COLORS
