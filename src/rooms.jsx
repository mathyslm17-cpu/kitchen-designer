// The Rooms page: pick which rooms are shown and edited together, and lay out the floor plan of the house.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from './store.js'
import { wallPieces, solidParts, presetViews, ROOM_TYPES, viewName } from './house.js'
import { Icon, Len, Sel } from './controls.jsx'
import { fmt, fmtArea } from './units.js'

const ccw = <span style={{ display: 'inline-flex', transform: 'scaleX(-1)' }}>{Icon.rotate}</span>
function Turn({ ids, label }) {
  const go = (dir) => useStore.getState().rotateRooms(ids, dir)
  return (
    <span className="turn-pair">
      <button type="button" className="ic" title={`Turn ${label} a quarter turn to the left`} aria-label={`Turn ${label} left`} disabled={!ids.length} onClick={() => go(-1)}>{ccw}</button>
      <button type="button" className="ic" title={`Turn ${label} a quarter turn to the right`} aria-label={`Turn ${label} right`} disabled={!ids.length} onClick={() => go(1)}>{Icon.rotate}</button>
    </span>
  )
}

const FONT = 'Inter, system-ui, -apple-system, Segoe UI, sans-serif'
const ROOM_TINT = { kitchen: '#d9efe9', living: '#f1e7d6', dining: '#f3e6dc', hall: '#ecebe7', entry: '#e6e9f0', bath: '#dfeef5', bed: '#ece4f1', office: '#e8efe1', laundry: '#e3eef0', other: '#eeeeee' }

function HouseMap({ house, picked, toggle, units, onMoveStart }) {
  const svgRef = useRef()
  const pieces = wallPieces(house)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const r of house.rooms) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.d) }
  const M = 30
  const toPlan = (e) => { const svg = svgRef.current; const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const p = pt.matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y] }
  return (
    <svg ref={svgRef} className="house-map" viewBox={`${x0 - M} ${y0 - M} ${x1 - x0 + M * 2} ${y1 - y0 + M * 2}`} preserveAspectRatio="xMidYMid meet">
      {house.rooms.map((r) => {
        const on = picked.includes(r.id)
        return (
          <g key={r.id} style={{ cursor: 'pointer' }} onPointerDown={(e) => onMoveStart(e, r, toPlan)} onClick={() => toggle(r.id)}>
            <rect x={r.x} y={r.y} width={r.w} height={r.d} fill={on ? '#bfe3da' : ROOM_TINT[r.type] || '#eee'} stroke={on ? '#0e8f7e' : 'none'} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
            <text x={r.x + r.w / 2} y={r.y + r.d / 2 - 4} fontSize={Math.min(13, r.w / 8)} fontFamily={FONT} fontWeight="700" fill={on ? '#0b6f62' : '#4b5057'} textAnchor="middle" pointerEvents="none">{r.name}</text>
            <text x={r.x + r.w / 2} y={r.y + r.d / 2 + Math.min(13, r.w / 8)} fontSize={Math.min(9, r.w / 12)} fontFamily={FONT} fill="#6b7178" textAnchor="middle" pointerEvents="none">{fmt(r.w, units)} × {fmt(r.d, units)}</text>
            {on && <g transform={`translate(${r.x + 8} ${r.y + 8})`} pointerEvents="none"><circle r="6" fill="#0e8f7e" /><path d="M-3 0l2 2.2 4-4.4" stroke="#fff" strokeWidth="1.6" fill="none" /></g>}
          </g>
        )
      })}
      <g pointerEvents="none">
        {pieces.map((p) => solidParts(p, 1000).filter((q) => q.floor && !q.riser).map((q, i) => (
          p.axis === 'h'
            ? <rect key={p.id + i} x={q.a} y={p.p0} width={q.b - q.a} height={p.p1 - p.p0} fill="#55595e" />
            : <rect key={p.id + i} x={p.p0} y={q.a} width={p.p1 - p.p0} height={q.b - q.a} fill="#55595e" />
        )))}
        {pieces.map((p) => p.openings.filter((o) => o.type === 'window').map((o) => {
          const mid = (p.p0 + p.p1) / 2
          return p.axis === 'h'
            ? <line key={p.id + o.id} x1={o.a} y1={mid} x2={o.b} y2={mid} stroke="#3b82c4" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            : <line key={p.id + o.id} x1={mid} y1={o.a} x2={mid} y2={o.b} stroke="#3b82c4" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        }))}
      </g>
    </svg>
  )
}

export function RoomsModal() {
  const design = useStore((s) => s.design)
  const ui = useStore((s) => s.ui)
  const st = useStore.getState()
  const house = design.house
  const [picked, setPicked] = useState(() => ui.viewRooms.filter((id) => house.rooms.some((r) => r.id === id)))
  const presets = useMemo(() => presetViews(house), [house])
  const units = ui.units
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const dragged = useRef(false)
  // R turns the picked rooms right, Shift+R left (not while typing in the table)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key.toLowerCase() !== 'r' || e.metaKey || e.ctrlKey || e.altKey) return
      if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) return
      if (!picked.length) return
      e.preventDefault(); e.stopPropagation()
      useStore.getState().rotateRooms(picked, e.shiftKey ? -1 : 1)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [picked])
  const onMoveStart = (e, r, toPlan) => {
    if (e.button !== 0) return
    dragged.current = false
    const p0 = toPlan(e), start = { x: r.x, y: r.y }
    const sx = e.clientX, sy = e.clientY
    let begun = false
    const mv = (ev) => {
      if (!begun && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return
      if (!begun) { begun = true; dragged.current = true; useStore.getState().begin() }
      const p = toPlan(ev)
      const snap = (v) => Math.round(v * 2) / 2
      useStore.getState().setRoomProps(r.id, { x: snap(start.x + p[0] - p0[0]), y: snap(start.y + p[1] - p0[1]) }, true)
    }
    const up = () => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up)
      if (begun) useStore.getState().end()
      setTimeout(() => { dragged.current = false }, 0)
    }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up)
  }
  const apply = (ids) => { st.setViewRooms(ids); st.setModal(null) }
  const total = house.rooms.reduce((a, r) => a + r.w * r.d, 0)
  return (
    <div className="modal-back" onPointerDown={(e) => { if (e.target === e.currentTarget) st.setModal(null) }}>
      <div className="modal wide rooms-modal">
        <header><h2>Rooms</h2><span className="sub">Choose the rooms to show and edit together — then drag furniture between them.</span><button type="button" className="ic" onClick={() => st.setModal(null)}>{Icon.x}</button></header>
        <div className="rooms-layout">
          <div className="rooms-left">
            <div className="preset-row">
              {presets.map((v) => (
                <button key={v.name} type="button" className={`btn ${v.ids.length === picked.length && v.ids.every((id) => picked.includes(id)) ? 'on' : ''}`} onClick={() => apply(v.ids)} title={`Show ${v.name.toLowerCase()}`}>{v.name}</button>
              ))}
            </div>
            <div className="map-wrap">
              <HouseMap house={house} picked={picked} units={units} toggle={(id) => { if (!dragged.current) toggle(id) }} onMoveStart={onMoveStart} />
            </div>
            <div className="turn-row">
              <span className="turn-group"><span>Turn picked rooms</span><Turn ids={picked} label="the picked rooms" /></span>
              <span className="turn-group"><span>Turn whole floor</span><Turn ids={house.rooms.map((r) => r.id)} label="the whole floor" /></span>
            </div>
            <p className="hint">Click rooms to pick them; drag a room to move it (its furniture moves with it). Turning a room (R / Shift+R for the picked rooms) takes its doors, windows and furniture with it. Rooms that sit within 12" of each other share a wall. First floor ≈ {fmtArea(total, units)} inside the walls.</p>
            <div className="btn-row">
              <button type="button" className="btn primary" disabled={!picked.length} onClick={() => apply(picked)}>Show {picked.length ? viewName(house, picked) : 'selected rooms'}</button>
              <button type="button" className="btn" onClick={() => setPicked(house.rooms.map((r) => r.id))}>Pick all</button>
              <button type="button" className="btn" onClick={() => setPicked([])}>Clear</button>
            </div>
          </div>
          <div className="rooms-right">
            <table className="rooms-table">
              <thead><tr><th /><th>Room</th><th>Type</th><th>Width</th><th>Depth</th><th>From left</th><th>From top</th><th>Ceiling</th><th>Turn</th><th /></tr></thead>
              <tbody>
                {house.rooms.map((r) => (
                  <tr key={r.id} className={picked.includes(r.id) ? 'on' : ''}>
                    <td><input type="checkbox" checked={picked.includes(r.id)} onChange={() => toggle(r.id)} aria-label={`Show ${r.name}`} /></td>
                    <td><input className="text-input" value={r.name} onChange={(e) => st.setRoomProps(r.id, { name: e.target.value })} onKeyDown={(e) => e.stopPropagation()} /></td>
                    <td><Sel value={r.type} onChange={(type) => st.setRoomProps(r.id, { type })} options={ROOM_TYPES} /></td>
                    <td><Len value={r.w} units={units} min={24} max={720} onChange={(w) => st.setRoomProps(r.id, { w })} /></td>
                    <td><Len value={r.d} units={units} min={24} max={720} onChange={(d) => st.setRoomProps(r.id, { d })} /></td>
                    <td><Len value={r.x} units={units} min={-600} max={1200} onChange={(x) => st.setRoomProps(r.id, { x })} /></td>
                    <td><Len value={r.y} units={units} min={-600} max={1200} onChange={(y) => st.setRoomProps(r.id, { y })} /></td>
                    <td><Len value={r.h} units={units} min={84} max={144} onChange={(h) => st.setRoomProps(r.id, { h })} /></td>
                    <td><Turn ids={[r.id]} label={r.name} /></td>
                    <td><button type="button" className="ic" title="Delete room (and the furniture in it)" disabled={house.rooms.length < 2}
                      onClick={() => { if (confirm(`Delete “${r.name}” and everything in it? You can undo this.`)) { st.removeRoom(r.id); setPicked((p) => p.filter((x) => x !== r.id)) } }}>{Icon.trash}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="btn-row">
              <button type="button" className="btn" onClick={() => { const id = st.addRoom(); setPicked((p) => [...p, id]) }}>{Icon.plus} Add a room</button>
            </div>
            <div className="note">
              <span><b>Measurements are a first draft</b> from the hand sketch (32' × 37') and the photos. Sizes are inside the walls; “from left / from top” place each room on the floor. Type in the real numbers from your measurement sheet and everything updates, including the 3D view. Doors and windows are edited per room in Room settings.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
