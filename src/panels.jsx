import React, { useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useStore, useView, LIGHT_PRESETS } from './store.js'
import { ROOM_TYPES, OPENING_TYPES, SIDE_NAMES, sideLen, roomAt, wallPieces, sideLine } from './house.js'
import { CATALOG, CATEGORIES, limitsFor, catalogByType } from './catalog.js'
import {
  CABINET_FINISHES, COUNTERTOPS, COUNTER_EDGES, COUNTER_SURFACE, FLOORS, WALL_COLORS, BACKSPLASHES, APPLIANCE_FINISHES, METALS, WOODS, FABRICS, SHEENS,
} from './materials.js'
import { Section, Row, Len, Num, Sel, Toggle, Seg, Swatches, Slider, Icon, Thumb } from './controls.jsx'
import { fmt, fmtArea, fmtDims } from './units.js'
import { aabb, hasCountertop, tableCapacity, SEATS_REQUIRED, normDeg, nicheRange, cubeHost, cubeGrid } from './geometry.js'
import { kindGroup } from './Scene3D.jsx'

// =====================================================================
// Left sidebar
// =====================================================================
function LibraryCard({ entry, units }) {
  const addItem = useStore((s) => s.addItem)
  const sizes = entry.widths || null
  const f = (v) => fmt(v, units, { feet: false })
  return (
    <div className="card" draggable onDragStart={(e) => { e.dataTransfer.setData('application/x-kitchen-item', entry.type); e.dataTransfer.effectAllowed = 'copy' }}>
      <button type="button" className="card-main" onClick={() => addItem(entry.type)} title={`Add ${entry.name} — or drag it into either view`}>
        <Thumb entry={entry} />
        <span className="card-name">{entry.name}</span>
        <span className="card-dim">{f(entry.w)} × {f(entry.d)} × {f(entry.h)}</span>
      </button>
      {sizes && (
        <div className="chips" title="Width variations">
          {sizes.map((w) => <button key={w} type="button" className="chip" onClick={() => addItem(entry.type, { w })}>{f(w)}</button>)}
        </div>
      )}
      {entry.sizes && (
        <div className="chips" title="Size variations">
          {entry.sizes.map(([w, d]) => <button key={w + 'x' + d} type="button" className="chip" onClick={() => addItem(entry.type, { w, d })}>{entry.props.shape === 'round' ? `⌀ ${f(w)}` : `${w}×${d}`}</button>)}
        </div>
      )}
    </div>
  )
}

/** The room the room settings / finishes act on. */
export function useActiveRoom() {
  const design = useStore((s) => s.design)
  const id = useStore((s) => s.activeRoomId())
  void useStore((s) => s.ui.viewRooms)
  return design.house.rooms.find((r) => r.id === id) || design.house.rooms[0]
}

function FinishLibrary({ cat }) {
  const design = useStore((s) => s.design)
  const setRoom = useStore((s) => s.setRoom)
  const room = useActiveRoom()
  const setCountertop = useStore((s) => s.setCountertop)
  const Tile = ({ f, on, onClick }) => (
    <button type="button" className={`mat-tile ${on ? 'on' : ''}`} onClick={onClick}>
      <span className="mat-chip" style={{ background: f.color || '#fff', backgroundImage: f.tex === 'planks' ? `repeating-linear-gradient(0deg, ${f.a}, ${f.a} 6px, ${f.b} 7px)` : f.tex === 'checker' ? `conic-gradient(${f.a} 25%, ${f.b} 0 50%, ${f.a} 0 75%, ${f.b} 0)` : f.tex === 'subway' || f.tex === 'tile' ? `linear-gradient(${f.b} 1px, transparent 1px), linear-gradient(90deg, ${f.b} 1px, ${f.a} 1px)` : f.tex === 'marble' ? `linear-gradient(120deg, ${f.a} 40%, ${f.b} 48%, ${f.a} 56%)` : f.tex === 'granite' ? `radial-gradient(${f.b} 1px, ${f.a} 1.5px)` : f.tex === 'wood' ? `repeating-linear-gradient(90deg, ${f.a}, ${f.b} 5px, ${f.a} 11px)` : undefined, backgroundSize: f.tex === 'checker' ? '20px 20px' : f.tex === 'subway' ? '16px 8px' : f.tex === 'tile' ? '12px 12px' : f.tex === 'granite' ? '4px 4px' : undefined }} />
      <span>{f.name}</span>{f.type && <em>{f.type}</em>}
    </button>
  )
  if (cat === 'flooring') return (
    <div className="mat-list"><p className="hint">Click a floor to apply it to the {room.name.toLowerCase()} (choose the room in Room settings).</p>
      {FLOORS.map((f) => <Tile key={f.id} f={f} on={room.floor === f.id} onClick={() => setRoom({ floor: f.id })} />)}</div>
  )
  if (cat === 'walls') return (
    <div className="mat-list">
      <p className="hint">Wall paint — {room.name}</p>
      {WALL_COLORS.map((f) => <Tile key={f.id} f={f} on={room.wallColor === f.id} onClick={() => setRoom({ wallColor: f.id })} />)}
      <p className="hint">Backsplash (follows your counter runs)</p>
      {BACKSPLASHES.map((f) => <Tile key={f.id} f={f} on={room.backsplash === f.id} onClick={() => setRoom({ backsplash: f.id })} />)}
    </div>
  )
  return (
    <div className="mat-list"><p className="hint">Countertop material for all counters. Individual cabinets can override it.</p>
      {COUNTERTOPS.map((f) => <Tile key={f.id} f={f} on={design.countertop.material === f.id} onClick={() => setCountertop({ material: f.id })} />)}</div>
  )
}

export function Library() {
  const cat = useStore((s) => s.ui.libCat)
  const units = useStore((s) => s.ui.units)
  const setUI = useStore((s) => s.setUI)
  const addDiningSet = useStore((s) => s.addDiningSet)
  const [q, setQ] = useState('')
  const entries = useMemo(() => {
    const t = q.trim().toLowerCase()
    return t ? CATALOG.filter((c) => c.name.toLowerCase().includes(t)) : CATALOG.filter((c) => c.cat === cat)
  }, [cat, q])
  return (
    <div className="library">
      <input className="search" placeholder="Search the library…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
      <div className="lib-body">
        <nav className="cats">
          {CATEGORIES.map((c) => <button key={c.id} type="button" className={!q && cat === c.id ? 'on' : ''} onClick={() => { setQ(''); setUI({ libCat: c.id }) }}>{c.name}</button>)}
        </nav>
        <div className="cards">
          {!q && (cat === 'flooring' || cat === 'walls') && <FinishLibrary cat={cat} />}
          {!q && cat === 'tables' && (
            <button type="button" className="set-btn" onClick={() => addDiningSet('table-rect')}>{Icon.plus} Table + 6 chairs set</button>
          )}
          {entries.map((e) => <LibraryCard key={e.type} entry={e} units={units} />)}
          {!q && cat === 'countertops' && <FinishLibrary cat={cat} />}
          {q && !entries.length && <p className="hint">Nothing matches “{q}”.</p>}
        </div>
      </div>
    </div>
  )
}

export function Outliner() {
  const items = useView().items
  const selection = useStore((s) => s.selection)
  const select = useStore((s) => s.select)
  const patchItems = useStore((s) => s.patchItems)
  const adv = useStore((s) => s.ui.advancedUnlock)
  const setUI = useStore((s) => s.setUI)
  const groups = useMemo(() => {
    const g = {}
    for (const it of items) (g[kindGroup(it)] ||= []).push(it)
    return g
  }, [items])
  const names = { baseCabinets: 'Base & tall cabinets', wallCabinets: 'Wall cabinets', appliances: 'Appliances', dining: 'Table & chairs', furniture: 'Sofas, beds & furniture', bath: 'Bathroom fixtures', structure: 'Stairs', storage: 'Shelves & storage', lighting: 'Lighting', decor: 'Decor & accessories' }
  return (
    <div className="outliner">
      {Object.keys(names).filter((k) => groups[k]).map((k) => (
        <div key={k} className="ol-group">
          <h4>{names[k]} <span>{groups[k].length}</span></h4>
          {groups[k].map((it) => (
            <div key={it.id} className={`ol-row ${selection.includes(it.id) ? 'on' : ''} ${it.hidden ? 'dim' : ''}`} onClick={(e) => select(it.id, e.shiftKey || e.metaKey, true)}>
              <span className="ol-name">{it.name}{it.groupId && <i title="Grouped"> ⧉</i>}</span>
              <button type="button" className="ic" title={it.hidden ? 'Show' : 'Hide'} onClick={(e) => { e.stopPropagation(); patchItems([it.id], { hidden: !it.hidden }, { force: true }) }}>{it.hidden ? Icon.eyeOff : Icon.eye}</button>
              <button type="button" className={`ic ${it.locked ? 'locked' : ''}`} title={it.locked ? (it.fixed ? 'Fixed element: click to unlock' : 'Unlock') : 'Lock'}
                onClick={(e) => { e.stopPropagation(); if (it.fixed && !adv) setUI({ advancedUnlock: true }); patchItems([it.id], { locked: !it.locked }, { force: true }) }}>{it.locked ? Icon.lock : Icon.unlock}</button>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

// =====================================================================
// Right sidebar — selected object
// =====================================================================
const DOOR_STYLES = [{ id: 'shaker', name: 'Shaker' }, { id: 'slab', name: 'Flat slab' }, { id: 'beadboard', name: 'Beadboard' }, { id: 'raised', name: 'Raised panel' }, { id: 'glass', name: 'Glass front' }]
const HANDLES = [{ id: 'bar', name: 'Bar pull' }, { id: 'knob', name: 'Knob' }, { id: 'cup', name: 'Cup pull' }, { id: 'edge', name: 'Edge pull' }, { id: 'none', name: 'Handleless' }]
// Mug colours: the id is the colour itself, so the 3D model can use it directly.
const CUP_COLORS = [['#f4f1ea', 'White'], ['#1f1f20', 'Black'], ['#c9573c', 'Terracotta'], ['#3f6a7c', 'Blue'], ['#7d8c6a', 'Sage'], ['#e3c27a', 'Mustard']].map(([id, name]) => ({ id, name, color: id }))
const INTERIORS = [{ id: 'shelves', name: 'Adjustable shelves' }, { id: 'dividers', name: 'Shelf + divider' }, { id: 'pullout', name: 'Pull-out baskets' }, { id: 'carousel', name: 'Carousel' }, { id: 'empty', name: 'Empty' }]

function CabinetProps({ it, set, ids }) {
  const p = it.props
  const isBase = hasCountertop({ ...it, props: { ...p, countertop: true } })
  // useShallow: the selector builds a new array each call; without it zustand sees a change on every render and loops.
  const cabinetIds = useStore(useShallow((s) => s.design.items.filter((i) => i.kind === 'cabinet').map((i) => i.id)))
  const patchProps = useStore((s) => s.patchProps)
  const notify = useStore((s) => s.notify)
  return (
    <>
      <Section title="Fronts">
        {!p.open && p.sub !== 'blind' && <Row label="Door style"><Sel value={p.style} onChange={(style) => set({ style })} options={DOOR_STYLES} /></Row>}
        <div className="stack"><span className="row-label">Front colour</span><Swatches list={CABINET_FINISHES} value={p.color} onChange={(color) => set({ color })} custom /></div>
        <div className="stack"><span className="row-label">Cabinet body</span><Swatches list={CABINET_FINISHES} value={p.bodyColor ?? p.color} onChange={(bodyColor) => set({ bodyColor })} custom /></div>
        <Row label="Finish"><Seg value={p.sheen} onChange={(sheen) => set({ sheen })} options={SHEENS} /></Row>
        {!p.open && p.sub !== 'blind' && <>
          <Row label="Handles"><Sel value={p.handle} onChange={(handle) => set({ handle })} options={HANDLES} /></Row>
          <Row label="Handle finish"><Sel value={p.handleFinish} onChange={(handleFinish) => set({ handleFinish })} options={METALS} /></Row>
        </>}
        <button type="button" className="btn ghost wide" onClick={() => { patchProps(cabinetIds, { style: p.style, color: p.color, bodyColor: p.bodyColor ?? p.color, sheen: p.sheen, handle: p.handle, handleFinish: p.handleFinish }); notify('Applied this front style to every cabinet.', 'ok') }}>Apply this style to all cabinets</button>
      </Section>
      <Section title="Configuration">
        {p.sub !== 'blind' && <>
          <Row label="Open shelving"><Toggle checked={p.open} onChange={(open) => set({ open })} /></Row>
          {!p.open && <Row label="Doors"><Num value={p.doors} min={0} max={4} onChange={(doors) => set({ doors })} /></Row>}
          {!p.open && <Row label="Drawers"><Num value={p.drawers} min={0} max={6} onChange={(drawers) => set({ drawers })} /></Row>}
          {!p.open && p.doors === 1 && <Row label="Hinge side"><Seg value={p.hinge} onChange={(hinge) => set({ hinge })} options={[{ id: 'left', name: 'Left' }, { id: 'right', name: 'Right' }]} /></Row>}
          {p.sub === 'tall' && <Row label="Door tiers"><Num value={p.tiers || 1} min={1} max={3} onChange={(tiers) => set({ tiers })} /></Row>}
        </>}
        <Row label="Interior"><Sel value={p.interior} onChange={(interior) => set({ interior })} options={INTERIORS} /></Row>
        <Row label="Shelves"><Num value={p.shelves} min={0} max={8} onChange={(shelves) => set({ shelves })} /></Row>
        {!p.open && p.sub !== 'blind' && <Row label="Show interior"><Toggle checked={p.ajar} onChange={(ajar) => set({ ajar })} title="Opens the doors and drawers in 3D" /></Row>}
        {!p.open && !['sink', 'island', 'blind'].includes(p.sub) && (
          <Row label="Open hole">
            <Toggle
              checked={p.sub === 'appliance'}
              title="Opens a hole in this cabinet that a microwave or storage baskets can sit in"
              onChange={(on) => set(on
                ? { sub: 'appliance', subWas: p.sub, nicheH: p.nicheH ?? 17, nicheY: p.nicheY ?? (it.mount === 'wall' || p.sub === 'wall' ? 0 : p.sub === 'tall' ? 38 : null) }
                : { sub: p.subWas || (it.mount === 'wall' ? 'wall' : 'base') })}
            />
          </Row>
        )}
        {p.sub === 'appliance' && <>
          <Row label="Hole height"><Num value={Math.round(nicheRange(it).b - nicheRange(it).a)} min={8} max={30} suffix="in" onChange={(nicheH) => set({ nicheH })} /></Row>
          <Row label="Hole from bottom"><Num value={Math.round(nicheRange(it).a - (it.mount === 'wall' ? 0 : 4))} min={0} max={80} suffix="in" onChange={(nicheY) => set({ nicheY })} /></Row>
          <p className="hint">Drag a microwave or a storage basket over this cabinet and it drops into the hole. Baskets line up side by side.</p>
        </>}
        {p.sub === 'island' && <Row label="Seating overhang"><Num value={p.overhang || 0} min={0} max={16} suffix="in" onChange={(overhang) => set({ overhang })} /></Row>}
      </Section>
      {isBase && ids.length === 1 && (
        <Section title="Countertop on this unit">
          <Row label="Has countertop"><Toggle checked={p.countertop} onChange={(countertop) => set({ countertop })} /></Row>
          {p.countertop && <Row label="Material"><Sel value={p.topMaterial || 'inherit'} onChange={(v) => set({ topMaterial: v === 'inherit' ? null : v })} options={[{ id: 'inherit', name: 'Same as kitchen' }, ...COUNTERTOPS]} /></Row>}
          {p.sub === 'sink' && <>
            <Row label="Basin"><Seg value={p.basin} onChange={(basin) => set({ basin })} options={[{ id: 'single', name: 'Single' }, { id: 'double', name: 'Double' }]} /></Row>
            <Row label="Faucet"><Sel value={p.faucetFinish} onChange={(faucetFinish) => set({ faucetFinish })} options={METALS} /></Row>
          </>}
        </Section>
      )}
    </>
  )
}

function TableProps({ it, set, validation, units }) {
  const p = it.props
  const arrangeChairs = useStore((s) => s.arrangeChairs)
  const toggleExtend = useStore((s) => s.toggleExtend)
  const patchItems = useStore((s) => s.patchItems)
  const notify = useStore((s) => s.notify)
  const info = validation.tableInfo.find((t) => t.id === it.id)
  const cap = tableCapacity(it)
  const sideName = { front: 'Front', back: 'Back', left: 'Left', right: 'Right' }
  return (
    <>
      <Section title="Dining for six">
        <div className="statline">
          <b className={info && info.seats >= SEATS_REQUIRED ? 'ok' : 'warn'}>{info?.seats ?? 0} / {SEATS_REQUIRED} seats</b>
          <span>comfortable capacity {cap}</span>
        </div>
        <span className="row-label">Arrange six chairs</span>
        <div className="btn-row">
          {p.shape === 'round'
            ? <button type="button" className="btn" onClick={() => arrangeChairs(it.id, 'round', 6)}>Evenly around</button>
            : <>
              <button type="button" className="btn" onClick={() => arrangeChairs(it.id, 'ends', 6)} title="Two each side, one at each end">2 + 2 + ends</button>
              <button type="button" className="btn" onClick={() => arrangeChairs(it.id, 'sides', 6)} title="Three along each long side">3 + 3</button>
              <button type="button" className="btn" onClick={() => arrangeChairs(it.id, 'wall', 5)} title="Table against a wall: chairs on one side and both ends">Against wall</button>
            </>}
        </div>
        {info && (
          <div className="clear-grid">
            {info.sides.map((s) => (
              <div key={s.side} className={s.dist < 24 ? 'bad' : s.dist < 36 ? 'tight' : 'good'} title={s.dist === Infinity ? 'This edge faces the open side of the room' : ''}>
                <span>{sideName[s.side]}</span><b>{fmt(s.dist, units)}</b>
              </div>
            ))}
            <p className="hint">Clear space from each table edge to the nearest wall or cabinet. 36" lets someone walk behind a seated person, 24" is the minimum to sit.</p>
          </div>
        )}
      </Section>
      <Section title="Table">
        <Row label="Shape"><Seg value={p.shape} onChange={(shape) => { if (shape === 'round') { const s = Math.min(it.w, it.d, 54); if (patchItems([it.id], { w: s, d: s, props: { shape, legs: 'pedestal' } }) === false) notify('No room for a round table of that size here.', 'warn') } else set({ shape }) }} options={[{ id: 'rect', name: 'Rectangular' }, { id: 'round', name: 'Round' }]} /></Row>
        {p.extendable && <Row label={`Leaf (+${p.leaf}")`}><Toggle checked={p.extended} onChange={() => toggleExtend(it.id)} label={p.extended ? 'Extended' : 'Closed'} /></Row>}
        <div className="stack"><span className="row-label">Top</span><Swatches list={WOODS} value={p.top} onChange={(top) => set({ top })} /></div>
        <div className="stack"><span className="row-label">Base</span><Swatches list={WOODS.filter((w) => !w.glass && !w.tex)} value={p.base} onChange={(base) => set({ base })} /></div>
        <Row label="Legs"><Sel value={p.legs} onChange={(legs) => set({ legs })} options={[{ id: 'turned', name: 'Turned legs' }, { id: 'square', name: 'Square legs' }, { id: 'pedestal', name: 'Pedestal' }, { id: 'trestle', name: 'Trestle' }]} /></Row>
      </Section>
    </>
  )
}

function KindProps({ it, set, ids, validation, units }) {
  const p = it.props
  switch (it.kind) {
    case 'cabinet': return <CabinetProps it={it} set={set} ids={ids} />
    case 'table': return ids.length === 1 ? <TableProps it={it} set={set} validation={validation} units={units} /> : null
    case 'chair': return (
      <Section title="Chair">
        {!['bench', 'banquette', 'stool', 'barback'].includes(p.style) && <Row label="Style"><Sel value={p.style} onChange={(style) => set({ style })} options={[{ id: 'windsor', name: 'Windsor' }, { id: 'modern', name: 'Modern' }, { id: 'cane', name: 'Cane back' }, { id: 'tulip', name: 'Pedestal (tulip)' }, { id: 'upholstered', name: 'Upholstered' }]} /></Row>}
        <div className="stack"><span className="row-label">Frame</span><Swatches list={WOODS.filter((w) => !w.glass && !w.tex)} value={p.frame} onChange={(frame) => set({ frame })} /></div>
        {p.style !== 'upholstered' && p.style !== 'banquette' && <div className="stack"><span className="row-label">Seat</span><Swatches list={WOODS.filter((w) => !w.glass && !w.tex)} value={p.seat || p.frame} onChange={(seat) => set({ seat })} /></div>}
        {(p.style === 'upholstered' || p.style === 'banquette' || p.style === 'tulip') && <div className="stack"><span className="row-label">Fabric</span><Swatches list={FABRICS} value={p.fabric} onChange={(fabric) => set({ fabric })} /></div>}
        {validation.chairInfo[it.id] && <p className="hint">Space behind this chair: <b>{fmt(validation.chairInfo[it.id].dist, units)}</b> (18" is comfortable for sitting down).</p>}
      </Section>
    )
    case 'partition': return (
      <Section title="Wall section">
        <div className="stack"><span className="row-label">Colour</span><Swatches list={WALL_COLORS} value={p.color} onChange={(color) => set({ color })} custom /></div>
        <p className="hint">A free-standing wall: stretch it with Width, set its thickness with Depth, and turn it with Rotation. Walking routes treat it as solid.</p>
      </Section>
    )
    case 'fridge': case 'range': case 'dishwasher': case 'hood': case 'microwave': case 'small': return (
      <Section title="Appliance">
        <div className="stack"><span className="row-label">Finish</span><Swatches list={APPLIANCE_FINISHES} value={p.finish} onChange={(finish) => set({ finish })} /></div>
        {it.kind === 'fridge' && <Row label="Door layout"><Sel value={p.layout} onChange={(layout) => set({ layout })} options={[{ id: 'french', name: 'French door' }, { id: 'top', name: 'Top freezer' }, { id: 'sidebyside', name: 'Side by side' }]} /></Row>}
        {it.kind === 'range' && <Row label="Cooktop"><Seg value={p.fuel} onChange={(fuel) => set({ fuel })} options={[{ id: 'electric', name: 'Electric' }, { id: 'gas', name: 'Gas' }]} /></Row>}
        {it.kind === 'dishwasher' && <Row label="Countertop over it"><Toggle checked={p.countertop} onChange={(countertop) => set({ countertop })} /></Row>}
      </Section>
    )
    case 'light': return (
      <Section title="Light">
        <Row label="Switched on"><Toggle checked={p.on} onChange={(on) => set({ on })} /></Row>
        <Row label="Brightness"><Slider value={p.power} min={0.1} max={2.5} step={0.05} onChange={(power) => set({ power })} /></Row>
        <Row label={`Warmth ${p.temp}K`}><Slider value={p.temp} min={2200} max={6500} step={100} onChange={(temp) => set({ temp })} /></Row>
        <Row label="Metal finish"><Sel value={p.finish} onChange={(finish) => set({ finish })} options={METALS} /></Row>
        <p className="hint">Fixtures only glow when “Ceiling fixtures” is on in Lighting (Room settings).</p>
      </Section>
    )
    case 'counter': return (
      <Section title="Countertop slab">
        <Row label="Material"><Sel value={p.material} onChange={(material) => set({ material })} options={[{ id: 'inherit', name: 'Same as kitchen' }, ...COUNTERTOPS]} /></Row>
      </Section>
    )
    case 'sofa': case 'bed': return (
      <Section title={it.kind === 'bed' ? 'Bed' : 'Upholstery'}>
        <div className="stack"><span className="row-label">{it.kind === 'bed' ? 'Headboard fabric' : 'Fabric'}</span><Swatches list={FABRICS} value={p.fabric} onChange={(fabric) => set({ fabric })} /></div>
        {it.kind === 'bed' && <Row label="Bedding"><input type="color" value={p.bedding} onChange={(e) => set({ bedding: e.target.value })} /></Row>}
        <div className="stack"><span className="row-label">{it.kind === 'bed' ? 'Frame' : 'Legs'}</span><Swatches list={WOODS.filter((w) => !w.glass && !w.tex)} value={it.kind === 'bed' ? p.frame : p.legs} onChange={(v) => set(it.kind === 'bed' ? { frame: v } : { legs: v })} /></div>
        {it.kind === 'sofa' && <Row label="Arms"><Toggle checked={p.arms} onChange={(arms) => set({ arms })} /></Row>}
      </Section>
    )
    case 'furniture': return (
      <Section title="Material">
        {p.top && <div className="stack"><span className="row-label">Top</span><Swatches list={WOODS} value={p.top} onChange={(top) => set({ top })} /></div>}
        {p.frame && <div className="stack"><span className="row-label">Frame</span><Swatches list={WOODS.filter((w) => !w.glass && !w.tex)} value={p.frame} onChange={(frame) => set({ frame })} /></div>}
        {(p.model === 'ottoman' || p.model === 'pouf') && <Row label="Colour"><input type="color" value={p.color} onChange={(e) => set({ color: e.target.value })} /></Row>}
      </Section>
    )
    case 'stairs': return (
      <Section title="Staircase">
        <Row label="Steps"><Num value={p.steps} min={4} max={20} onChange={(steps) => set({ steps })} /></Row>
        <div className="stack"><span className="row-label">Treads</span><Swatches list={WOODS.filter((w) => !w.glass && !w.tex)} value={p.color} onChange={(color) => set({ color })} /></div>
        <p className="hint">The arrow on the floor plan points up the stairs. Rotate the staircase to change its direction.</p>
      </Section>
    )
    case 'bath': return p.model === 'vanity' ? (
      <Section title="Vanity">
        <div className="stack"><span className="row-label">Cabinet</span><Swatches list={CABINET_FINISHES} value={p.color} onChange={(color) => set({ color })} custom /></div>
        <Row label="Top"><Sel value={p.top} onChange={(top) => set({ top })} options={COUNTERTOPS} /></Row>
      </Section>
    ) : null
    case 'tv': return null
    case 'rug': return (
      <Section title="Rug">
        <Row label="Colour"><input type="color" value={p.color} onChange={(e) => set({ color: e.target.value })} /></Row>
        <Row label="Border"><input type="color" value={p.accent} onChange={(e) => set({ accent: e.target.value })} /></Row>
      </Section>
    )
    case 'shelf': case 'storage': return (
      <Section title="Material">
        <div className="stack"><span className="row-label">Colour / wood</span><Swatches list={CABINET_FINISHES} value={p.color} onChange={(color) => set({ color })} custom /></div>
        {p.top && <div className="stack"><span className="row-label">Top</span><Swatches list={WOODS.filter((w) => !w.glass)} value={p.top} onChange={(top) => set({ top })} /></div>}
        {p.shelves != null && <Row label="Shelves"><Num value={p.shelves} min={2} max={8} onChange={(shelves) => set({ shelves })} /></Row>}
        {p.model === 'cubes' && <Row label="Columns"><Num value={p.cols} min={1} max={6} onChange={(cols) => set({ cols })} /></Row>}
        {p.model === 'cubes' && <Row label="Rows"><Num value={p.rows} min={1} max={6} onChange={(rows) => set({ rows })} /></Row>}
        {p.model === 'cubes' && <p className="hint">Drag a basket over this shelf and it slides into the nearest cubby.</p>}
        {p.cups != null && <Row label="Mugs"><Num value={p.cups} min={0} max={15} onChange={(cups) => set({ cups })} /></Row>}
        {p.cups != null && <div className="stack"><span className="row-label">Mug colour</span><Swatches list={CUP_COLORS} value={p.cupColor} onChange={(cupColor) => set({ cupColor })} custom /></div>}
      </Section>
    )
    case 'decor': if (p.model === 'basket') return <BasketProps it={it} set={set} />
    // falls through for other decorations
    default: return (
      <Section title="Appearance">
        {typeof p.color === 'string' && p.color.startsWith('#') && <Row label="Colour"><input type="color" value={p.color} onChange={(e) => set({ color: e.target.value })} /></Row>}
        {typeof p.color === 'string' && !p.color.startsWith('#') && <div className="stack"><span className="row-label">Material</span><Swatches list={CABINET_FINISHES} value={p.color} onChange={(color) => set({ color })} custom /></div>}
        {p.model === 'fireplace' && <Row label="Fire lit"><Toggle checked={!!p.on} onChange={(on) => set({ on })} /></Row>}
        {p.plate && <Row label="Plates"><input type="color" value={p.plate} onChange={(e) => set({ plate: e.target.value })} /></Row>}
        {p.art && <Row label="Artwork"><input type="color" value={p.art} onChange={(e) => set({ art: e.target.value })} /></Row>}
        {p.finish && <Row label="Finish"><Sel value={p.finish} onChange={(finish) => set({ finish })} options={[...METALS, ...APPLIANCE_FINISHES.filter((a) => !METALS.find((m) => m.id === a.id))]} /></Row>}
      </Section>
    )
  }
}

const BASKET_COLORS = [
  ['#c79a5b', 'Natural wicker'], ['#a88655', 'Water hyacinth'], ['#d8c39a', 'Paper rope'], ['#b98a52', 'Honey rattan'],
  ['#4a3324', 'Dark rattan'], ['#9a958c', 'Grey wash'], ['#e6dfcf', 'White'], ['#2a2623', 'Black'], ['#d9a38f', 'Pink'], ['#7d8c6a', 'Sage'],
].map(([id, name]) => ({ id, name, color: id }))

function BasketProps({ it, set }) {
  const p = it.props
  const items = useStore((s) => s.design.items)
  const patchItems = useStore((s) => s.patchItems)
  const notify = useStore((s) => s.notify)
  const shelf = cubeHost(it, items)
  const g = shelf && cubeGrid(shelf)
  const row = g ? g.floors.findIndex((f) => Math.abs(it.z - shelf.z - f) < 0.6) : -1
  const toRow = (k) => {
    if (patchItems([it.id], { z: shelf.z + g.floors[k] }) === false) notify('Something is already in that spot.', 'warn')
  }
  return (
    <Section title="Basket">
      <div className="stack"><span className="row-label">Colour</span><Swatches list={BASKET_COLORS} value={p.color} onChange={(color) => set({ color })} custom /></div>
      <Row label="Weave"><Seg value={p.weave} onChange={(weave) => set({ weave })} options={[{ id: 'fine', name: 'Fine' }, { id: 'chunky', name: 'Chunky' }]} /></Row>
      <Row label="Shape"><Seg value={p.shape} onChange={(shape) => set({ shape })} options={[{ id: 'box', name: 'Square' }, { id: 'round', name: 'Round' }]} /></Row>
      <Row label="Handles"><Sel value={p.handles} onChange={(handles) => set({ handles })} options={[{ id: 'front', name: 'Front & back' }, { id: 'sides', name: 'Sides' }, { id: 'none', name: 'None' }]} /></Row>
      <Row label="Fabric liner"><Toggle checked={!!p.liner} onChange={(liner) => set({ liner })} /></Row>
      {p.liner && <Row label="Liner colour"><input type="color" value={p.linerColor || '#f1ede4'} onChange={(e) => set({ linerColor: e.target.value })} /></Row>}
      <Row label="Lid"><Toggle checked={!!p.lid} onChange={(lid) => set({ lid })} /></Row>
      {!p.lid && <Row label="Inside"><Sel value={p.fill || 'none'} onChange={(fill) => set({ fill })} options={[{ id: 'none', name: 'Empty' }, { id: 'blanket', name: 'Folded blanket' }, { id: 'toys', name: 'Toys' }]} /></Row>}
      {p.fill === 'blanket' && !p.lid && <Row label="Blanket colour"><input type="color" value={p.fillColor || '#d8cfbf'} onChange={(e) => set({ fillColor: e.target.value })} /></Row>}
      {g && row >= 0 && (
        <Row label="Shelf row">
          <Seg value={String(row)} onChange={(v) => toRow(Number(v))} options={g.floors.map((_, k) => ({ id: String(k), name: k === 0 ? 'Bottom' : k === g.rows - 1 ? 'Top' : `Row ${k + 1}` }))} />
        </Row>
      )}
      {!g && <p className="hint">Drag it over a cube storage shelf to put it in a cubby.</p>}
    </Section>
  )
}

function AlignTools({ items }) {
  const patchItems = useStore((s) => s.patchItems)
  const notify = useStore((s) => s.notify)
  const ids = items.filter((i) => !i.locked).map((i) => i.id)
  const boxes = Object.fromEntries(items.map((i) => [i.id, aabb(i)]))
  const all = Object.values(boxes)
  const ext = { minX: Math.min(...all.map((b) => b.minX)), maxX: Math.max(...all.map((b) => b.maxX)), minY: Math.min(...all.map((b) => b.minY)), maxY: Math.max(...all.map((b) => b.maxY)) }
  const run = (fn) => { if (patchItems(ids, (it) => fn(it, boxes[it.id])) === false) notify('Aligning would make objects collide — nothing was moved.', 'warn') }
  const B = ({ icon, title, fn }) => <button type="button" className="tb sq" title={title} onClick={() => run(fn)}>{icon}</button>
  return (
    <div className="btn-row">
      <B icon={Icon.alignL} title="Align left edges" fn={(it, b) => ({ x: it.x + ext.minX - b.minX })} />
      <B icon={Icon.alignCH} title="Align centres (left–right)" fn={(it, b) => ({ x: it.x + (ext.minX + ext.maxX) / 2 - (b.minX + b.maxX) / 2 })} />
      <B icon={Icon.alignR} title="Align right edges" fn={(it, b) => ({ x: it.x + ext.maxX - b.maxX })} />
      <B icon={Icon.alignT} title="Align back edges (toward window wall)" fn={(it, b) => ({ y: it.y + ext.minY - b.minY })} />
      <B icon={Icon.alignCV} title="Align centres (front–back)" fn={(it, b) => ({ y: it.y + (ext.minY + ext.maxY) / 2 - (b.minY + b.maxY) / 2 })} />
      <B icon={Icon.alignB} title="Align front edges" fn={(it, b) => ({ y: it.y + ext.maxY - b.maxY })} />
    </div>
  )
}

export function Properties({ validation }) {
  const design = useStore((s) => s.design)
  const selection = useStore((s) => s.selection)
  const ui = useStore((s) => s.ui)
  const st = useStore.getState()
  const units = ui.units
  const items = design.items.filter((i) => selection.includes(i.id))
  if (!items.length) return null
  const it = items[0]
  const ids = items.map((i) => i.id)
  const single = items.length === 1
  const sameKind = items.every((i) => i.kind === it.kind)
  const lim = limitsFor(it)
  const room = roomAt(design.house, it.x, it.y) || design.house.rooms[0]
  const otherRooms = design.house.rooms.filter((r) => r.id !== room.id)
  const blocked = () => st.notify('That would collide with another object or leave the room. Free up space first, or switch collisions to “Warn only” in Snapping.', 'warn')
  const geo = (patch) => { const ok = st.patchItems([it.id], patch); if (ok === false) blocked(); return ok }
  const set = (props) => st.patchProps(sameKind ? ids : [it.id], props)
  const lockDisabled = it.fixed && !ui.advancedUnlock
  const entry = catalogByType[it.type]
  return (
    <div className="props">
      <div className="props-head">
        {single ? (
          <input className="name-input" value={it.name} onChange={(e) => st.patchItems([it.id], { name: e.target.value }, { force: true })} onKeyDown={(e) => e.stopPropagation()} />
        ) : <h2>{items.length} objects selected</h2>}
        <p className="sub">{single ? `${entry?.name || it.type} · ${fmtDims(it, units)}` : sameKind ? 'Material changes apply to all of them.' : 'Mixed selection'}</p>
        <div className="btn-row">
          <button type="button" className="tb" onClick={st.duplicateSelected} title="Duplicate (⌘D)">{Icon.copy}<span>Duplicate</span></button>
          <button type="button" className="tb" onClick={() => st.patchItems(ids, { hidden: !it.hidden }, { force: true })} title="Hide / show">{it.hidden ? Icon.eyeOff : Icon.eye}</button>
          {items.length > 1 && <button type="button" className="tb" onClick={items.every((i) => i.groupId && i.groupId === it.groupId) ? st.ungroup : st.group} title="Group / ungroup (⌘G)">{Icon.group}<span>{items.every((i) => i.groupId && i.groupId === it.groupId) ? 'Ungroup' : 'Group'}</span></button>}
          <button type="button" className="tb danger" onClick={st.removeSelected} title="Delete (Del)" disabled={items.every((i) => i.locked)}>{Icon.trash}</button>
        </div>
        {single && it.fixed && (it.locked ? (
          <div className="note amber">{Icon.lock}<span><b>Fixed element.</b> Position, size and rotation stay as built. Finishes can still be changed.
            <button type="button" className="btn wide" style={{ marginTop: 8 }} onClick={() => { st.setUI({ advancedUnlock: true }); st.patchItems([it.id], { locked: false }, { force: true }); st.notify(`${it.name} unlocked. You can now move, resize and rotate it.`, 'ok') }}>{Icon.unlock} Unlock {it.name.toLowerCase()}</button>
          </span></div>
        ) : (
          <div className="note">{Icon.unlock}<span><b>Unlocked.</b> This fixed element can be moved, resized and rotated.
            <button type="button" className="btn wide" style={{ marginTop: 8 }} onClick={() => st.patchItems([it.id], { locked: true }, { force: true })}>{Icon.lock} Lock it back in place</button>
          </span></div>
        ))}
      </div>

      {items.length > 1 && <Section title="Align"><AlignTools items={items} /></Section>}

      {single && (
        <Section title="Size & position">
          <div className="grid3">
            <label><span>Width</span><Len value={it.w} units={units} min={lim.w?.[0]} max={lim.w?.[1]} disabled={it.locked} onChange={(w) => geo(it.props.shape === 'round' ? { w, d: w } : { w })} /></label>
            <label><span>Depth</span><Len value={it.d} units={units} min={lim.d?.[0]} max={lim.d?.[1]} disabled={it.locked} onChange={(d) => geo(it.props.shape === 'round' ? { w: d, d } : { d })} /></label>
            <label><span>Height</span><Len value={it.h} units={units} min={lim.h?.[0]} max={lim.h?.[1]} disabled={it.locked} onChange={(h) => geo(it.mount === 'ceiling' ? { h, z: room.h - h } : { h })} /></label>
            <label><span>From left wall</span><Len value={it.x - room.x} units={units} min={0} max={room.w} disabled={it.locked} onChange={(x) => geo({ x: room.x + x })} title={`Centre, measured from the ${room.name.toLowerCase()}'s left (west) wall`} /></label>
            <label><span>From top wall</span><Len value={it.y - room.y} units={units} min={0} max={room.d} disabled={it.locked} onChange={(y) => geo({ y: room.y + y })} title={`Centre, measured from the ${room.name.toLowerCase()}'s top (north) wall`} /></label>
            <label><span>Height off floor (Z)</span><Len value={it.z} units={units} min={0} max={room.h - it.h} disabled={it.locked} onChange={(z) => geo({ z })} /></label>
          </div>
          <Row label="Rotation">
            <span className="rot">
              <Num value={it.rot} min={0} max={360} step={15} suffix="°" disabled={it.locked} onChange={(rot) => geo({ rot: normDeg(rot) })} />
              <button type="button" className="tb sq" disabled={it.locked} onClick={() => st.rotateSelected(-90)} title="Rotate −90° (Shift+R)"><span style={{ display: 'flex', transform: 'scaleX(-1)' }}>{Icon.rotate}</span></button>
              <button type="button" className="tb sq" disabled={it.locked} onClick={() => st.rotateSelected(90)} title="Rotate +90° (R)">{Icon.rotate}</button>
            </span>
          </Row>
          {entry?.sizes && <div className="chips">{entry.sizes.map(([w, d]) => <button type="button" key={w + '-' + d} className={`chip ${it.w === w && it.d === d ? 'on' : ''}`} disabled={it.locked} onClick={() => geo({ w, d })}>{w}×{d}"</button>)}</div>}
          {entry?.widths && <div className="chips">{entry.widths.map((w) => <button type="button" key={w} className={`chip ${it.w === w ? 'on' : ''}`} disabled={it.locked} onClick={() => geo({ w })}>{w}"</button>)}</div>}
          <Row label="Room">
            <Sel value={room.id} disabled={it.locked} onChange={(rid) => rid !== room.id && st.moveItemsToRoom(ids, rid)}
              options={[{ id: room.id, name: room.name }, ...otherRooms.map((r) => ({ id: r.id, name: `Move to ${r.name}` }))]} />
          </Row>
          <Row label="Locked"><Toggle checked={it.locked} disabled={lockDisabled} onChange={(locked) => st.patchItems([it.id], { locked }, { force: true })} title={lockDisabled ? 'Fixed element' : 'Locked objects cannot be moved, resized or deleted'} /></Row>
          <Row label="Visible"><Toggle checked={!it.hidden} onChange={(v) => st.patchItems([it.id], { hidden: !v }, { force: true })} /></Row>
        </Section>
      )}
      {(single || sameKind) && <KindProps it={it} set={set} ids={ids} validation={validation} units={units} />}
    </div>
  )
}

/** Edit one door, window, doorway or open stretch of a room's wall. */
function OpeningEditor({ room, o, units, showSide = true }) {
  const st = useStore.getState()
  const len = sideLen(room, o.side)
  return (
    <div className="opening">
      <div className="opening-head">
        <Sel value={o.type} onChange={(type) => st.setOpening(room.id, o.id, type === 'window' ? { type, sill: Math.max(o.sill, 30), height: Math.min(o.height, 50) } : { type, sill: 0, height: type === 'door' ? 80 : 84 })} options={OPENING_TYPES} />
        {showSide && <Sel value={o.side} onChange={(side) => st.setOpening(room.id, o.id, { side, pos: Math.min(o.pos, Math.max(0, sideLen(room, side) - o.width)) })} options={['N', 'E', 'S', 'W'].map((k) => ({ id: k, name: SIDE_NAMES[k] }))} />}
        <button type="button" className="ic" title={o.type === 'open' ? 'Put this stretch of wall back' : 'Remove'} onClick={() => st.removeOpening(room.id, o.id)}>{Icon.trash}</button>
      </div>
      <div className="grid3">
        <label><span>From corner</span><Len value={o.pos} units={units} min={0} max={Math.max(0, len - o.width)} onChange={(pos) => st.setOpening(room.id, o.id, { pos })} /></label>
        <label><span>Width</span><Len value={o.width} units={units} min={12} max={len} onChange={(width) => st.setOpening(room.id, o.id, { width: Math.min(width, len - o.pos) })} /></label>
        {o.type !== 'open' && <label><span>Height</span><Len value={o.height} units={units} min={12} max={room.h - o.sill} onChange={(height) => st.setOpening(room.id, o.id, { height })} /></label>}
        {o.type === 'window' && <label><span>Sill height</span><Len value={o.sill} units={units} min={0} max={room.h - o.height} onChange={(sill) => st.setOpening(room.id, o.id, { sill })} /></label>}
      </div>
    </div>
  )
}

const SIDE_WORD = { N: 'top', S: 'bottom', E: 'right', W: 'left' }

// =====================================================================
// Right sidebar — a wall (clicked in the plan or in 3D)
// =====================================================================
export function WallPanel() {
  const design = useStore((s) => s.design)
  const wall = useStore((s) => s.wall)
  const units = useStore((s) => s.ui.units)
  const st = useStore.getState()
  const p = wall && wallPieces(design.house).find((q) => q.id === wall.pid)
  if (!p) return null
  const byId_ = Object.fromEntries(design.house.rooms.map((r) => [r.id, r]))
  const rooms = p.rooms.map((id) => byId_[id])
  const len = p.b - p.a
  // how much of this wall is open (removed)
  const opens = p.openings.filter((o) => o.type === 'open').map((o) => [o.a, o.b]).sort((x, y) => x[0] - y[0])
  let openLen = 0, cur = p.a
  for (const [a, b] of opens) { const a2 = Math.max(a, cur); if (b > a2) { openLen += b - a2; cur = b } }
  const allOpen = openLen >= len - 0.5, someOpen = openLen > 0.5
  const at = wall.at ?? (p.a + p.b) / 2
  const cut = Math.min(36, len)
  const ca = Math.max(p.a, Math.min(p.b - cut, at - cut / 2))
  const title = rooms.length === 2 ? `${rooms[0].name} ↔ ${rooms[1].name}` : `${rooms[0].name} — outside wall`
  const where = rooms.map((r) => `${SIDE_WORD[p.sides[r.id]]} wall of the ${r.name.toLowerCase()}`).join(', ')
  const seen = new Set()
  const ops = p.openings.filter((o) => { const k = o.roomId + o.id; if (seen.has(k)) return false; seen.add(k); return true })
  return (
    <div className="props">
      <div className="props-head">
        <h2>Wall</h2>
        <p className="sub">{title} · {fmt(len, units)} long · {where}</p>
        <div className="btn-row">
          <button type="button" className="btn" onClick={() => st.selectWall(null)}>{Icon.x} Done</button>
        </div>
      </div>
      <Section title="This wall">
        {allOpen
          ? <p className="hint">This wall is removed — the {rooms.length === 2 ? 'two rooms are open to each other here' : 'room is open to the outside here'}.</p>
          : someOpen ? <p className="hint">Part of this wall is removed ({fmt(openLen, units)} open).</p> : null}
        <div className="btn-row wrap">
          {!allOpen && <button type="button" className="btn" onClick={() => st.removeWall(p.id)}>{Icon.trash} Remove whole wall</button>}
          {!allOpen && len > cut + 6 && <button type="button" className="btn" onClick={() => st.removeWall(p.id, ca, ca + cut)} title="Removes a 3' stretch centred where you clicked">{Icon.trash} Remove 3' here</button>}
          {someOpen && <button type="button" className="btn" onClick={() => st.restoreWall(p.id)}>{Icon.plus} Put the wall back</button>}
        </div>
      </Section>
      <Section title="Add to this wall">
        <div className="btn-row wrap">
          <button type="button" className="btn" onClick={() => st.addWallOpening(p.id, 'window', at)}>{Icon.plus} Window</button>
          <button type="button" className="btn" onClick={() => st.addWallOpening(p.id, 'door', at)}>{Icon.plus} Door</button>
          <button type="button" className="btn" onClick={() => st.addWallOpening(p.id, 'opening', at)}>{Icon.plus} Doorway</button>
        </div>
        <p className="hint">New openings go where you clicked the wall; adjust them below.</p>
      </Section>
      <Section title={`Doors, windows & openings (${ops.length})`}>
        {ops.length ? ops.map((o) => {
          const r = byId_[o.roomId]
          const ro = r.openings.find((x) => x.id === o.id)
          return ro ? <div key={o.roomId + o.id}><span className="row-label">{OPENING_TYPES.find((t) => t.id === ro.type)?.name || ro.type} · set from the {r.name.toLowerCase()}</span><OpeningEditor room={r} o={ro} units={units} showSide={false} /></div> : null
        }) : <p className="hint">Nothing on this wall yet.</p>}
        <p className="hint">“From corner” is measured from the {p.axis === 'h' ? 'left' : 'top'} end of the room's wall. Openings can run past this piece of wall into the next one.</p>
      </Section>
      <Section title="Paint">
        {rooms.map((r) => (
          <div className="stack" key={r.id}>
            <span className="row-label">{rooms.length === 2 ? `Face toward the ${r.name.toLowerCase()}` : 'Inside face'}</span>
            <Swatches list={WALL_COLORS} value={r.sideColors?.[p.sides[r.id]] || r.wallColor} onChange={(c) => st.setWallFaceColor(r.id, p.sides[r.id], c)} custom />
            {r.sideColors?.[p.sides[r.id]] && <button type="button" className="btn ghost" onClick={() => st.setWallFaceColor(r.id, p.sides[r.id], null)}>Same as the rest of the room</button>}
          </div>
        ))}
        <p className="hint">The colour covers this whole side of the room.</p>
      </Section>
      <Section title="New walls">
        <p className="hint">To build a wall where there is none, add a <b>Wall section</b> from Stairs &amp; built-ins in the library, then move, stretch and turn it like any object.</p>
      </Section>
    </div>
  )
}

// =====================================================================
// Right sidebar — room settings (nothing selected)
// =====================================================================
export function RoomPanel() {
  const design = useStore((s) => s.design)
  const ui = useStore((s) => s.ui)
  const view = useView()
  const st = useStore.getState()
  const room = useActiveRoom()
  const { countertop: ct, lighting: L } = design
  const units = ui.units
  const set = (patch) => st.setRoomProps(room.id, patch)
  const isKitchen = room.type === 'kitchen' || room.type === 'dining'
  return (
    <div className="props">
      <div className="props-head">
        <h2>Room settings</h2>
        <p className="sub">Showing {view.room.rooms.map((r) => r.name).join(' + ')} — select any object to edit it.</p>
        <button type="button" className="btn wide" onClick={() => st.setModal('rooms')}>{Icon.layers} Choose rooms to show…</button>
      </div>
      {view.room.rooms.length > 1 && (
        <div className="room-pick">
          <span className="row-label">Editing</span>
          <div className="chips">{view.room.rooms.map((r) => <button key={r.id} type="button" className={`chip ${r.id === room.id ? 'on' : ''}`} onClick={() => st.setUI({ activeRoom: r.id })}>{r.name}</button>)}</div>
        </div>
      )}
      <Section title={room.name}>
        <Row label="Name"><input className="text-input" value={room.name} onChange={(e) => set({ name: e.target.value })} onKeyDown={(e) => e.stopPropagation()} /></Row>
        <Row label="Type"><Sel value={room.type} onChange={(type) => set({ type })} options={ROOM_TYPES} /></Row>
        <div className="grid3">
          <label><span>Width</span><Len value={room.w} units={units} min={36} max={600} onChange={(w) => set({ w })} /></label>
          <label><span>Depth</span><Len value={room.d} units={units} min={36} max={600} onChange={(d) => set({ d })} /></label>
          <label><span>Ceiling</span><Len value={room.h} units={units} min={84} max={144} onChange={(h) => set({ h })} /></label>
        </div>
        <p className="hint">{fmtArea(room.w * room.d, units)} inside the walls. Move rooms and change sizes for the whole floor on the Rooms page.</p>
      </Section>
      <Section title="Lighting">
        <div className="preset-grid">
          {Object.entries(LIGHT_PRESETS).map(([k, v]) => <button key={k} type="button" className={`btn ${L.preset === k ? 'on' : ''}`} onClick={() => st.setLightPreset(k)}>{v.name}</button>)}
        </div>
        <Row label="Daylight"><Slider value={L.sun} min={0} max={1.5} onStart={st.begin} onEnd={st.end} onChange={(sun) => st.setLighting({ sun, preset: 'custom' }, true)} /></Row>
        <Row label="Ambient"><Slider value={L.ambient} min={0.05} max={1.2} onStart={st.begin} onEnd={st.end} onChange={(ambient) => st.setLighting({ ambient, preset: 'custom' }, true)} /></Row>
        <Row label="Ceiling fixtures"><Toggle checked={L.fixtures} onChange={(fixtures) => st.setLighting({ fixtures, preset: 'custom' })} /></Row>
        <Row label="Fixture power"><Slider value={L.fixturePower} min={0.2} max={2.5} onStart={st.begin} onEnd={st.end} onChange={(fixturePower) => st.setLighting({ fixturePower, preset: 'custom' }, true)} /></Row>
        <Row label="Under-cabinet lights"><Toggle checked={L.underCabinet} onChange={(underCabinet) => st.setLighting({ underCabinet, preset: 'custom' })} /></Row>
        <Row label={`Warmth ${L.temp}K`}><Slider value={L.temp} min={2200} max={6500} step={100} onStart={st.begin} onEnd={st.end} onChange={(temp) => st.setLighting({ temp, preset: 'custom' }, true)} /></Row>
      </Section>
      {isKitchen && (
        <Section title="Countertops">
          <Swatches list={COUNTERTOPS} value={ct.material} onChange={(material) => st.setCountertop({ material })} />
          <p className="hint">{COUNTERTOPS.find((c) => c.id === ct.material)?.name} — {COUNTERTOPS.find((c) => c.id === ct.material)?.type}</p>
          <Row label="Thickness"><Len value={ct.thickness} units={units} min={0.5} max={3} step={0.25} onChange={(thickness) => st.setCountertop({ thickness })} /></Row>
          <Row label="Edge profile"><Seg value={ct.edge} onChange={(edge) => st.setCountertop({ edge })} options={COUNTER_EDGES} /></Row>
          <Row label="Surface"><Seg value={ct.surface} onChange={(surface) => st.setCountertop({ surface })} options={COUNTER_SURFACE} /></Row>
        </Section>
      )}
      <Section title="Floor, walls & ceiling">
        <Row label="Floor"><Sel value={room.floor} onChange={(floor) => set({ floor })} options={FLOORS} /></Row>
        <div className="stack"><span className="row-label">Wall colour</span><Swatches list={WALL_COLORS} value={room.wallColor} onChange={(wallColor) => set({ wallColor })} custom /></div>
        <Row label="Ceiling colour"><input type="color" value={room.ceilingColor} onChange={(e) => set({ ceilingColor: e.target.value })} /></Row>
        <Row label="Trim colour"><input type="color" value={room.trimColor} onChange={(e) => set({ trimColor: e.target.value })} /></Row>
        <Row label="Backsplash"><Sel value={room.backsplash || 'none'} onChange={(backsplash) => set({ backsplash, backsplashWalls: room.backsplashWalls?.length ? room.backsplashWalls : ['N'] })} options={BACKSPLASHES} /></Row>
        {room.backsplash && room.backsplash !== 'none' && <>
          <div className="chips">{['N', 'E', 'S', 'W'].map((k) => <button key={k} type="button" className={`chip ${room.backsplashWalls?.includes(k) ? 'on' : ''}`} onClick={() => set({ backsplashWalls: room.backsplashWalls?.includes(k) ? room.backsplashWalls.filter((x) => x !== k) : [...(room.backsplashWalls || []), k] })}>{SIDE_NAMES[k]}</button>)}</div>
          <Row label="Tile height"><Len value={room.backsplashTop} units={units} min={38} max={room.h} onChange={(backsplashTop) => set({ backsplashTop })} /></Row>
        </>}
      </Section>
      <Section title="Doors, windows & openings" defaultOpen={false}>
        {room.openings.map((o) => <OpeningEditor key={o.id} room={room} o={o} units={units} />)}
        <div className="btn-row">
          <button type="button" className="btn" onClick={() => st.addOpening(room.id, 'window')}>{Icon.plus} Window</button>
          <button type="button" className="btn" onClick={() => st.addOpening(room.id, 'door')}>{Icon.plus} Door</button>
          <button type="button" className="btn" onClick={() => st.addOpening(room.id, 'opening')}>{Icon.plus} Doorway</button>
        </div>
        <p className="hint">“From corner” is measured from the top end of a left/right wall, or the left end of a top/bottom wall. “No wall (open)” removes the wall over that stretch, like the kitchen's open side.</p>
      </Section>
      <Section title="Advanced" defaultOpen={false}>
        <Row label="Allow unlocking fixed elements"><Toggle checked={ui.advancedUnlock} onChange={(advancedUnlock) => st.setUI({ advancedUnlock })} /></Row>
        <p className="hint">The sink, dishwasher and staircase are locked in their built positions. Turn this on to make their lock switch available.</p>
        <button type="button" className="btn ghost wide" onClick={() => { if (confirm('Erase every saved design and start again from the three starter layouts?')) st.resetAll() }}>Reset everything to the starter layouts</button>
      </Section>
    </div>
  )
}

// =====================================================================
// Space check
// =====================================================================
export function SpaceCheck({ validation }) {
  const units = useStore((s) => s.ui.units)
  const st = useStore.getState()
  const { issues, errors, warns, seated, grid, dining } = validation
  const [open, setOpen] = useState(true)
  const needsDining = issues.some((i) => i.fix === 'dining')
  return (
    <div className={`check ${errors ? 'bad' : warns ? 'warn' : 'ok'}`}>
      <header onClick={() => setOpen(!open)}>
        <span className="check-ic">{errors || warns ? Icon.alert : Icon.check}</span>
        <h3>Space check</h3>
        <span className="pill">{errors ? `${errors} problem${errors > 1 ? 's' : ''}` : warns ? `${warns} tight spot${warns > 1 ? 's' : ''}` : 'All clear'}</span>
      </header>
      {open && (
        <div className="check-body">
          <div className="stats">
            {dining && <div className={seated >= SEATS_REQUIRED ? 'good' : 'bad'}><b>{seated}/{SEATS_REQUIRED}</b><span>dining seats</span></div>}
            <div><b>{fmtArea(grid.freeArea, units)}</b><span>open floor</span></div>
            <div><b>{fmtArea(grid.reachArea, units)}</b><span>walkable (≥22")</span></div>
          </div>
          {issues.length === 0 && <p className="hint">No collisions, everything is inside the rooms, every appliance and door has its clearance, and a walkway reaches them.</p>}
          <ul>
            {issues.map((i, k) => (
              <li key={k} className={i.level} onClick={() => i.ids.length && st.selectMany(i.ids)} title={i.ids.length ? 'Click to select' : ''}>
                <i />{i.msg}
              </li>
            ))}
          </ul>
          {dining && <div className="btn-row">
            <button type="button" className={`btn ${needsDining ? 'primary' : ''}`} onClick={() => st.applySuggestion('banquette')} title="Banquette against a wall + three chairs — the most space-efficient way to seat six">{Icon.wand} Suggest: banquette</button>
            <button type="button" className="btn" onClick={() => st.applySuggestion('free')} title="Searches every position and rotation for a freestanding table with six chairs">{Icon.wand} Suggest: freestanding</button>
          </div>}
        </div>
      )}
    </div>
  )
}
