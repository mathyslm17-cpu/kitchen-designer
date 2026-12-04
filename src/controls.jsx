import React, { useEffect, useRef, useState } from 'react'
import { toDisplay, fromDisplay, unitSuffix } from './units.js'
import { frontLayout } from './models.jsx'
import { byId, CABINET_FINISHES, APPLIANCE_FINISHES, WOODS, COUNTERTOPS, FABRICS } from './materials.js'

export function Section({ title, children, defaultOpen = true, right }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className={`sec ${open ? 'open' : ''}`}>
      <header onClick={() => setOpen(!open)}>
        <svg width="10" height="10" viewBox="0 0 10 10" className="chev"><path d="M3 1l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        <h3>{title}</h3>
        <span className="sec-right" onClick={(e) => e.stopPropagation()}>{right}</span>
      </header>
      {open && <div className="sec-body">{children}</div>}
    </section>
  )
}

export const Row = ({ label, children, hint }) => (
  <label className="row"><span className="row-label" title={hint}>{label}</span><span className="row-ctl">{children}</span></label>
)

/** Length input. `value` is always inches; shows inches or centimetres. */
export function Len({ value, onChange, units, min = 0, max = 999, step, disabled, title }) {
  const disp = toDisplay(value, units)
  const [txt, setTxt] = useState(String(disp))
  const focused = useRef(false)
  useEffect(() => { if (!focused.current) setTxt(String(disp)) }, [disp])
  const st = step ?? (units === 'metric' ? 1 : 0.5)
  const commit = (raw) => {
    const v = parseFloat(raw)
    if (!isFinite(v)) { setTxt(String(disp)); return }
    const inches = Math.min(max, Math.max(min, fromDisplay(v, units)))
    if (Math.abs(inches - value) > 1e-6) { const ok = onChange(inches); if (ok === false) setTxt(String(disp)) }
    else setTxt(String(disp))
  }
  return (
    <span className={`num ${disabled ? 'disabled' : ''}`} title={title}>
      <input type="text" inputMode="decimal" value={txt} disabled={disabled}
        onFocus={(e) => { focused.current = true; e.target.select() }}
        onChange={(e) => setTxt(e.target.value)}
        onBlur={(e) => { focused.current = false; commit(e.target.value) }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.target.blur()
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const v = (parseFloat(txt) || 0) + (e.key === 'ArrowUp' ? st : -st) * (e.shiftKey ? 10 : 1); setTxt(String(Math.round(v * 100) / 100)); commit(v) }
          e.stopPropagation()
        }} />
      <i>{unitSuffix(units)}</i>
    </span>
  )
}

export function Num({ value, onChange, min = -1e6, max = 1e6, step = 1, suffix, disabled }) {
  const [txt, setTxt] = useState(String(value))
  const focused = useRef(false)
  useEffect(() => { if (!focused.current) setTxt(String(value)) }, [value])
  const commit = (raw) => { const v = parseFloat(raw); if (!isFinite(v)) return setTxt(String(value)); const c = Math.min(max, Math.max(min, v)); if (c !== value) { if (onChange(c) === false) setTxt(String(value)) } else setTxt(String(value)) }
  return (
    <span className={`num ${disabled ? 'disabled' : ''}`}>
      <input type="text" inputMode="decimal" value={txt} disabled={disabled}
        onFocus={(e) => { focused.current = true; e.target.select() }} onChange={(e) => setTxt(e.target.value)}
        onBlur={(e) => { focused.current = false; commit(e.target.value) }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.target.blur()
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const v = (parseFloat(txt) || 0) + (e.key === 'ArrowUp' ? step : -step); setTxt(String(v)); commit(v) }
          e.stopPropagation()
        }} />
      {suffix && <i>{suffix}</i>}
    </span>
  )
}

export const Sel = ({ value, onChange, options, disabled }) => (
  <select className="sel" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
    {options.map((o) => <option key={o.id ?? o} value={o.id ?? o}>{o.name ?? o}</option>)}
  </select>
)

export const Toggle = ({ checked, onChange, label, disabled, title }) => (
  <label className={`toggle ${disabled ? 'disabled' : ''}`} title={title}>
    <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    <span className="track"><span className="thumb" /></span>
    {label && <span className="toggle-label">{label}</span>}
  </label>
)

export function Seg({ value, onChange, options }) {
  return (
    <div className="seg" role="group">
      {options.map((o) => (
        <button key={o.id} type="button" className={value === o.id ? 'on' : ''} title={o.title || o.name} onClick={() => onChange(o.id)}>{o.icon || o.name}</button>
      ))}
    </div>
  )
}

/** Colour/material swatch grid. `custom` adds a free colour picker. */
export function Swatches({ list, value, onChange, custom = false }) {
  const isCustom = typeof value === 'string' && value.startsWith('#')
  return (
    <div className="swatches">
      {list.map((f) => (
        <button key={f.id} type="button" title={f.name + (f.type ? ` — ${f.type}` : '')} className={`sw ${value === f.id ? 'on' : ''}`} onClick={() => onChange(f.id)}
          style={{ background: f.color || 'repeating-linear-gradient(45deg,#fff,#fff 4px,#ddd 4px,#ddd 8px)', backgroundImage: f.wood ? `repeating-linear-gradient(90deg, ${f.wood[0]}, ${f.wood[1]} 3px, ${f.wood[0]} 7px)` : f.tex === 'marble' ? `linear-gradient(120deg, ${f.a} 40%, ${f.b} 48%, ${f.a} 56%)` : f.tex === 'granite' ? `radial-gradient(${f.b} 1px, ${f.a} 1.5px)` : undefined, backgroundSize: f.tex === 'granite' ? '4px 4px' : undefined }} />
      ))}
      {custom && (
        <label className={`sw custom ${isCustom ? 'on' : ''}`} title="Custom colour" style={{ background: isCustom ? value : 'conic-gradient(#e44,#ea3,#6c4,#3ac,#84d,#e44)' }}>
          <input type="color" value={isCustom ? value : '#8899aa'} onChange={(e) => onChange(e.target.value)} />
        </label>
      )}
    </div>
  )
}

export const Slider = ({ value, onChange, min = 0, max = 1, step = 0.01, onStart, onEnd }) => (
  <input className="slider" type="range" min={min} max={max} step={step} value={value}
    onPointerDown={onStart} onPointerUp={onEnd} onChange={(e) => onChange(parseFloat(e.target.value))} />
)

export function Popover({ label, icon, children, align = 'left', title, badge }) {
  const [open, setOpen] = useState(false)
  const ref = useRef()
  useEffect(() => {
    if (!open) return
    const h = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    window.addEventListener('pointerdown', h)
    return () => window.removeEventListener('pointerdown', h)
  }, [open])
  return (
    <div className="pop" ref={ref}>
      <button type="button" className={`tb ${open ? 'on' : ''}`} title={title} onClick={() => setOpen(!open)}>
        {icon}{label && <span>{label}</span>}{badge}
        <svg width="8" height="8" viewBox="0 0 10 10"><path d="M1 3l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      {open && <div className={`pop-panel ${align}`} onClick={(e) => { if (e.target.closest('[data-close]')) setOpen(false) }}>{children}</div>}
    </div>
  )
}

// ---------- Icons ----------
const I = (d, extra) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{typeof d === 'string' ? <path d={d} /> : d}{extra}</svg>
)
export const Icon = {
  undo: I('M5 3L2 6l3 3M2 6h7a4 4 0 010 8H6'),
  redo: I('M11 3l3 3-3 3M14 6H7a4 4 0 000 8h3'),
  save: I('M3 2h8l3 3v9H2V2zM5 2v4h6V2M5 14v-5h6v5'),
  cursor: I('M3 2l9 5-4 1.4L6.4 13z'),
  move: I('M8 1v14M1 8h14M8 1L6 3M8 1l2 2M8 15l-2-2M8 15l2-2M1 8l2-2M1 8l2 2M15 8l-2-2M15 8l-2 2'),
  rotate: I('M13 8a5 5 0 11-1.5-3.5M13 2v3h-3'),
  scale: I('M2 14V9M2 14h5M2 14l5-5M14 2v5M14 2H9M14 2l-5 5'),
  ruler: I('M1.5 10.5l9-9 4 4-9 9zM5 7l1.5 1.5M7 5l1.5 1.5M9 3l1.5 1.5'),
  walk: I(<><circle cx="8.5" cy="2.8" r="1.4" /><path d="M8 5.5L6 9l2.5 1.5V15M6 9l-2 1M9 6.5l2 2 2 .5M7.5 11L5.5 15" /></>),
  layers: I('M8 2l6 3-6 3-6-3zM2 8l6 3 6-3M2 11l6 3 6-3'),
  magnet: I('M3 2v6a5 5 0 0010 0V2h-3v6a2 2 0 01-4 0V2zM3 4.5h3M10 4.5h3'),
  eye: I(<><path d="M1 8s2.5-4.5 7-4.5S15 8 15 8s-2.5 4.5-7 4.5S1 8 1 8z" /><circle cx="8" cy="8" r="2" /></>),
  eyeOff: I('M2 2l12 12M6.5 4a7 7 0 011.5-.2c4.5 0 7 4.2 7 4.2a11 11 0 01-2.2 2.6M10.5 11.9A6.6 6.6 0 018 12.2C3.5 12.2 1 8 1 8a11 11 0 012.6-2.9'),
  lock: I(<><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5 7V5a3 3 0 016 0v2" /></>),
  unlock: I(<><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5 7V5a3 3 0 015.6-1.5" /></>),
  copy: I(<><rect x="5" y="5" width="9" height="9" rx="1.5" /><path d="M11 5V3.5A1.5 1.5 0 009.5 2h-6A1.5 1.5 0 002 3.5v6A1.5 1.5 0 003.5 11H5" /></>),
  trash: I('M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.6 6.5v5M9.4 6.5v5'),
  group: I(<><rect x="1.5" y="1.5" width="6" height="6" rx="1" /><rect x="8.5" y="8.5" width="6" height="6" rx="1" /><path d="M7.5 10.5h-2v-2M8.5 5.5h2v2" /></>),
  download: I('M8 2v8M5 7l3 3 3-3M2 12v2h12v-2'),
  compare: I(<><rect x="1.5" y="3" width="5.5" height="10" rx="1" /><rect x="9" y="3" width="5.5" height="10" rx="1" /></>),
  folder: I('M1.5 4.5V13h13V5.5H8L6.5 3.5h-5z'),
  sun: I(<><circle cx="8" cy="8" r="3" /><path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1" /></>),
  cube: I('M8 1.5l5.5 3v7L8 14.5l-5.5-3v-7zM2.5 4.5L8 7.5l5.5-3M8 7.5v7'),
  plan: I(<><rect x="2" y="2" width="12" height="12" rx="1" /><path d="M2 7h5v7M10 2v5h4" /></>),
  split: I(<><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" /><path d="M9.5 2.5v11" /></>),
  wand: I('M2 14l8-8M9 3l.6 1.6L11.2 5 9.6 5.4 9 7 8.4 5.4 6.8 5l1.6-.4zM13 8l.4 1.1 1.1.4-1.1.4L13 11l-.4-1.1-1.1-.4 1.1-.4z'),
  alert: I('M8 2l6.5 11.5h-13zM8 6.5v3.2M8 11.6v.2'),
  check: I('M3 8.5l3.2 3.2L13 5'),
  plus: I('M8 3v10M3 8h10'),
  x: I('M4 4l8 8M12 4l-8 8'),
  alignL: I('M2 2v12M5 4.5h8v2.5H5zM5 9h5v2.5H5z'), alignR: I('M14 2v12M3 4.5h8v2.5H3zM6 9h5v2.5H6z'),
  alignT: I('M2 2h12M4.5 5v8h2.5V5zM9 5v5h2.5V5z'), alignB: I('M2 14h12M4.5 3v8h2.5V3zM9 6v5h2.5V6z'),
  alignCH: I('M8 2v12M3 4.5h10v2.5H3zM5 9h6v2.5H5z'), alignCV: I('M2 8h12M4.5 3v10h2.5V3zM9 5v6h2.5V5z'),
}

// ---------- Catalog thumbnails ----------
export function Thumb({ entry }) {
  const W = 72, H = 54
  const s = { fill: 'none', stroke: '#3c4046', strokeWidth: 1.2, strokeLinejoin: 'round', strokeLinecap: 'round' }
  const k = entry.kind, p = entry.props || {}
  // fit a front elevation (w × h) into the tile
  const fit = (w, h, pad = 6) => { const sc = Math.min((W - pad * 2) / w, (H - pad * 2) / h); return { sc, x: (W - w * sc) / 2, y: (H - h * sc) / 2 } }
  let body = null
  if (k === 'cabinet') {
    const col = byId(CABINET_FINISHES, p.color).color
    const { sc, x, y } = fit(entry.w, entry.h)
    const { fronts, toe, niche } = frontLayout({ ...entry, props: p })
    const top = !['wall', 'tall'].includes(p.sub) && p.countertop && entry.mount !== 'wall'
    body = (
      <g transform={`translate(${x} ${y}) scale(${sc})`} strokeWidth={1.2 / sc}>
        <rect x="0" y="0" width={entry.w} height={entry.h - toe} fill={col} {...s} strokeWidth={1.2 / sc} />
        {toe > 0 && <rect x="1" y={entry.h - toe} width={entry.w - 2} height={toe} fill="#3c4046" stroke="none" />}
        {top && <rect x="-1" y="-1.5" width={entry.w + 2} height="1.8" fill="#55524e" stroke="none" />}
        {niche && <rect x="2" y={entry.h - niche.b + 1} width={entry.w - 4} height={niche.b - niche.a - 2} fill="#2c2e31" stroke="none" />}
        {p.open && Array.from({ length: (p.shelves || 1) }, (_, i) => <line key={i} x1="0" x2={entry.w} y1={((i + 1) * (entry.h - toe)) / ((p.shelves || 1) + 1)} y2={((i + 1) * (entry.h - toe)) / ((p.shelves || 1) + 1)} {...s} strokeWidth={1 / sc} />)}
        {fronts.map((f, i) => (
          <g key={i}>
            <rect x={f.x + entry.w / 2 - f.w / 2} y={entry.h - f.y - f.h / 2} width={f.w} height={f.h} fill={p.style === 'glass' && f.kind === 'door' ? '#d6e6ea' : col} {...s} strokeWidth={0.9 / sc} />
            {f.kind === 'drawer' && !f.fake && <line x1={f.x + entry.w / 2 - Math.min(3, f.w * 0.25)} x2={f.x + entry.w / 2 + Math.min(3, f.w * 0.25)} y1={entry.h - f.y - f.h * 0.15} y2={entry.h - f.y - f.h * 0.15} {...s} strokeWidth={1.4 / sc} />}
            {f.kind === 'door' && <line x1={f.x + entry.w / 2 - f.hinge * (f.w / 2 - 1.6)} x2={f.x + entry.w / 2 - f.hinge * (f.w / 2 - 1.6)} y1={entry.h - f.y - Math.min(3, f.h * 0.15)} y2={entry.h - f.y + Math.min(3, f.h * 0.15)} {...s} strokeWidth={1.4 / sc} />}
          </g>
        ))}
        {p.sub === 'sink' && <path d={`M${entry.w / 2} -1.5 v-6 a3 3 0 0 1 6 0 v1.5`} {...s} strokeWidth={1.4 / sc} />}
      </g>
    )
  } else if (k === 'fridge') {
    const col = byId(APPLIANCE_FINISHES, p.finish).color
    const { sc, x, y } = fit(entry.w, entry.h)
    body = (<g transform={`translate(${x} ${y}) scale(${sc})`}><rect width={entry.w} height={entry.h} rx="1" fill={col} {...s} strokeWidth={1.2 / sc} />
      {p.layout === 'french' && <><line x1="0" x2={entry.w} y1={entry.h * 0.64} y2={entry.h * 0.64} {...s} strokeWidth={1 / sc} /><line x1={entry.w / 2} x2={entry.w / 2} y1="0" y2={entry.h * 0.64} {...s} strokeWidth={1 / sc} /></>}
      {p.layout === 'top' && <line x1="0" x2={entry.w} y1={entry.h * 0.3} y2={entry.h * 0.3} {...s} strokeWidth={1 / sc} />}
      {p.layout === 'sidebyside' && <line x1={entry.w * 0.42} x2={entry.w * 0.42} y1="0" y2={entry.h} {...s} strokeWidth={1 / sc} />}
    </g>)
  } else if (k === 'range' || k === 'dishwasher' || k === 'microwave' || k === 'small' || k === 'hood') {
    const col = byId(APPLIANCE_FINISHES, p.finish).color
    const { sc, x, y } = fit(entry.w, entry.h + (k === 'range' ? 5 : 0))
    body = (<g transform={`translate(${x} ${y}) scale(${sc})`}>
      {k === 'hood' ? <path d={`M0 ${entry.h} L${entry.w} ${entry.h} L${entry.w * 0.68} ${entry.h * 0.6} V0 H${entry.w * 0.32} V${entry.h * 0.6} Z`} fill={col} {...s} strokeWidth={1.2 / sc} />
        : <rect y={k === 'range' ? 5 : 0} width={entry.w} height={entry.h} rx="1" fill={col} {...s} strokeWidth={1.2 / sc} />}
      {k === 'range' && <><rect width={entry.w} height="5" fill={col} {...s} strokeWidth={1 / sc} /><rect x={entry.w * 0.15} y={entry.h * 0.4} width={entry.w * 0.7} height={entry.h * 0.32} fill="#2c2e31" stroke="none" /><line x1={entry.w * 0.1} x2={entry.w * 0.9} y1={entry.h * 0.3} y2={entry.h * 0.3} {...s} strokeWidth={1.6 / sc} /></>}
      {k === 'dishwasher' && <><line x1="0" x2={entry.w} y1="5" y2="5" {...s} strokeWidth={1 / sc} /><line x1={entry.w * 0.25} x2={entry.w * 0.75} y1="8" y2="8" {...s} strokeWidth={1.6 / sc} /></>}
      {k === 'microwave' && <rect x="1.5" y="1.5" width={entry.w * 0.68} height={entry.h - 3} fill="#2c2e31" stroke="none" />}
    </g>)
  } else if (k === 'table') {
    const col = byId(WOODS, p.top).color
    body = p.shape === 'round'
      ? (<g><ellipse cx="36" cy="18" rx="24" ry="7" fill={col} {...s} /><path d="M36 25v18M26 46h20" {...s} strokeWidth="2" /></g>)
      : (<g><path d="M10 18h52l-6-8H16z" fill={col} {...s} /><path d="M12 18v26M60 18v26M20 18v18M52 18v18" {...s} strokeWidth="1.8" /></g>)
  } else if (k === 'chair') {
    const col = byId(WOODS, p.seat || p.frame).color
    if (p.style === 'stool') body = (<g><ellipse cx="36" cy={entry.h > 20 ? 14 : 22} rx="11" ry="3.5" fill={col} {...s} /><path d={`M28 ${entry.h > 20 ? 15 : 23}l-4 26M44 ${entry.h > 20 ? 15 : 23}l4 26M27 38h18`} {...s} /></g>)
    else if (p.style === 'bench') body = (<g><rect x="8" y="24" width="56" height="5" rx="1" fill={col} {...s} /><path d="M14 29v16M58 29v16M14 38h44" {...s} /></g>)
    else if (p.style === 'banquette') body = (<g><rect x="8" y="10" width="56" height="18" rx="2" fill="#a9acae" {...s} /><rect x="8" y="28" width="56" height="7" rx="1.5" fill="#a9acae" {...s} /><rect x="8" y="35" width="56" height="10" fill="#f3f2ee" {...s} /></g>)
    else body = (<g><path d={p.style === 'windsor' ? 'M27 28V14a9 9 0 0118 0v14M31 28V10M36 28V6M41 28V10' : p.style === 'upholstered' ? 'M27 28V8h18v20' : 'M27 28V8h18v20M27 14h18'} fill={p.style === 'upholstered' ? '#d8cfbf' : 'none'} {...s} /><rect x="24" y="28" width="24" height="4" rx="1" fill={col} {...s} /><path d="M26 32l-2 16M46 32l2 16" {...s} /></g>)
  } else if (k === 'light') {
    body = (<g><path d="M36 3v18" {...s} />{p.model === 'recessed' || p.model === 'flush' ? <><path d="M14 8h44" {...s} /><ellipse cx="36" cy="12" rx={p.model === 'flush' ? 14 : 8} ry="4" fill="#ffe9a8" {...s} /></> : p.model === 'linear' ? <rect x="10" y="21" width="52" height="5" rx="1.5" fill="#ffe9a8" {...s} /> : p.model === 'glass' ? <rect x="30" y="21" width="12" height="16" rx="3" fill="#ffe9a8" {...s} /> : p.model === 'dome' ? <path d="M22 34a14 14 0 0128 0z" fill="#ffe9a8" {...s} /> : <rect x="18" y="21" width="36" height="14" rx="1.5" fill="#ffe9a8" {...s} />}<path d="M28 42l-2 5M36 43v6M44 42l2 5" {...s} stroke="#c9a23a" /></g>)
  } else if (k === 'counter') {
    const col = byId(COUNTERTOPS, p.material === 'inherit' ? 'laminate-charcoal' : p.material).color
    body = (<g><path d="M8 22l10-8h46l-8 8z" fill={col} {...s} /><rect x="8" y="22" width="48" height="4" fill={col} {...s} /></g>)
  } else if (k === 'rug') {
    body = (<g><rect x="10" y="12" width="52" height="30" rx="1" fill={p.color} {...s} strokeDasharray="3 2" /><rect x="15" y="17" width="42" height="20" fill="none" stroke={p.accent} strokeWidth="1.5" /></g>)
  } else if (k === 'sofa') {
    const col = byId(FABRICS, p.fabric).color
    body = p.seats === 1
      ? (<g><rect x="22" y="12" width="28" height="22" rx="4" fill={col} {...s} /><rect x="18" y="22" width="36" height="18" rx="3" fill={col} {...s} /><path d="M24 40v5M48 40v5" {...s} /></g>)
      : (<g><rect x="12" y="14" width="48" height="16" rx="4" fill={col} {...s} /><rect x="6" y="24" width="60" height="16" rx="3" fill={col} {...s} />{p.seats > 2 && <path d="M26 30v10M46 30v10" {...s} />}<path d="M10 40v5M62 40v5" {...s} /></g>)
  } else if (k === 'bed') {
    body = (<g><rect x="8" y="10" width="6" height="34" rx="1" fill={byId(FABRICS, p.fabric).color} {...s} /><rect x="14" y="24" width="52" height="14" rx="2" fill={p.bedding || '#e9e6df'} {...s} /><rect x="16" y="18" width="14" height="7" rx="2" fill="#fff" {...s} /><path d="M14 38v6M64 38v6" {...s} /></g>)
  } else if (k === 'bath') {
    const m = p.model
    body = m === 'toilet' ? (<g><rect x="38" y="8" width="16" height="20" rx="2" fill="#f7f7f5" {...s} /><path d="M18 28h36v4a14 10 0 01-14 10h-8a14 10 0 01-14-14z" fill="#f7f7f5" {...s} /><path d="M30 42v6h12v-6" {...s} /></g>)
      : m === 'tub' ? (<g><path d="M6 22h60v6a14 14 0 01-14 14H20a14 14 0 01-14-14z" fill="#f7f7f5" {...s} /><path d="M14 42l-2 6M58 42l2 6M58 22V10h-6" {...s} /></g>)
        : m === 'shower' ? (<g><rect x="16" y="4" width="40" height="46" fill="#e4eef2" {...s} /><path d="M24 10h10v4M36 10v30" {...s} /></g>)
          : (<g><rect x="14" y="22" width="44" height="26" fill={byId(CABINET_FINISHES, p.color).color} {...s} /><rect x="12" y="19" width="48" height="4" fill="#eeeeec" {...s} /><path d="M36 19v-8h5M36 30v12" {...s} /></g>)
  } else if (k === 'stairs') {
    body = (<g><path d="M8 48h12v-8h10v-8h10v-8h10v-8h10v-8h6v40H8z" fill={byId(WOODS, p.color).color} {...s} /><path d="M14 30L58 4" {...s} strokeWidth="1.8" /></g>)
  } else if (k === 'tv') {
    body = (<g><rect x="8" y="8" width="56" height="32" rx="1.5" fill="#1c1d1f" {...s} /><path d="M30 44h12" {...s} /></g>)
  } else if (k === 'furniture') {
    const m = p.model
    const top = byId(WOODS, p.top || 'walnut').color
    body = m === 'ottoman' ? (<g><rect x="14" y="20" width="44" height="24" rx="3" fill={p.color} {...s} /><path d="M14 27h44" {...s} /></g>)
      : m === 'side' ? (<g><ellipse cx="36" cy="16" rx="14" ry="4" fill={top} {...s} /><path d="M24 17l-2 28M48 17l2 28M36 20v25" {...s} /></g>)
        : m === 'desk' ? (<g><rect x="6" y="16" width="60" height="4" fill={top} {...s} /><path d="M10 20v26M62 20v26" {...s} strokeWidth="2" /><rect x="42" y="20" width="18" height="12" fill={top} {...s} /></g>)
          : (<g><rect x="8" y="22" width="56" height="5" rx="1" fill={top} {...s} /><path d="M12 27v16M60 27v16M12 38h48" {...s} /></g>)
  } else if (k === 'shelf') {
    body = (<g><rect x="8" y="24" width="56" height="5" rx="1" fill={byId(CABINET_FINISHES, p.color).color} {...s} /></g>)
  } else if (k === 'storage') {
    const col = byId(CABINET_FINISHES, p.color).color
    if (p.model === 'cubes') {
      const { sc, x, y } = fit(entry.w, entry.h)
      const cols = p.cols || 2, rows = p.rows || 2
      body = (<g transform={`translate(${x} ${y}) scale(${sc})`}><rect width={entry.w} height={entry.h} fill={col} {...s} strokeWidth={1.2 / sc} />
        {Array.from({ length: cols * rows }, (_, i) => { const cw = (entry.w - 3) / cols, ch = (entry.h - 3) / rows; return <rect key={i} x={1.5 + (i % cols) * cw + 0.4} y={1.5 + Math.floor(i / cols) * ch + 0.4} width={cw - 0.8} height={ch - 0.8} fill={(i * 7) % 3 === 0 ? '#c79a5b' : '#e9e6df'} {...s} strokeWidth={0.8 / sc} /> })}</g>)
      return <svg className="thumb" viewBox={`0 0 ${W} ${H}`} width={W} height={H}>{body}</svg>
    }
    body = p.model === 'slats' ? (<g>{Array.from({ length: 9 }, (_, i) => <rect key={i} x={20 + i * 4} y="5" width="2" height="44" fill={col} stroke="none" />)}</g>)
      : p.model === 'shelving' ? (<g><path d="M22 5v44M50 5v44" {...s} />{[10, 21, 32, 43].map((y) => <rect key={y} x="22" y={y} width="28" height="3" fill={col} {...s} />)}</g>)
        : p.model === 'wardrobe' ? (<g><rect x="16" y="4" width="40" height="44" fill={col} {...s} /><path d="M36 4v44M33 24v6M39 24v6" {...s} /></g>)
        : p.model === 'dresser' ? (<g><rect x="12" y="14" width="48" height="32" fill={col} {...s} /><path d="M12 24h48M12 35h48M33 19h6M33 29h6M33 40h6" {...s} /></g>)
        : (<g><rect x="10" y="18" width="52" height="24" rx="1" fill={col} {...s} /><rect x="8" y="15" width="56" height="3.5" fill="#6b4630" {...s} /><path d="M27 18v24M45 18v24M14 42v6M58 42v6" {...s} /></g>)
  } else {
    const m = p.model
    if (m === 'basket') {
      const { sc, x, y } = fit(entry.w, entry.h + (p.lid ? 1.5 : 0), 10)
      const W2 = entry.w, H2 = entry.h
      body = (<g transform={`translate(${x} ${y + (p.lid ? 1.5 * sc : 0)}) scale(${sc})`} strokeWidth={1.1 / sc}>
        {p.shape === 'round' ? <path d={`M0 0 H${W2} L${W2 * 0.92} ${H2} H${W2 * 0.08} Z`} fill={p.color} {...s} strokeWidth={1.1 / sc} /> : <rect width={W2} height={H2} rx="0.6" fill={p.color} {...s} strokeWidth={1.1 / sc} />}
        {Array.from({ length: 4 }, (_, i) => <line key={i} x1="0.5" x2={W2 - 0.5} y1={(H2 * (i + 1)) / 5} y2={(H2 * (i + 1)) / 5} stroke="rgba(0,0,0,0.25)" strokeWidth={0.7 / sc} />)}
        {p.liner && <rect x="-0.3" y="0" width={W2 + 0.6} height={H2 * 0.22} fill={p.linerColor || '#f1ede4'} {...s} strokeWidth={0.9 / sc} />}
        {p.handles === 'front' && <rect x={W2 * 0.35} y={H2 * 0.12} width={W2 * 0.3} height={H2 * 0.09} rx="0.5" fill="#2a1f16" stroke="none" />}
        {p.lid && <rect x="-0.4" y="-1.5" width={W2 + 0.8} height="1.4" fill={p.color} {...s} strokeWidth={1 / sc} />}
      </g>)
      return <svg className="thumb" viewBox={`0 0 ${W} ${H}`} width={W} height={H}>{body}</svg>
    }
    body = m === 'plant' ? (<g><path d="M30 36h12l-2 13h-8z" fill={p.color} {...s} /><path d="M36 36c-2-12-12-14-14-22 8 0 13 6 14 14 1-10 6-18 14-20 0 10-6 18-14 28z" fill="#5c8d53" {...s} /></g>)
      : m === 'bowl' ? (<g><path d="M18 26h36a18 14 0 01-36 0z" fill={p.color} {...s} /><circle cx="30" cy="22" r="5" fill="#e8c53a" {...s} /><circle cx="41" cy="21" r="5" fill="#d9822b" {...s} /></g>)
        : m === 'frame' ? (<g><rect x="20" y="8" width="32" height="38" fill="#f1ede4" {...s} strokeWidth="2.4" /><rect x="27" y="17" width="18" height="16" fill={p.art} stroke="none" /></g>)
          : m === 'clock' || m === 'mirror' ? (<g><circle cx="36" cy="27" r="17" fill={m === 'mirror' ? '#dfe6ea' : '#f4f2ec'} {...s} strokeWidth="2.4" />{m === 'clock' && <path d="M36 27V16M36 27h8" {...s} />}</g>)
            : m === 'vase' ? (<g><path d="M30 48c-6-8-6-16 2-20v-4h8v4c8 4 8 12 2 20z" fill={p.color} {...s} /><path d="M36 24V8M33 24l-6-12M39 24l6-12" {...s} stroke="#5c8d53" /></g>)
              : m === 'trash' ? (<g><rect x="25" y="14" width="22" height="34" rx="2" fill="#b9bcbf" {...s} /><rect x="23" y="10" width="26" height="5" rx="1.5" fill="#3c4046" {...s} /></g>)
                : (<g><rect x="22" y="16" width="28" height="26" rx="3" fill={typeof p.color === 'string' && p.color.startsWith('#') ? p.color : '#c9a06c'} {...s} /></g>)
  }
  return <svg className="thumb" viewBox={`0 0 ${W} ${H}`} width={W} height={H}>{body}</svg>
}
