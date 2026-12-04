import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useStore, viewOf, useView } from './store.js'
import { RoomsModal } from './rooms.jsx'
import { viewName } from './house.js'
import Scene3D, { sceneApi, KIND_GROUPS } from './Scene3D.jsx'
import Plan2D, { planApi } from './Plan2D.jsx'
import { Library, Outliner, Properties, RoomPanel, SpaceCheck, WallPanel } from './panels.jsx'
import { Icon, Popover, Toggle, Seg, Sel, Row } from './controls.jsx'
import { validate, SEATS_REQUIRED } from './geometry.js'
import { fmt, fmtArea } from './units.js'

function download(name, data, type) {
  const url = typeof data === 'string' && data.startsWith('data:') ? data : URL.createObjectURL(new Blob([data], { type }))
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  if (!url.startsWith('data:')) setTimeout(() => URL.revokeObjectURL(url), 2000)
}
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kitchen'

const TOOLS = [
  { id: 'select', name: 'Select & drag (1)', icon: Icon.cursor },
  { id: 'translate', name: 'Move on X / Y / Z axes (2)', icon: Icon.move },
  { id: 'rotate', name: 'Rotate (3)', icon: Icon.rotate },
  { id: 'scale', name: 'Resize (4)', icon: Icon.scale },
  { id: 'measure', name: 'Measure on the floor plan (M)', icon: Icon.ruler },
]
const VIEW_PRESETS = [['iso', 'Perspective corner'], ['corner', 'Opposite corner'], ['top', 'Top'], ['front', 'Front (toward window)'], ['back', 'Back'], ['left', 'Left'], ['right', 'Right'], ['bottom', 'From below']]

function TopBar({ validation }) {
  const design = useStore((s) => s.design)
  const ui = useStore((s) => s.ui)
  const dirty = useStore((s) => s.dirty)
  const canUndo = useStore((s) => s.past.length > 0)
  const canRedo = useStore((s) => s.future.length > 0)
  const st = useStore.getState()
  const fileRef = useRef()
  const exportPNG = () => { const url = sceneApi.capture?.(); if (url) download(`${slug(design.name)}-3d.png`, url); else st.notify('Open the 3D view to export an image.', 'warn') }
  const exportSVG = () => {
    if (!planApi.svg) return st.notify('Open the floor plan to export it.', 'warn')
    const svg = planApi.svg.cloneNode(true)
    svg.setAttribute('width', '1600'); svg.setAttribute('height', '1400'); svg.removeAttribute('class'); svg.removeAttribute('style')
    download(`${slug(design.name)}-plan.svg`, '<?xml version="1.0" encoding="UTF-8"?>\n' + svg.outerHTML, 'image/svg+xml')
  }
  const exportJSON = () => download(`${slug(design.name)}.kitchen.json`, JSON.stringify(design, null, 2), 'application/json')
  const exportCSV = () => {
    const rows = [['Name', 'Type', 'Width (in)', 'Depth (in)', 'Height (in)', 'X (in)', 'Y (in)', 'Off floor (in)', 'Rotation', 'Locked']]
    for (const i of design.items) rows.push([i.name, i.type, i.w, i.d, i.h, i.x.toFixed(2), i.y.toFixed(2), i.z, i.rot, i.locked ? 'yes' : ''])
    download(`${slug(design.name)}-items.csv`, rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv')
  }
  return (
    <header className="topbar">
      <div className="brand" title="Kitchen Designer">
        <svg width="20" height="20" viewBox="0 0 20 20"><rect x="1" y="1" width="18" height="18" rx="4" fill="#0e8f7e" /><path d="M5 14V7h10v7M5 10h10M10 10v4" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinecap="round" /></svg>
      </div>
      <input className="project-name" value={design.name} onChange={(e) => st.renameDesign(e.target.value)} onKeyDown={(e) => e.stopPropagation()} title="Design name" aria-label="Design name" />
      {dirty && <span className="dot" title="Unsaved changes" />}
      <button type="button" className="tb" onClick={st.saveDesign} title="Save (⌘S)">{Icon.save}<span>Save</span></button>
      <button type="button" className="tb" onClick={() => st.setModal('designs')} title="Saved designs, versions, save as…">{Icon.folder}<span>Designs</span></button>
      <span className="sep" />
      <button type="button" className="tb rooms-btn" onClick={() => st.setModal('rooms')} title="Choose which rooms to show and edit together">{Icon.layers}<span>{viewName(design.house, ui.viewRooms)}</span></button>
      <span className="sep" />
      <button type="button" className="tb sq" disabled={!canUndo} onClick={st.undo} title="Undo (⌘Z)">{Icon.undo}</button>
      <button type="button" className="tb sq" disabled={!canRedo} onClick={st.redo} title="Redo (⇧⌘Z)">{Icon.redo}</button>
      <span className="sep" />
      <Seg value={ui.tool} onChange={(tool) => st.setUI({ tool })} options={TOOLS} />
      <span className="sep" />
      <Popover icon={Icon.magnet} label="Snap" title="Snapping, grid and collision behaviour">
        <h4>Snapping</h4>
        <Row label="Snap to grid"><Toggle checked={ui.snapGrid} onChange={(snapGrid) => st.setUI({ snapGrid })} /></Row>
        <Row label="Grid step"><Sel value={String(ui.gridSize)} onChange={(v) => st.setUI({ gridSize: parseFloat(v) })} options={[{ id: '0.25', name: '¼ in' }, { id: '0.5', name: '½ in' }, { id: '1', name: '1 in' }, { id: '3', name: '3 in' }, { id: '6', name: '6 in' }, { id: '12', name: '1 ft' }]} /></Row>
        <Row label="Snap to walls"><Toggle checked={ui.snapWalls} onChange={(snapWalls) => st.setUI({ snapWalls })} /></Row>
        <Row label="Align with objects"><Toggle checked={ui.snapObjects} onChange={(snapObjects) => st.setUI({ snapObjects })} /></Row>
        <h4>Collisions</h4>
        <Seg value={ui.collisionMode} onChange={(collisionMode) => st.setUI({ collisionMode })} options={[{ id: 'block', name: 'Block overlaps' }, { id: 'warn', name: 'Warn only' }]} />
        <p className="hint">“Block” stops objects passing through walls, cabinets and each other. “Warn only” lets you overlap freely and flags it in Space check.</p>
      </Popover>
      <Popover icon={Icon.layers} label="Show" title="Show or hide walls, ceiling, object types and overlays">
        <h4>Walls</h4>
        <Seg value={ui.wallMode || 'auto'} onChange={(wallMode) => st.setUI({ wallMode })} options={[{ id: 'auto', name: 'Cut-away' }, { id: 'all', name: 'Full' }, { id: 'low', name: 'Low' }, { id: 'none', name: 'Off' }]} />
        <p className="hint">Cut-away hides the outside walls facing you and lowers walls between the rooms in view.</p>
        <Row label="Ceiling"><Toggle checked={ui.showCeiling} onChange={(showCeiling) => st.setUI({ showCeiling })} /></Row>
        <h4>Objects</h4>
        {KIND_GROUPS.map(([k, n]) => <Row key={k} label={n}><Toggle checked={!ui.hiddenKinds[k]} onChange={(v) => st.setUI({ hiddenKinds: { ...ui.hiddenKinds, [k]: !v } })} /></Row>)}
        <h4>Overlays</h4>
        <Row label="Distances"><Toggle checked={ui.show.dims} onChange={(v) => st.setShow('dims', v)} /></Row>
        <Row label="Appliance clearance zones"><Toggle checked={ui.show.zones} onChange={(v) => st.setShow('zones', v)} /></Row>
        <Row label="Walkable floor"><Toggle checked={ui.show.walkable} onChange={(v) => st.setShow('walkable', v)} /></Row>
        <Row label="Labels"><Toggle checked={ui.show.labels} onChange={(v) => st.setShow('labels', v)} /></Row>
        <Row label="Grid"><Toggle checked={ui.show.grid} onChange={(v) => st.setShow('grid', v)} /></Row>
      </Popover>
      <span className="grow" />
      <span className={`health ${validation.errors ? 'bad' : validation.warns ? 'warn' : 'ok'}`} title="Space check — see the panel at the bottom right">
        {validation.errors || validation.warns ? Icon.alert : Icon.check}
        {validation.dining ? `${validation.seated}/${SEATS_REQUIRED} seats` : 'Space check'}{validation.errors ? ` · ${validation.errors} problem${validation.errors > 1 ? 's' : ''}` : validation.warns ? ` · ${validation.warns} tight` : ''}
      </span>
      <Seg value={ui.units} onChange={(units) => st.setUI({ units })} options={[{ id: 'imperial', name: 'ft / in' }, { id: 'metric', name: 'cm' }]} />
      <Seg value={ui.layout} onChange={(layout) => st.setUI({ layout })} options={[{ id: 'split', name: '3D and floor plan', icon: Icon.split }, { id: '3d', name: '3D only', icon: Icon.cube }, { id: '2d', name: 'Floor plan only', icon: Icon.plan }]} />
      <button type="button" className="tb" onClick={() => st.setModal('compare')} title="Compare designs side by side">{Icon.compare}<span>Compare</span></button>
      <Popover icon={Icon.download} label="Export" align="right" title="Export images and data">
        <button type="button" className="menu" data-close onClick={exportPNG}>3D view as PNG image</button>
        <button type="button" className="menu" data-close onClick={exportSVG}>Floor plan as SVG (to scale)</button>
        <button type="button" className="menu" data-close onClick={exportCSV}>Item list as CSV</button>
        <button type="button" className="menu" data-close onClick={exportJSON}>Design file (.json)</button>
        <button type="button" className="menu" data-close onClick={() => fileRef.current.click()}>Import a design file…</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files[0]; if (!f) return; try { st.importDesign(JSON.parse(await f.text())) } catch { st.notify('Could not read that file.', 'warn') } e.target.value = '' }} />
      </Popover>
    </header>
  )
}

function View3DOverlay() {
  const ui = useStore((s) => s.ui)
  const st = useStore.getState()
  return (
    <>
      <div className="view-tools">
        <Seg value={ui.camera} onChange={(camera) => st.setUI({ camera })} options={[{ id: 'persp', name: 'Perspective' }, { id: 'ortho', name: 'Orthographic' }]} />
        <Popover label="View" title="Camera presets">
          {VIEW_PRESETS.map(([k, n]) => <button key={k} type="button" className="menu" data-close onClick={() => { st.setUI({ walk: false }); st.setView(k) }}>{n}</button>)}
        </Popover>
        <button type="button" className={`tb ${ui.walk ? 'on' : ''}`} onClick={() => st.setUI({ walk: !ui.walk })} title="First-person walkthrough">{Icon.walk}<span>{ui.walk ? 'Exit walk' : 'Walk through'}</span></button>
        <Popover icon={Icon.sun} label={{ basic: 'Basic', realistic: 'Realistic', presentation: 'Presentation' }[ui.quality]} title="Rendering quality">
          {[['basic', 'Basic preview', 'Fast flat shading, no shadows'], ['realistic', 'Realistic', 'Textures, reflections and soft shadows'], ['presentation', 'Presentation', 'Highest resolution and shadow quality, overlays hidden']].map(([k, n, d]) => (
            <button key={k} type="button" className={`menu two ${ui.quality === k ? 'on' : ''}`} data-close onClick={() => st.setUI({ quality: k })}><b>{n}</b><small>{d}</small></button>
          ))}
        </Popover>
      </div>
      {ui.walk && <div className="walk-hint"><b>Walkthrough</b> — W A S D or arrow keys to move, drag to look around, Q / E to turn, Shift to move faster, Esc to exit.</div>}
      {!ui.walk && <div className="nav-hint">Drag: orbit · Right-drag: pan · Scroll: zoom · Drag an object to move it</div>}
    </>
  )
}

function DesignsModal({ validation }) {
  const designs = useStore((s) => s.designs)
  const current = useStore((s) => s.design)
  const st = useStore.getState()
  const [name, setName] = useState('')
  const [openVersions, setOpenVersions] = useState(null)
  const next = () => { const used = designs.map((d) => d.name); for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (!used.some((u) => u.startsWith(`Layout ${L}`))) return `Layout ${L}`; return 'New layout' }
  return (
    <div className="modal-back" onPointerDown={(e) => { if (e.target === e.currentTarget) st.setModal(null) }}>
      <div className="modal">
        <header><h2>Designs</h2><button type="button" className="ic" onClick={() => st.setModal(null)}>{Icon.x}</button></header>
        <div className="modal-tools">
          <input className="search" placeholder={`Name for a new design, e.g. ${next()}`} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
          <button type="button" className="btn primary" onClick={() => { st.saveAs(name.trim() || next()); setName('') }} title="Save the design you are working on under a new name">Save current as new</button>
          <button type="button" className="btn" onClick={() => st.newDesign(name.trim() || next(), 'photo')} title="Start again from the kitchen as photographed">New from current kitchen photos</button>
        </div>
        <div className="design-grid">
          {designs.map((d) => (
            <div key={d.id} className={`design ${d.id === current.id ? 'on' : ''}`}>
              <div className="design-thumb" onClick={() => st.openDesign(d.id)} title="Open"><Plan2D design={d.data} readOnly /></div>
              <input className="design-name" value={d.name} onChange={(e) => st.renameSaved(d.id, e.target.value)} onKeyDown={(e) => e.stopPropagation()} aria-label="Design name" />
              <p className="sub">{d.id === current.id ? 'Open now · ' : ''}saved {new Date(d.updatedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
              <div className="btn-row">
                <button type="button" className="btn" onClick={() => st.openDesign(d.id)}>Open</button>
                <button type="button" className="btn" onClick={() => st.duplicateDesign(d.id)}>Duplicate</button>
                <button type="button" className="btn" disabled={!d.versions.length} onClick={() => setOpenVersions(openVersions === d.id ? null : d.id)}>Versions ({d.versions.length})</button>
                <button type="button" className="btn danger" disabled={designs.length < 2} onClick={() => { if (confirm(`Delete “${d.name}”? This cannot be undone.`)) st.deleteDesign(d.id) }}>Delete</button>
              </div>
              {openVersions === d.id && (
                <ul className="versions">
                  {d.versions.map((v) => <li key={v.ts}><span>{new Date(v.ts).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · {v.data.items.length} objects</span><button type="button" className="btn" onClick={() => st.restoreVersion(d.id, v.ts)}>Restore</button></li>)}
                </ul>
              )}
            </div>
          ))}
        </div>
        <p className="hint">Each Save keeps the previous state as a version (last 15). Designs are stored in this browser; use Export › Design file to back them up or move them.</p>
      </div>
    </div>
  )
}

function CompareModal() {
  const designs = useStore((s) => s.designs)
  const current = useStore((s) => s.design)
  const units = useStore((s) => s.ui.units)
  const st = useStore.getState()
  const all = useMemo(() => [{ id: '__current', name: `${current.name} (working copy)`, data: current }, ...designs], [designs, current])
  const [a, setA] = useState('__current')
  const [b, setB] = useState(designs.find((d) => d.id !== current.id)?.id || designs[0]?.id)
  const [mode, setMode] = useState('2d')
  const Col = ({ id, set }) => {
    const d = all.find((x) => x.id === id) || all[0]
    const viewRooms = useStore((s) => s.ui.viewRooms)
    const v = useMemo(() => validate(viewOf(d.data, viewRooms)), [d.data, viewRooms])
    const minTable = v.tableInfo.length ? Math.min(...v.tableInfo.flatMap((t) => t.sides.map((s) => s.dist))) : null
    return (
      <div className="cmp-col">
        <Sel value={d.id} onChange={set} options={all} />
        <div className="cmp-view">{mode === '2d' ? <Plan2D design={d.data} readOnly validation={v} /> : <Scene3D design={d.data} readOnly />}</div>
        <table className="cmp-stats"><tbody>
          <tr><th>Dining seats</th><td className={v.seated >= SEATS_REQUIRED ? 'good' : 'bad'}>{v.seated} of {SEATS_REQUIRED}</td></tr>
          <tr><th>Problems</th><td className={v.errors ? 'bad' : 'good'}>{v.errors}</td></tr>
          <tr><th>Tight spots</th><td className={v.warns ? 'tight' : 'good'}>{v.warns}</td></tr>
          <tr><th>Open floor</th><td>{fmtArea(v.grid.freeArea, units)}</td></tr>
          <tr><th>Walkable floor</th><td>{fmtArea(v.grid.reachArea, units)}</td></tr>
          <tr><th>Tightest table edge</th><td>{minTable == null ? '–' : fmt(minTable, units)}</td></tr>
          <tr><th>Objects in view</th><td>{viewOf(d.data, viewRooms).items.length}</td></tr>
        </tbody></table>
        {d.id !== '__current' && <button type="button" className="btn" onClick={() => st.openDesign(d.id)}>Open this design</button>}
      </div>
    )
  }
  return (
    <div className="modal-back" onPointerDown={(e) => { if (e.target === e.currentTarget) st.setModal(null) }}>
      <div className="modal wide">
        <header><h2>Compare designs</h2>
          <Seg value={mode} onChange={setMode} options={[{ id: '2d', name: 'Floor plans' }, { id: '3d', name: '3D views' }]} />
          <button type="button" className="ic" onClick={() => st.setModal(null)}>{Icon.x}</button></header>
        <div className="cmp"><Col id={a} set={setA} /><Col id={b} set={setB} /></div>
      </div>
    </div>
  )
}

export default function App() {
  const design = useView()
  const ui = useStore((s) => s.ui)
  const selection = useStore((s) => s.selection)
  const wallSel = useStore((s) => s.wall)
  const toast = useStore((s) => s.toast)
  const modal = useStore((s) => s.modal)
  const setUI = useStore((s) => s.setUI)
  const validation = useMemo(() => validate(design), [design])

  useEffect(() => {
    const onKey = (e) => {
      const t = e.target
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable) return
      const st = useStore.getState()
      const mod = e.metaKey || e.ctrlKey
      const k = e.key.toLowerCase()
      if (k === 'escape') { if (st.modal) st.setModal(null); else if (st.ui.walk) st.setUI({ walk: false }); else if (st.measure) st.setMeasure(null); else if (st.ui.tool !== 'select') st.setUI({ tool: 'select' }); else st.clearSelection(); return }
      if (st.modal) return
      if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? st.redo() : st.undo(); return }
      if (mod && k === 'y') { e.preventDefault(); st.redo(); return }
      if (mod && k === 's') { e.preventDefault(); st.saveDesign(); return }
      if (mod && k === 'd') { e.preventDefault(); st.duplicateSelected(); return }
      if (mod && k === 'c') { st.copy(); return }
      if (mod && k === 'v') { st.paste(); return }
      if (mod && k === 'g') { e.preventDefault(); e.shiftKey ? st.ungroup() : st.group(); return }
      if (mod && k === 'a') { e.preventDefault(); st.selectMany(viewOf(st.design, st.ui.viewRooms).items.filter((i) => !i.hidden).map((i) => i.id)); return }
      if (mod || st.ui.walk) return
      if (k === 'delete' || k === 'backspace') { e.preventDefault(); st.removeSelected(); return }
      if (k === 'r') { st.rotateSelected(e.shiftKey ? -90 : 90); return }
      if (k === 'q') { st.rotateSelected(-15); return }
      if (k === 'e') { st.rotateSelected(15); return }
      if (k === '1' || k === 'v') return st.setUI({ tool: 'select' })
      if (k === '2' || k === 'g') return st.setUI({ tool: 'translate' })
      if (k === '3') return st.setUI({ tool: 'rotate' })
      if (k === '4') return st.setUI({ tool: 'scale' })
      if (k === 'm') return st.setUI({ tool: 'measure' })
      if (k.startsWith('arrow')) {
        e.preventDefault()
        const step = (st.ui.gridSize || 1) * (e.shiftKey ? 6 : 1)
        st.nudgeSelected(k === 'arrowleft' ? -step : k === 'arrowright' ? step : 0, k === 'arrowup' ? -step : k === 'arrowdown' ? step : 0)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const drop3D = (e) => {
    const type = e.dataTransfer.getData('application/x-kitchen-item')
    if (!type) return
    e.preventDefault()
    const p = sceneApi.pointToFloor?.(e.clientX, e.clientY)
    useStore.getState().addItem(type, {}, p || undefined)
  }
  const sel = selection.length === 1 ? design.items.find((i) => i.id === selection[0]) : null
  const st = useStore.getState()
  return (
    <div className="app">
      <TopBar validation={validation} />
      <aside className="left">
        <div className="tabs">
          <button type="button" className={ui.leftTab === 'library' ? 'on' : ''} onClick={() => setUI({ leftTab: 'library' })}>Library</button>
          <button type="button" className={ui.leftTab === 'objects' ? 'on' : ''} onClick={() => setUI({ leftTab: 'objects' })}>In view <span>{design.items.length}</span></button>
        </div>
        {ui.leftTab === 'library' ? <Library /> : <Outliner />}
      </aside>
      <main className={`work layout-${ui.layout}`}>
        {ui.layout !== '2d' && (
          <div className="pane pane-3d" onDragOver={(e) => e.preventDefault()} onDrop={drop3D}>
            <Scene3D collidingIds={validation.collidingIds} />
            <View3DOverlay />
          </div>
        )}
        {ui.layout !== '3d' && (
          <div className="pane pane-2d">
            <div className="pane-title">Floor plan <span>· scroll to zoom · drag empty space to pan</span></div>
            <Plan2D validation={validation} />
          </div>
        )}
      </main>
      <aside className="right">
        <div className="right-scroll">{selection.length ? <Properties validation={validation} /> : wallSel ? <WallPanel /> : <RoomPanel />}</div>
        <SpaceCheck validation={validation} />
      </aside>
      <footer className="status">
        <span>{sel ? `${sel.name} — ${fmt(sel.w, ui.units, { feet: false })} × ${fmt(sel.d, ui.units, { feet: false })} × ${fmt(sel.h, ui.units, { feet: false })} at X ${fmt(sel.x, ui.units)}, Y ${fmt(sel.y, ui.units)}${sel.locked ? ' · locked' : ''}` : selection.length > 1 ? `${selection.length} objects selected` : design.room.rooms.map((r) => `${r.name} ${fmt(r.w, ui.units)} × ${fmt(r.d, ui.units)}`).join(' · ') + ` · ${fmtArea(design.room.rooms.reduce((a, r) => a + r.w * r.d, 0), ui.units)}`}</span>
        <span className="grow" />
        <span>R rotate · ⌘D duplicate · Del delete · ⌘Z undo · arrows nudge · Shift-click multi-select · ⌘G group</span>
      </footer>
      {toast && <div className={`toast ${toast.level}`} onClick={() => useStore.setState({ toast: null })}>{toast.msg}</div>}
      {modal === 'designs' && <DesignsModal validation={validation} />}
      {modal === 'compare' && <CompareModal />}
      {modal === 'rooms' && <RoomsModal />}
      {void st}
    </div>
  )
}
