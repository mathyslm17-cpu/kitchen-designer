// Parametric 3D models. Every model is built in inches around its footprint centre:
// x ∈ [-w/2, w/2], y ∈ [0, h] (up), z ∈ [-d/2, d/2] with the front at +z.
import React, { useMemo } from 'react'
import * as THREE from 'three'
import {
  M, finishSpec, byId, kelvin, CABINET_FINISHES, COUNTERTOPS, COUNTER_SURFACE, APPLIANCE_FINISHES, METALS, WOODS, FABRICS, SHEENS, WALL_COLORS,
} from './materials.js'
import { hasCountertop, nicheRange, cubeGrid } from './geometry.js'

const BOX = new THREE.BoxGeometry(1, 1, 1)
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 28)
const CYL_OPEN = new THREE.CylinderGeometry(0.5, 0.5, 1, 32, 1, true)
const CONE4 = new THREE.CylinderGeometry(0.22, 0.7071, 1, 4, 1)
const SPH = new THREE.SphereGeometry(0.5, 20, 14)
const HEMI = new THREE.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
const DOME = new THREE.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)
const TORUS_HALF = new THREE.TorusGeometry(0.5, 0.035, 8, 24, Math.PI)
const RING = new THREE.TorusGeometry(0.5, 0.06, 8, 28)

const Bx = ({ s, p = [0, 0, 0], r, m, shadow = true }) => (
  <mesh geometry={BOX} scale={s} position={p} rotation={r} material={m} castShadow={shadow} receiveShadow />
)
const Cy = ({ rad, h, p = [0, 0, 0], r, m, shadow = true, open = false }) => (
  <mesh geometry={open ? CYL_OPEN : CYL} scale={[rad * 2, h, rad * 2]} position={p} rotation={r} material={m} castShadow={shadow} receiveShadow />
)
const Sp = ({ rad, p = [0, 0, 0], m, s }) => (
  <mesh geometry={SPH} scale={s || [rad * 2, rad * 2, rad * 2]} position={p} material={m} castShadow receiveShadow />
)

/** Resolve a finish id or a custom "#hex" colour against a palette. */
export const fin = (list, v) => (typeof v === 'string' && v.startsWith('#') ? { id: v, name: 'Custom', color: v } : byId(list, v))
const metalM = (id, basic) => { const f = fin(METALS, id); return M({ color: f.color, metal: f.metal ?? 0.8, rough: f.rough ?? 0.35, basic, env: 3 }) }
const applM = (id, basic) => { const f = fin(APPLIANCE_FINISHES, id); return M({ color: f.color, metal: Math.min(f.metal ?? 0.1, 0.7), rough: f.rough ?? 0.4, basic, env: 3.2 }) }
const woodM = (id, basic, w = 30, h = 30, rough = 0.55) => M(finishSpec(fin(WOODS, id), { rough, w, h, basic }))
const DARK = (basic) => M({ color: '#1a1a1b', rough: 0.5, basic })
const GLASS_DARK = (basic) => M({ color: '#0c0d0f', rough: 0.08, metal: 0.4, basic })

// ---------- Countertop ----------
export function Countertop({ w, d, y, ct, basic, front = 1, back = 0, sink = null, material }) {
  const spec = byId(COUNTERTOPS, material && material !== 'inherit' ? material : ct.material)
  const rough = byId(COUNTER_SURFACE, ct.surface).rough
  const t = ct.thickness
  const depth = d + front + back
  const zc = (front - back) / 2
  const mk = (ww, dd) => M({ color: spec.color, rough: spec.type === 'Wood' ? Math.max(rough, 0.4) : rough, basic, tex: spec.tex ? { kind: spec.tex, a: spec.a, b: spec.b, rx: Math.max(0.2, ww / 40), ry: Math.max(0.2, dd / 40) } : undefined })
  const m = mk(w, depth)
  const edge = ct.edge
  const out = []
  const zFront = zc + depth / 2
  const slabD = edge === 'bullnose' ? depth - t / 2 : depth
  const slabZ = edge === 'bullnose' ? zc - t / 4 : zc
  if (!sink) out.push(<Bx key="s" s={[w, t, slabD]} p={[0, y + t / 2, slabZ]} m={m} />)
  else {
    // four strips around the basin cut-out
    const { bw, bd, bz } = sink
    const zb0 = slabZ - slabD / 2, zb1 = slabZ + slabD / 2
    const h0 = bz - bd / 2, h1 = bz + bd / 2
    out.push(<Bx key="b" s={[w, t, h0 - zb0]} p={[0, y + t / 2, (zb0 + h0) / 2]} m={mk(w, h0 - zb0)} />)
    out.push(<Bx key="f" s={[w, t, zb1 - h1]} p={[0, y + t / 2, (zb1 + h1) / 2]} m={mk(w, zb1 - h1)} />)
    const sw = (w - bw) / 2
    out.push(<Bx key="l" s={[sw, t, bd]} p={[-(bw + sw) / 2, y + t / 2, bz]} m={mk(sw, bd)} />)
    out.push(<Bx key="r" s={[sw, t, bd]} p={[(bw + sw) / 2, y + t / 2, bz]} m={mk(sw, bd)} />)
  }
  if (edge === 'bullnose') out.push(<Cy key="e" rad={t / 2} h={w} p={[0, y + t / 2, zFront - t / 2]} r={[0, 0, Math.PI / 2]} m={m} />)
  if (edge === 'beveled') out.push(<Bx key="e" s={[w, t * 0.5, t * 0.5]} p={[0, y + t * 0.72, zFront - t * 0.02]} r={[Math.PI / 4, 0, 0]} m={m} />)
  return <>{out}</>
}

// ---------- Cabinet fronts ----------
function Handle({ type, hm, fw, fh, kind, side, vpos }) {
  if (type === 'none') return null
  const z = 0.375
  if (kind === 'drawer') {
    const y = fh > 9 ? fh / 2 - Math.min(3.2, fh * 0.3) : 0
    const len = Math.min(6.5, fw * 0.55)
    if (type === 'knob') return <Sp rad={0.6} p={[0, y, z + 0.75]} m={hm} />
    if (type === 'cup') return <Bx s={[Math.min(4, fw * 0.5), 1.3, 0.9]} p={[0, y, z + 0.45]} m={hm} />
    if (type === 'edge') return <Bx s={[fw * 0.7, 0.35, 0.7]} p={[0, fh / 2 - 0.17, z + 0.3]} m={hm} />
    return (
      <group position={[0, y, z]}>
        <Cy rad={0.24} h={len} p={[0, 0, 1.1]} r={[0, 0, Math.PI / 2]} m={hm} />
        <Cy rad={0.18} h={1.1} p={[-len * 0.36, 0, 0.55]} r={[Math.PI / 2, 0, 0]} m={hm} />
        <Cy rad={0.18} h={1.1} p={[len * 0.36, 0, 0.55]} r={[Math.PI / 2, 0, 0]} m={hm} />
      </group>
    )
  }
  // door: handle near the opening edge
  const x = side * (fw / 2 - Math.min(1.7, fw * 0.2))
  const len = Math.min(6.5, fh * 0.35)
  const y = vpos === 'top' ? fh / 2 - 2.2 - len / 2 : vpos === 'bottom' ? -fh / 2 + 2.2 + len / 2 : 0
  if (type === 'knob') return <Sp rad={0.6} p={[x, vpos === 'top' ? fh / 2 - 2.6 : vpos === 'bottom' ? -fh / 2 + 2.6 : 0, z + 0.75]} m={hm} />
  if (type === 'cup') return <Bx s={[1.3, Math.min(4, fh * 0.4), 0.9]} p={[x, y, z + 0.45]} m={hm} />
  if (type === 'edge') return <Bx s={[0.35, fh * 0.7, 0.7]} p={[side * (fw / 2 - 0.17), 0, z + 0.3]} m={hm} />
  return (
    <group position={[x, y, z]}>
      <Cy rad={0.24} h={len} p={[0, 0, 1.1]} m={hm} />
      <Cy rad={0.18} h={1.1} p={[0, -len * 0.36, 0.55]} r={[Math.PI / 2, 0, 0]} m={hm} />
      <Cy rad={0.18} h={1.1} p={[0, len * 0.36, 0.55]} r={[Math.PI / 2, 0, 0]} m={hm} />
    </group>
  )
}

function FrontPanel({ fw, fh, style, m, basic }) {
  const rw = Math.min(2.3, fw * 0.24, fh * 0.3)
  if (style === 'slab' || fw < 5 || fh < 4.5) return <Bx s={[fw, fh, 0.75]} m={m} />
  const iw = fw - 2 * rw, ih = fh - 2 * rw
  const panelM = style === 'glass' ? M({ color: '#cfe1e6', rough: 0.05, metal: 0.1, opacity: 0.28, basic }) : m
  const out = [
    <Bx key="l" s={[rw, fh, 0.75]} p={[-(fw - rw) / 2, 0, 0]} m={m} />,
    <Bx key="r" s={[rw, fh, 0.75]} p={[(fw - rw) / 2, 0, 0]} m={m} />,
    <Bx key="t" s={[iw, rw, 0.75]} p={[0, (fh - rw) / 2, 0]} m={m} />,
    <Bx key="b" s={[iw, rw, 0.75]} p={[0, -(fh - rw) / 2, 0]} m={m} />,
    <Bx key="p" s={[iw, ih, style === 'glass' ? 0.15 : 0.3]} p={[0, 0, -0.12]} m={panelM} shadow={style !== 'glass'} />,
  ]
  if (style === 'raised') out.push(<Bx key="rp" s={[Math.max(1, iw - 1.6), Math.max(1, ih - 1.6), 0.5]} p={[0, 0, 0.02]} m={m} />)
  if (style === 'beadboard') {
    const n = Math.max(1, Math.round(iw / 2.6))
    const gm = M({ color: '#000000', rough: 1, opacity: 0.16, basic })
    for (let i = 1; i < n; i++) out.push(<Bx key={'g' + i} s={[0.13, ih, 0.02]} p={[-iw / 2 + (i * iw) / n, 0, 0.04]} m={gm} shadow={false} />)
  }
  if (style === 'glass') {
    out.push(<Bx key="mv" s={[0.5, ih, 0.4]} p={[0, 0, 0]} m={m} />)
    out.push(<Bx key="mh" s={[iw, 0.5, 0.4]} p={[0, ih * 0.18, 0]} m={m} />)
  }
  return <>{out}</>
}

function Front({ cx, cy, z, fw, fh, kind, style, m, hm, handle, hinge, vpos, ajar, depth, basic }) {
  // hinge: -1 = hinged on the left edge, +1 = right edge
  const openSide = -hinge
  const content = (
    <>
      <FrontPanel fw={fw} fh={fh} style={kind === 'drawer' && style === 'glass' ? 'shaker' : style} m={m} basic={basic} />
      <Handle type={handle} hm={hm} fw={fw} fh={fh} kind={kind} side={openSide} vpos={vpos} />
    </>
  )
  if (kind === 'drawer') {
    const pull = ajar ? Math.min(11, depth * 0.5) : 0
    return (
      <group position={[cx, cy, z + pull]}>
        {content}
        {ajar && <Bx s={[fw - 1.5, fh - 1.5, depth * 0.8]} p={[0, -0.3, -depth * 0.4 - 0.4]} m={M({ color: '#d8c7a6', rough: 0.8, basic })} />}
      </group>
    )
  }
  const ang = ajar ? hinge * (Math.PI * 0.58) : 0
  return (
    <group position={[cx + hinge * (fw / 2), cy, z]} rotation={[0, ang, 0]}>
      <group position={[-hinge * (fw / 2), 0, 0]}>{content}</group>
    </group>
  )
}

/** Splits the cabinet face into rows of drawer/door fronts. Returns [{x,y,w,h,kind,hinge,vpos}] */
export function frontLayout(it) {
  const p = it.props
  const { w, h } = it
  const isWall = it.mount === 'wall' || p.sub === 'wall'
  const toe = isWall ? 0 : 4
  if (p.open || p.sub === 'blind') return { toe, fronts: [], niche: null }
  const G = 0.14
  const y0 = toe, y1 = h
  const H = y1 - y0
  const rows = [] // {a, b, kind}
  let niche = null
  const drawers = Math.max(0, Math.min(6, p.drawers | 0))
  const doors = Math.max(0, Math.min(4, p.doors | 0))
  if (p.sub === 'tall') {
    const dh = Math.min(11.5, (H * 0.5) / Math.max(1, drawers))
    const dz = drawers * dh
    const tiers = Math.max(1, Math.min(3, p.tiers | 0 || 1))
    if (doors > 0) {
      const dH = H - dz
      const splits = tiers === 1 ? [1] : tiers === 2 ? [0.42, 0.58] : [0.3, 0.4, 0.3]
      let top = y1
      for (const f of splits) { rows.push({ a: top - dH * f, b: top, kind: 'door', vpos: 'mid' }); top -= dH * f }
    }
    for (let i = 0; i < drawers; i++) rows.push({ a: y0 + (drawers - 1 - i) * dh, b: y0 + (drawers - i) * dh, kind: 'drawer' })
  } else if (p.sub === 'appliance') {
    // An open hole for a microwave; drawers fill the space below it, doors the space above it.
    niche = nicheRange(it)
    const below = niche.a - y0, above = y1 - niche.b
    if (below > 1) {
      const n = Math.max(1, drawers)
      const dh = below / n
      for (let i = 0; i < n; i++) rows.push({ a: y0 + i * dh, b: y0 + (i + 1) * dh, kind: 'drawer' })
    }
    if (above > 1) rows.push({ a: niche.b, b: y1, kind: doors > 0 ? 'door' : 'drawer', vpos: isWall ? 'bottom' : 'mid' })
  } else if (doors > 0) {
    const nd = p.sub === 'sink' ? (H > 26 ? 1 : 0) : drawers
    const dh = Math.min(6.5, (H * 0.45) / Math.max(1, nd))
    for (let i = 0; i < nd; i++) rows.push({ a: y1 - (i + 1) * dh, b: y1 - i * dh, kind: 'drawer', fake: p.sub === 'sink' })
    rows.push({ a: y0, b: y1 - nd * dh, kind: 'door', vpos: isWall ? 'bottom' : 'top' })
  } else if (drawers > 0) {
    // graduated drawers: top one shallower
    const weights = Array.from({ length: drawers }, (_, i) => (i === 0 && drawers > 2 ? 0.7 : 1))
    const tot = weights.reduce((a, b) => a + b, 0)
    let top = y1
    for (const wt of weights) { const hh = (H * wt) / tot; rows.push({ a: top - hh, b: top, kind: 'drawer' }); top -= hh }
  }
  const fronts = []
  for (const r of rows) {
    const cols = r.kind === 'door' ? doors : 1
    const cw = w / cols
    for (let c = 0; c < cols; c++) {
      let hinge
      if (cols === 1) hinge = p.hinge === 'right' ? 1 : -1
      else hinge = c < cols / 2 ? -1 : 1
      fronts.push({ x: -w / 2 + cw * (c + 0.5), y: (r.a + r.b) / 2, w: cw - G * 2, h: r.b - r.a - G * 2, kind: r.kind, hinge, vpos: r.vpos, fake: r.fake })
    }
  }
  return { toe, fronts, niche }
}

export function Cabinet({ it, ct, basic }) {
  const p = it.props
  const { w, d, h } = it
  const T = 0.75
  const sheen = byId(SHEENS, p.sheen).rough
  const frontFin = fin(CABINET_FINISHES, p.color)
  const bodyFin = fin(CABINET_FINISHES, p.bodyColor ?? p.color)
  const fm = M(finishSpec(frontFin, { rough: sheen, w: 24, h: 30, basic }))
  const bm = M(finishSpec(bodyFin, { rough: Math.max(sheen, 0.5), w: 24, h: 30, basic }))
  const im = M({ color: bodyFin.wood ? bodyFin.color : '#ebe6da', rough: 0.8, basic })
  const hm = metalM(p.handleFinish, basic)
  const { toe, fronts, niche } = useMemo(() => frontLayout(it), [it.w, it.h, it.mount, p.sub, p.doors, p.drawers, p.tiers, p.open, p.hinge, p.nicheH, p.nicheY])
  const bh = h - toe
  const yc = toe + bh / 2
  const withTop = hasCountertop(it)
  const island = p.sub === 'island'
  const showInside = p.open || p.ajar || p.style === 'glass' || niche
  const parts = []
  // carcass
  parts.push(<Bx key="sl" s={[T, bh, d]} p={[-(w - T) / 2, yc, 0]} m={bm} />)
  parts.push(<Bx key="sr" s={[T, bh, d]} p={[(w - T) / 2, yc, 0]} m={bm} />)
  parts.push(<Bx key="bt" s={[w - 2 * T, T, d]} p={[0, toe + T / 2, 0]} m={bm} />)
  parts.push(<Bx key="tp" s={[w - 2 * T, T, d]} p={[0, h - T / 2, 0]} m={bm} />)
  parts.push(<Bx key="bk" s={[w - 2 * T, bh, 0.4]} p={[0, yc, -d / 2 + 0.2]} m={showInside ? im : bm} />)
  if (toe) parts.push(<Bx key="tk" s={[w, toe, d - 3]} p={[0, toe / 2, -1.5]} m={M({ color: '#2a2a2b', rough: 0.9, basic })} />)
  if (!showInside && fronts.length === 0 && p.sub === 'blind') parts.push(<Bx key="fill" s={[w - 2 * T, bh, T]} p={[0, yc, d / 2 - T / 2]} m={fm} />)
  if (showInside) {
    const n = Math.max(0, Math.min(8, p.shelves | 0))
    const top = niche ? niche.a : h
    if (niche) parts.push(<Bx key="ns" s={[w - 2 * T, T, d - 0.5]} p={[0, niche.a, 0]} m={bm} />)
    if (niche && niche.b < h - T) {
      // the hole's ceiling, and a dark box behind the doors above it so they don't look see-through
      parts.push(<Bx key="nt" s={[w - 2 * T, T, d - 0.5]} p={[0, niche.b, 0]} m={bm} />)
      parts.push(<Bx key="nc" s={[w - 2 * T - 0.1, h - niche.b - 2 * T, d - 1]} p={[0, (niche.b + h) / 2, -0.3]} m={M({ color: '#1c1c1c', rough: 1, basic })} shadow={false} />)
    }
    if (p.interior === 'carousel') {
      for (let i = 0; i < 2; i++) parts.push(<Cy key={'c' + i} rad={Math.min(w, d) / 2 - 2} h={0.6} p={[0, toe + 3 + i * (bh / 2), 0]} m={im} />)
    } else if (p.interior === 'pullout') {
      for (let i = 0; i < 3; i++) parts.push(<Bx key={'po' + i} s={[w - 3, 2.5, d - 3]} p={[0, toe + 3 + (i * (bh - 6)) / 3, p.ajar ? d * 0.45 : 0]} m={metalM('chrome', basic)} />)
    } else if (p.interior !== 'empty') {
      for (let i = 1; i <= n; i++) parts.push(<Bx key={'sh' + i} s={[w - 2 * T, T, d - 1.2]} p={[0, toe + ((top - toe) * i) / (n + 1), -0.4]} m={p.open ? bm : im} />)
      if (p.interior === 'dividers') parts.push(<Bx key="dv" s={[T * 0.6, top - toe - 2 * T, d - 2]} p={[0, toe + (top - toe) / 2, 0]} m={im} />)
    }
  } else if (fronts.length) {
    // closed box filler so the inside is not see-through between reveals
    parts.push(<Bx key="core" s={[w - 2 * T - 0.1, bh - 2 * T, d - 1]} p={[0, yc, -0.3]} m={M({ color: '#1c1c1c', rough: 1, basic })} shadow={false} />)
  }
  // sink basin + faucet
  let sink = null
  if (p.sub === 'sink' && withTop) {
    const bw = Math.min(w - 9, p.basin === 'double' ? 30 : 24), bd = Math.min(16, d - 8), bz = 0.5
    sink = { bw, bd, bz }
    const sm = metalM('nickel', basic)
    const fm2 = metalM(p.faucetFinish || 'nickel', basic)
    const depth = 8
    const yb = h + ct.thickness
    parts.push(
      <group key="sink">
        <Bx s={[bw, 0.3, bd]} p={[0, yb - depth, bz]} m={sm} />
        <Bx s={[0.3, depth, bd]} p={[-bw / 2 + 0.15, yb - depth / 2, bz]} m={sm} />
        <Bx s={[0.3, depth, bd]} p={[bw / 2 - 0.15, yb - depth / 2, bz]} m={sm} />
        <Bx s={[bw, depth, 0.3]} p={[0, yb - depth / 2, bz - bd / 2 + 0.15]} m={sm} />
        <Bx s={[bw, depth, 0.3]} p={[0, yb - depth / 2, bz + bd / 2 - 0.15]} m={sm} />
        {p.basin === 'double' && <Bx s={[0.4, depth - 1.5, bd]} p={[0, yb - depth / 2 - 0.75, bz]} m={sm} />}
        <Cy rad={1.1} h={0.15} p={[p.basin === 'double' ? -bw / 4 : 0, yb - depth + 0.25, bz]} m={DARK(basic)} />
        {/* faucet */}
        <Cy rad={0.75} h={2} p={[0, yb + 1, bz - bd / 2 - 2]} m={fm2} />
        <Cy rad={0.42} h={9} p={[0, yb + 6, bz - bd / 2 - 2]} m={fm2} />
        <mesh geometry={TORUS_HALF} scale={[5, 5, 12]} position={[0, yb + 10.4, bz - bd / 2 + 0.5]} rotation={[0, Math.PI / 2, 0]} material={fm2} castShadow />
        <Cy rad={0.42} h={2} p={[0, yb + 9.6, bz - bd / 2 + 3]} m={fm2} />
        <Bx s={[0.4, 0.4, 3]} p={[2.2, yb + 2.2, bz - bd / 2 - 1.2]} m={fm2} />
      </group>
    )
  }
  return (
    <group>
      {parts}
      {fronts.map((f, i) => (
        <Front key={i} cx={f.x} cy={f.y} z={d / 2 + 0.375} fw={f.w} fh={f.h} kind={f.kind} style={p.style} m={fm} hm={hm}
          handle={f.fake ? 'none' : p.handle} hinge={f.hinge} vpos={f.vpos} ajar={p.ajar && !f.fake} depth={d} basic={basic} />
      ))}
      {withTop && (
        <Countertop w={w} d={d} y={h} ct={ct} basic={basic} front={island ? 1 : 1.25} back={island ? p.overhang || 0 : 0} sink={sink} material={p.topMaterial} />
      )}
    </group>
  )
}

export function Shelf({ it, basic }) {
  const m = M(finishSpec(fin(CABINET_FINISHES, it.props.color), { rough: 0.6, w: it.w, h: it.d, basic }))
  if (it.props.cups == null) return <Bx s={[it.w, it.h, it.d]} p={[0, it.h / 2, 0]} m={m} />
  // Cup shelf: a thick board with a low back rail and a row of mugs standing on it.
  const { w, d, h } = it
  const t = 1.25
  const n = Math.max(0, Math.min(Math.floor(it.props.cups), Math.floor((w - 1) / 4.6)))
  const rad = 1.55, mh = Math.min(3.8, h - t)
  const cupM = M({ color: it.props.cupColor || '#f4f1ea', rough: 0.35, basic })
  const gap = n ? (w - 2) / n : 0
  return (
    <group>
      <Bx s={[w, t, d]} p={[0, t / 2, 0]} m={m} />
      <Bx s={[w, Math.min(2.5, h - t), 0.75]} p={[0, t + Math.min(2.5, h - t) / 2, -d / 2 + 0.375]} m={m} />
      {Array.from({ length: n }, (_, i) => (
        <group key={i} position={[-w / 2 + 1 + gap * (i + 0.5), t, 0.6]}>
          <Cy rad={rad} h={mh} p={[0, mh / 2, 0]} m={cupM} />
          <Bx s={[0.9, mh * 0.55, 0.4]} p={[rad + 0.35, mh * 0.5, 0]} m={cupM} />
        </group>
      ))}
    </group>
  )
}

export function CounterSlab({ it, ct, basic }) {
  const c2 = { ...ct, thickness: it.h }
  const bm = metalM('black', basic)
  return (
    <group>
      <Countertop w={it.w} d={it.d} y={0} ct={c2} basic={basic} front={0} material={it.props.material} />
      {it.props.brackets && [-0.35, 0.35].map((f) => (
        <group key={f} position={[f * it.w, 0, -it.d / 2]}>
          <Bx s={[1, 1, it.d * 0.75]} p={[0, -0.5, it.d * 0.375]} m={bm} />
          <Bx s={[1, it.d * 0.6, 1]} p={[0, -it.d * 0.3, 0.5]} m={bm} />
        </group>
      ))}
    </group>
  )
}

// ---------- Appliances ----------
function BarH({ len, hm, p }) {
  return (
    <group position={p}>
      <Cy rad={0.42} h={len} p={[0, 0, 1.6]} r={[0, 0, Math.PI / 2]} m={hm} />
      <Bx s={[0.6, 0.6, 1.6]} p={[-len * 0.42, 0, 0.8]} m={hm} />
      <Bx s={[0.6, 0.6, 1.6]} p={[len * 0.42, 0, 0.8]} m={hm} />
    </group>
  )
}
function BarV({ len, hm, p }) {
  return (
    <group position={p}>
      <Cy rad={0.42} h={len} p={[0, 0, 1.6]} m={hm} />
      <Bx s={[0.6, 0.6, 1.6]} p={[0, -len * 0.42, 0.8]} m={hm} />
      <Bx s={[0.6, 0.6, 1.6]} p={[0, len * 0.42, 0.8]} m={hm} />
    </group>
  )
}

export function Fridge({ it, basic }) {
  const { w, d, h } = it
  const m = applM(it.props.finish, basic)
  const hm = it.props.finish === 'white' || it.props.finish === 'cream' ? metalM('chrome', basic) : m
  const side = M({ color: '#2b2c2e', rough: 0.6, metal: 0.3, basic })
  const dd = 2.2, bodyD = d - dd, g = 0.2
  const zf = d / 2 - dd / 2
  const lay = it.props.layout
  const doors = []
  if (lay === 'french') {
    const fz = h * 0.36, uh = h - fz - 1
    doors.push(<Bx key="l" s={[w / 2 - g, uh, dd]} p={[-w / 4, fz + uh / 2 + 0.5, zf]} m={m} />)
    doors.push(<Bx key="r" s={[w / 2 - g, uh, dd]} p={[w / 4, fz + uh / 2 + 0.5, zf]} m={m} />)
    doors.push(<Bx key="f" s={[w, fz - 1.2, dd]} p={[0, fz / 2 + 0.8, zf]} m={m} />)
    doors.push(<BarV key="hl" len={uh * 0.55} hm={hm} p={[-1.6, fz + uh * 0.42, d / 2]} />)
    doors.push(<BarV key="hr" len={uh * 0.55} hm={hm} p={[1.6, fz + uh * 0.42, d / 2]} />)
    doors.push(<BarH key="hf" len={w * 0.72} hm={hm} p={[0, fz - 3.2, d / 2]} />)
  } else if (lay === 'sidebyside') {
    doors.push(<Bx key="l" s={[w * 0.42 - g, h - 1.5, dd]} p={[-w * 0.29, h / 2 + 0.3, zf]} m={m} />)
    doors.push(<Bx key="r" s={[w * 0.58 - g, h - 1.5, dd]} p={[w * 0.21, h / 2 + 0.3, zf]} m={m} />)
    doors.push(<BarV key="hl" len={h * 0.45} hm={hm} p={[-w * 0.08 - 1.6, h * 0.55, d / 2]} />)
    doors.push(<BarV key="hr" len={h * 0.45} hm={hm} p={[-w * 0.08 + 1.6, h * 0.55, d / 2]} />)
  } else {
    const fz = h * 0.7
    doors.push(<Bx key="t" s={[w, h - fz - 1, dd]} p={[0, fz + (h - fz) / 2, zf]} m={m} />)
    doors.push(<Bx key="b" s={[w, fz - 1.4, dd]} p={[0, fz / 2 + 0.6, zf]} m={m} />)
    doors.push(<BarV key="h1" len={(h - fz) * 0.55} hm={hm} p={[-w / 2 + 2.2, fz + (h - fz) * 0.42, d / 2]} />)
    doors.push(<BarV key="h2" len={fz * 0.35} hm={hm} p={[-w / 2 + 2.2, fz * 0.72, d / 2]} />)
  }
  return (
    <group>
      <Bx s={[w - 0.3, h - 1.2, bodyD]} p={[0, h / 2 + 0.6, -dd / 2]} m={side} />
      <Bx s={[w - 2, 1.2, bodyD - 2]} p={[0, 0.6, -dd / 2]} m={DARK(basic)} />
      {doors}
    </group>
  )
}

export function Range({ it, basic }) {
  const { w, d, h } = it
  const m = applM(it.props.finish, basic)
  const gl = GLASS_DARK(basic)
  const gas = it.props.fuel === 'gas'
  const topY = h
  const burners = w >= 34 ? [[-0.32, -0.2], [0.32, -0.2], [-0.32, 0.22], [0.32, 0.22], [0, 0]] : [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.22], [0.24, 0.22]]
  return (
    <group>
      <Bx s={[w, h - 4.5, d - 1.5]} p={[0, (h - 4.5) / 2 + 3.5, -0.75]} m={m} />
      <Bx s={[w - 1, 3.5, d - 4]} p={[0, 1.75, -1.5]} m={DARK(basic)} />
      {/* cooktop */}
      <Bx s={[w, 1, d]} p={[0, topY - 0.5, 0]} m={gas ? m : gl} />
      {burners.map(([fx, fz], i) => gas ? (
        <group key={i} position={[fx * w, topY, fz * d - 1]}>
          <Cy rad={2.2} h={0.5} p={[0, 0.25, 0]} m={DARK(basic)} />
          <Bx s={[7.5, 0.5, 0.6]} p={[0, 0.9, 0]} m={DARK(basic)} />
          <Bx s={[0.6, 0.5, 7.5]} p={[0, 0.9, 0]} m={DARK(basic)} />
        </group>
      ) : (
        <mesh key={i} geometry={RING} scale={[i % 2 ? 6.5 : 8.5, i % 2 ? 6.5 : 8.5, 0.5]} position={[fx * w, topY + 0.02, fz * d - 1]} rotation={[Math.PI / 2, 0, 0]} material={M({ color: '#4a2222', rough: 0.4, basic })} />
      ))}
      {/* back guard with controls */}
      <Bx s={[w, 5.5, 2.2]} p={[0, topY + 2.75, -d / 2 + 1.1]} m={m} />
      <Bx s={[w * 0.34, 2.6, 0.2]} p={[0, topY + 3, -d / 2 + 2.25]} m={gl} />
      {[-0.4, -0.28, 0.28, 0.4].map((f) => <Cy key={f} rad={0.85} h={0.9} p={[f * w, topY + 3, -d / 2 + 2.6]} r={[Math.PI / 2, 0, 0]} m={M({ color: '#d8d9da', metal: 0.8, rough: 0.3, basic })} />)}
      {/* oven door */}
      <Bx s={[w - 0.6, h - 13.5, 1.5]} p={[0, (h - 13.5) / 2 + 9, d / 2 - 0.75]} m={m} />
      <Bx s={[w * 0.66, (h - 13.5) * 0.48, 0.2]} p={[0, (h - 13.5) / 2 + 8.5, d / 2 + 0.05]} m={gl} />
      <BarH len={w * 0.8} hm={m} p={[0, h - 6.4, d / 2]} />
      {/* storage drawer */}
      <Bx s={[w - 0.6, 5, 1.5]} p={[0, 6, d / 2 - 0.75]} m={m} />
    </group>
  )
}

export function Dishwasher({ it, ct, basic }) {
  const { w, d, h } = it
  const m = applM(it.props.finish, basic)
  return (
    <group>
      <Bx s={[w - 0.5, h - 4, d - 2]} p={[0, (h - 4) / 2 + 4, -1]} m={M({ color: '#2a2b2d', rough: 0.6, basic })} />
      <Bx s={[w - 0.5, 4, d - 4]} p={[0, 2, -2]} m={DARK(basic)} />
      <Bx s={[w - 0.4, h - 9.5, 1.6]} p={[0, (h - 9.5) / 2 + 4.3, d / 2 - 0.8]} m={m} />
      <Bx s={[w - 0.4, 4.6, 1.6]} p={[0, h - 2.6, d / 2 - 0.8]} m={m} />
      <Bx s={[w * 0.3, 1.2, 0.15]} p={[0, h - 2.5, d / 2 + 0.03]} m={GLASS_DARK(basic)} />
      <Bx s={[w * 0.5, 0.9, 0.9]} p={[0, h - 5.6, d / 2 + 0.3]} m={DARK(basic)} />
      {it.props.countertop && <Countertop w={w} d={d} y={h} ct={ct} basic={basic} front={1.25} />}
    </group>
  )
}

export function Hood({ it, basic }) {
  const { w, d, h } = it
  const m = applM(it.props.finish, basic)
  const canopy = Math.min(9, h * 0.35)
  const chimW = Math.min(12, w * 0.4)
  return (
    <group>
      <Bx s={[w, 2, d]} p={[0, 1, 0]} m={m} />
      <mesh geometry={CONE4} scale={[w * 1.0, canopy, d * 1.0]} position={[0, 2 + canopy / 2, 0]} rotation={[0, Math.PI / 4, 0]} material={m} castShadow />
      <Bx s={[chimW, h - canopy - 2, chimW * 0.85]} p={[0, 2 + canopy + (h - canopy - 2) / 2, -d / 2 + chimW * 0.425]} m={m} />
      <Bx s={[w * 0.3, 0.7, 0.2]} p={[0, 1, d / 2 + 0.02]} m={GLASS_DARK(basic)} />
    </group>
  )
}

export function Microwave({ it, basic }) {
  const { w, d, h } = it
  const m = applM(it.props.finish, basic)
  return (
    <group>
      <Bx s={[w, h, d - 0.6]} p={[0, h / 2, -0.3]} m={m} />
      <Bx s={[w * 0.72, h - 1.2, 0.6]} p={[-w * 0.13, h / 2, d / 2 - 0.3]} m={GLASS_DARK(basic)} />
      <Bx s={[w * 0.24, h - 1.2, 0.6]} p={[w * 0.37, h / 2, d / 2 - 0.3]} m={M({ color: '#18181a', rough: 0.4, basic })} />
      <Bx s={[w * 0.14, 1, 0.1]} p={[w * 0.37, h * 0.8, d / 2 + 0.02]} m={M({ color: '#7fe1ff', emissive: '#7fe1ff', emissiveIntensity: 0.6, basic })} />
    </group>
  )
}

export function SmallAppliance({ it, basic }) {
  const { w, d, h } = it
  const m = applM(it.props.finish, basic)
  const dark = DARK(basic)
  const glass = M({ color: '#cfe3ea', rough: 0.05, opacity: 0.35, basic })
  switch (it.props.model) {
    case 'toaster':
      return (<group><Bx s={[w, h * 0.92, d]} p={[0, h * 0.46 + 0.4, 0]} m={m} /><Bx s={[w * 0.7, 0.2, d * 0.2]} p={[0, h + 0.3, -d * 0.18]} m={dark} /><Bx s={[w * 0.7, 0.2, d * 0.2]} p={[0, h + 0.3, d * 0.18]} m={dark} /><Bx s={[0.6, 1.2, 1.2]} p={[w / 2 + 0.3, h * 0.6, 0]} m={dark} /></group>)
    case 'kettle':
      return (<group><Cy rad={w * 0.42} h={h * 0.8} p={[0, h * 0.4, 0]} m={m} /><Cy rad={w * 0.3} h={h * 0.12} p={[0, h * 0.86, 0]} m={dark} /><Bx s={[0.8, h * 0.6, 0.8]} p={[w * 0.5, h * 0.45, 0]} m={dark} /><Bx s={[w * 0.2, 0.8, 0.8]} p={[w * 0.42, h * 0.74, 0]} m={dark} /></group>)
    case 'coffee':
      return (<group><Bx s={[w, h * 0.12, d]} p={[0, h * 0.06, 0]} m={m} /><Bx s={[w, h, d * 0.38]} p={[0, h / 2, -d * 0.31]} m={m} /><Bx s={[w, h * 0.22, d]} p={[0, h * 0.89, 0]} m={m} /><Cy rad={w * 0.32} h={h * 0.42} p={[0, h * 0.34, d * 0.14]} m={glass} shadow={false} /></group>)
    case 'espresso': {
      // Body with a water tank at the back, a group head with portafilter, drip tray and a cup warmer on top.
      const chrome = metalM('chrome', basic)
      const cup = M({ color: '#f4f1ea', rough: 0.35, basic })
      return (
        <group>
          <Bx s={[w, h * 0.92, d * 0.55]} p={[0, h * 0.46, -d * 0.225]} m={m} />
          <Bx s={[w, h * 0.12, d]} p={[0, h * 0.06, 0]} m={m} />
          <Bx s={[w * 0.8, 0.4, d * 0.42]} p={[0, h * 0.12 + 0.2, d * 0.27]} m={chrome} />
          <Bx s={[w, h * 0.2, d * 0.85]} p={[0, h * 0.82, -d * 0.075]} m={m} />
          <Bx s={[w * 0.9, 0.3, d * 0.5]} p={[0, h * 0.92 + 0.15, -d * 0.2]} m={chrome} />
          <Cy rad={1.6} h={1.6} p={[0, h * 0.68, d * 0.2]} m={chrome} />
          <Bx s={[0.7, 0.7, 4.5]} p={[0, h * 0.64, d * 0.2 + 2.5]} m={dark} />
          <Cy rad={1.3} h={2.4} p={[0, h * 0.12 + 1.6, d * 0.2]} m={cup} />
          <Cy rad={0.25} h={h * 0.35} p={[w * 0.4, h * 0.55, d * 0.25]} r={[0.25, 0, 0]} m={chrome} />
          {[-0.28, 0, 0.28].map((f) => <Cy key={f} rad={0.6} h={0.3} p={[f * w, h * 0.82, d * 0.37 + 0.15]} r={[Math.PI / 2, 0, 0]} m={dark} />)}
          {[-0.25, 0.25].map((f) => <Cy key={'c' + f} rad={1.1} h={1.8} p={[f * w, h + 1.1, -d * 0.2]} m={cup} />)}
        </group>
      )
    }
    case 'airfryer':
      return (
        <group>
          <mesh geometry={CYL} scale={[w, h * 0.92, d]} position={[0, h * 0.46, 0]} material={m} castShadow />
          <mesh geometry={CYL} scale={[w * 0.85, 0.6, d * 0.85]} position={[0, h * 0.95, 0]} material={dark} />
          <Bx s={[w * 0.5, h * 0.42, 1.2]} p={[0, h * 0.3, d / 2]} m={dark} />
          <Bx s={[w * 0.2, 1, 2.2]} p={[0, h * 0.3, d / 2 + 1.4]} m={dark} />
          <Bx s={[w * 0.35, h * 0.12, 0.3]} p={[0, h * 0.72, d * 0.45]} m={M({ color: '#7fe1ff', emissive: '#7fe1ff', emissiveIntensity: 0.4, basic })} />
        </group>
      )
    case 'toasteroven':
      return (
        <group>
          <Bx s={[w, h - 1, d]} p={[0, h / 2 + 0.5, 0]} m={m} />
          <Bx s={[w * 0.68, h * 0.62, 0.4]} p={[-w * 0.12, h * 0.52, d / 2 + 0.1]} m={GLASS_DARK(basic)} />
          <Bx s={[w * 0.6, 0.6, 0.8]} p={[-w * 0.12, h * 0.9, d / 2 + 0.5]} m={dark} />
          {[0.7, 0.5, 0.3].map((f) => <Cy key={f} rad={0.8} h={0.6} p={[w * 0.36, h * f, d / 2 + 0.3]} r={[Math.PI / 2, 0, 0]} m={dark} />)}
          {[-1, 1].map((sx) => <Bx key={sx} s={[1, 1, 1]} p={[sx * (w / 2 - 1.5), 0.5, 0]} m={dark} />)}
        </group>
      )
    case 'ricecooker':
      return (
        <group>
          <mesh geometry={CYL} scale={[w, h * 0.75, d]} position={[0, h * 0.375, 0]} material={m} castShadow />
          <Sp s={[w * 0.98, h * 0.45, d * 0.98]} p={[0, h * 0.75, 0]} m={m} />
          <Bx s={[w * 0.3, h * 0.2, 0.8]} p={[0, h * 0.4, d / 2]} m={dark} />
          <Bx s={[w * 0.4, 0.8, 1.5]} p={[0, h * 0.98, -d * 0.1]} m={dark} />
        </group>
      )
    case 'blender':
      return (<group><Bx s={[w, h * 0.3, d]} p={[0, h * 0.15, 0]} m={m} /><Cy rad={w * 0.36} h={h * 0.6} p={[0, h * 0.6, 0]} m={glass} shadow={false} /><Cy rad={w * 0.38} h={h * 0.07} p={[0, h * 0.94, 0]} m={dark} /></group>)
    case 'mixer':
      return (<group><Bx s={[w * 0.8, h * 0.1, d]} p={[0, h * 0.05, 0]} m={m} /><Bx s={[w * 0.4, h * 0.7, d * 0.25]} p={[0, h * 0.4, -d * 0.36]} m={m} /><Bx s={[w * 0.6, h * 0.3, d * 0.9]} p={[0, h * 0.85, -d * 0.02]} m={m} /><mesh geometry={HEMI} scale={[w * 0.95, h * 0.75, w * 0.95]} position={[0, h * 0.48, d * 0.18]} material={metalM('chrome', basic)} castShadow /></group>)
    default:
      return <Bx s={[w, h, d]} p={[0, h / 2, 0]} m={m} />
  }
}

// ---------- Furniture ----------
export function Table({ it, basic }) {
  const { w, d, h } = it
  const p = it.props
  const topFin = fin(WOODS, p.top)
  const tt = topFin.glass ? 0.6 : 1.5
  const tm = M(finishSpec(topFin, { rough: 0.45, w, h: d, basic }))
  const topSpec = finishSpec(topFin, { rough: 0.45, w, h: d, basic })
  if (topFin.wood) { topSpec.tex = { kind: 'wood', a: topFin.wood[0], b: topFin.wood[1], rx: Math.max(0.4, w / 44), ry: Math.max(0.4, d / 44) } }
  const topM = topFin.wood ? M(topSpec) : tm
  const bm = M(finishSpec(fin(WOODS, p.base), { rough: 0.5, w: 4, h: 30, basic }))
  const round = p.shape === 'round'
  const lh = h - tt
  const parts = []
  if (round) parts.push(<Cy key="top" rad={Math.min(w, d) / 2} h={tt} p={[0, h - tt / 2, 0]} m={topM} />)
  else {
    parts.push(<Bx key="top" s={[w, tt, d]} p={[0, h - tt / 2, 0]} m={topM} />)
    if (p.extendable && p.extended) {
      const sm = M({ color: '#000', opacity: 0.25, basic })
      parts.push(<Bx key="s1" s={[0.12, 0.05, d]} p={[-p.leaf / 2, h + 0.01, 0]} m={sm} shadow={false} />)
      parts.push(<Bx key="s2" s={[0.12, 0.05, d]} p={[p.leaf / 2, h + 0.01, 0]} m={sm} shadow={false} />)
    }
  }
  const legs = p.legs
  if (legs === 'pedestal') {
    const r = Math.min(w, d)
    parts.push(<Cy key="col" rad={Math.max(2, r * 0.06)} h={lh - 1.5} p={[0, (lh - 1.5) / 2 + 1.5, 0]} m={bm} />)
    parts.push(<Cy key="ft" rad={r * 0.27} h={1.5} p={[0, 0.75, 0]} m={bm} />)
    parts.push(<Cy key="pl" rad={r * 0.2} h={0.8} p={[0, lh - 0.4, 0]} m={bm} />)
    if (!round && w > d * 1.5) {
      parts.length = 1
      for (const sx of [-1, 1]) {
        parts.push(<Cy key={'c' + sx} rad={2.2} h={lh - 1.5} p={[sx * w * 0.27, (lh - 1.5) / 2 + 1.5, 0]} m={bm} />)
        parts.push(<Cy key={'f' + sx} rad={d * 0.3} h={1.5} p={[sx * w * 0.27, 0.75, 0]} m={bm} />)
      }
    }
  } else if (legs === 'trestle') {
    for (const sx of [-1, 1]) {
      parts.push(<Bx key={'tl' + sx} s={[2, lh, 3]} p={[sx * (w / 2 - 6), lh / 2, 0]} m={bm} />)
      parts.push(<Bx key={'tf' + sx} s={[2.4, 2, d * 0.8]} p={[sx * (w / 2 - 6), 1, 0]} m={bm} />)
      parts.push(<Bx key={'tt' + sx} s={[2.4, 2, d * 0.7]} p={[sx * (w / 2 - 6), lh - 1, 0]} m={bm} />)
    }
    parts.push(<Bx key="st" s={[w - 12, 3, 1.4]} p={[0, lh * 0.35, 0]} m={bm} />)
  } else {
    const inset = round ? Math.min(w, d) * 0.3 : 0
    const lx = round ? inset : w / 2 - 2.2, lz = round ? inset : d / 2 - 2.2
    const turned = legs === 'turned'
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const pos = [sx * lx, 0, sz * lz]
      if (turned) {
        parts.push(
          <group key={`${sx}${sz}`} position={pos}>
            <Bx s={[3, 5, 3]} p={[0, lh - 2.5, 0]} m={bm} />
            <Cy rad={1.5} h={lh - 9} p={[0, (lh - 9) / 2 + 4, 0]} m={bm} />
            <Sp rad={1.9} p={[0, lh - 7, 0]} m={bm} />
            <Sp rad={1.7} p={[0, 5, 0]} m={bm} />
            <Cy rad={1.1} h={4} p={[0, 2, 0]} m={bm} />
          </group>
        )
      } else parts.push(<Bx key={`${sx}${sz}`} s={[2.2, lh, 2.2]} p={[pos[0], lh / 2, pos[2]]} m={bm} />)
    }
    if (!round) {
      parts.push(<Bx key="a1" s={[w - 5, 3.5, 0.9]} p={[0, lh - 1.75, d / 2 - 2.2]} m={bm} />)
      parts.push(<Bx key="a2" s={[w - 5, 3.5, 0.9]} p={[0, lh - 1.75, -d / 2 + 2.2]} m={bm} />)
      parts.push(<Bx key="a3" s={[0.9, 3.5, d - 5]} p={[w / 2 - 2.2, lh - 1.75, 0]} m={bm} />)
      parts.push(<Bx key="a4" s={[0.9, 3.5, d - 5]} p={[-w / 2 + 2.2, lh - 1.75, 0]} m={bm} />)
    }
  }
  return <group>{parts}</group>
}

export function Chair({ it, basic }) {
  const { w, d, h } = it
  const p = it.props
  const fm = M(finishSpec(fin(WOODS, p.frame), { rough: 0.5, w: 4, h: 20, basic }))
  const seatFin = fin(WOODS, p.seat || p.frame)
  const sm = M(finishSpec(seatFin, { rough: 0.5, w, h: d, basic }))
  const fab = M({ color: fin(FABRICS, p.fabric || 'linen').color, rough: 0.95, basic })
  const style = p.style
  if (style === 'stool') {
    const sh = h
    return (
      <group>
        <Cy rad={Math.min(w, d) / 2} h={1.4} p={[0, sh - 0.7, 0]} m={sm} />
        {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz], i) => <Cy key={i} rad={0.6} h={sh - 1.4} p={[sx * w * 0.32, (sh - 1.4) / 2, sz * d * 0.32]} r={[sz * -0.07, 0, sx * 0.07]} m={fm} />)}
        <mesh geometry={RING} scale={[w * 0.66, d * 0.66, 3]} position={[0, sh * 0.35, 0]} rotation={[Math.PI / 2, 0, 0]} material={fm} castShadow />
      </group>
    )
  }
  if (style === 'bench') {
    return (
      <group>
        <Bx s={[w, 1.6, d]} p={[0, h - 0.8, 0]} m={sm} />
        {[-1, 1].map((sx) => <Bx key={sx} s={[1.8, h - 1.6, d - 2]} p={[sx * (w / 2 - 4), (h - 1.6) / 2, 0]} m={fm} />)}
        <Bx s={[w - 8, 2.4, 1.2]} p={[0, h * 0.4, 0]} m={fm} />
      </group>
    )
  }
  if (style === 'banquette') {
    const sh = 18
    return (
      <group>
        <Bx s={[w, sh - 4, d]} p={[0, (sh - 4) / 2, 0]} m={fm} />
        <Bx s={[w - 0.5, 4, d - 3.5]} p={[0, sh - 2, 1.75]} m={fab} />
        <Bx s={[w, h, 2]} p={[0, h / 2, -d / 2 + 1]} m={fm} />
        <Bx s={[w - 0.5, h - sh - 2, 2.5]} p={[0, sh + (h - sh - 2) / 2 + 0.5, -d / 2 + 3.2]} r={[-0.06, 0, 0]} m={fab} />
      </group>
    )
  }
  if (style === 'barback') {
    // Counter stool (seat at ~25") with a low curved back.
    const seatY = Math.min(26, h - 8)
    return (
      <group>
        <Bx s={[w, 1.4, d * 0.9]} p={[0, seatY - 0.7, d * 0.04]} m={sm} />
        {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz], i) => <Cy key={i} rad={0.55} h={seatY - 1.4} p={[sx * w * 0.38, (seatY - 1.4) / 2, sz * d * 0.36]} r={[sz * -0.05, 0, sx * 0.05]} m={fm} />)}
        <mesh geometry={RING} scale={[w * 0.78, d * 0.74, 3]} position={[0, seatY * 0.33, 0]} rotation={[Math.PI / 2, 0, 0]} material={fm} castShadow />
        {[-1, 1].map((sx) => <Bx key={sx} s={[0.9, h - seatY, 0.9]} p={[sx * (w / 2 - 1.2), seatY + (h - seatY) / 2, -d / 2 + 1.2]} m={fm} />)}
        <Bx s={[w - 1, (h - seatY) * 0.45, 1]} p={[0, h - (h - seatY) * 0.25, -d / 2 + 1.2]} m={sm} />
      </group>
    )
  }
  if (style === 'tulip') {
    // One central stem on a round foot, a moulded shell seat with a cushion.
    const seatY = Math.min(18, h * 0.55)
    return (
      <group>
        <mesh geometry={CYL} scale={[w * 0.8, 0.8, w * 0.8]} position={[0, 0.4, 0]} material={fm} castShadow receiveShadow />
        <Cy rad={1.1} h={seatY - 2} p={[0, (seatY - 2) / 2 + 0.8, 0]} m={fm} />
        <mesh geometry={CYL} scale={[w, 2, d * 0.92]} position={[0, seatY - 0.5, 0]} material={fm} castShadow />
        <mesh geometry={CYL} scale={[w * 0.88, 1.6, d * 0.8]} position={[0, seatY + 1.1, 0.4]} material={fab} castShadow />
        <Bx s={[w * 0.9, h - seatY, 1.4]} p={[0, seatY + (h - seatY) / 2, -d / 2 + 1.6]} r={[-0.12, 0, 0]} m={fm} />
      </group>
    )
  }
  const sh = Math.min(18, h * 0.55) // seat height
  const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  if (style === 'cane') {
    // Wooden frame with a woven rattan panel in the back.
    const rattan = M({ color: '#cfae78', rough: 0.9, basic, tex: { kind: 'rug', a: '#d6b781', b: '#9c7a45', rx: 2, ry: 2 } })
    const bh = (h - sh) * 0.62
    return (
      <group>
        <Bx s={[w, 1.4, d * 0.9]} p={[0, sh - 0.7, d * 0.04]} m={sm} />
        {legs.map(([sx, sz], i) => <Bx key={i} s={[1.3, sz < 0 ? h : sh - 1.4, 1.3]} p={[sx * (w / 2 - 0.9), (sz < 0 ? h : sh - 1.4) / 2, sz * (d / 2 - 1.2)]} m={fm} />)}
        <Bx s={[w - 2.6, 1.4, 1.1]} p={[0, h - 0.7, -d / 2 + 1.2]} m={fm} />
        <Bx s={[w - 2.6, bh, 0.5]} p={[0, h - 1.4 - bh / 2, -d / 2 + 1.2]} m={rattan} />
        <Bx s={[w - 2.6, 1.1, 0.9]} p={[0, h - 1.4 - bh - 0.5, -d / 2 + 1.2]} m={fm} />
      </group>
    )
  }
  if (style === 'windsor') {
    const n = 7
    return (
      <group>
        <Bx s={[w, 1.4, d * 0.92]} p={[0, sh - 0.7, d * 0.03]} m={sm} />
        {legs.map(([sx, sz], i) => <Cy key={i} rad={0.7} h={sh - 1.2} p={[sx * w * 0.36, (sh - 1.2) / 2, sz * d * 0.34]} r={[sz * -0.09, 0, sx * 0.09]} m={fm} />)}
        <Cy rad={0.4} h={w * 0.7} p={[0, sh * 0.42, d * 0.3]} r={[0, 0, Math.PI / 2]} m={fm} />
        <Cy rad={0.4} h={w * 0.7} p={[0, sh * 0.42, -d * 0.3]} r={[0, 0, Math.PI / 2]} m={fm} />
        {/* hoop back */}
        <group position={[0, sh, -d * 0.4]} rotation={[-0.14, 0, 0]}>
          <mesh geometry={TORUS_HALF} scale={[w * 0.9, (h - sh) * 1.96, 22]} material={fm} castShadow />
          {Array.from({ length: n }, (_, i) => {
            const fx = (i + 0.5) / n - 0.5
            const hh = (h - sh) * 0.98 * Math.sqrt(Math.max(0.05, 1 - (fx * 2) ** 2))
            return <Bx key={i} s={[i === 3 ? 2.6 : 0.8, hh, 0.5]} p={[fx * w * 0.9, hh / 2, 0]} m={fm} />
          })}
        </group>
      </group>
    )
  }
  if (style === 'upholstered') {
    return (
      <group>
        <Bx s={[w, 4, d * 0.9]} p={[0, sh - 2, d * 0.04]} m={fab} />
        {legs.map(([sx, sz], i) => <Bx key={i} s={[1.4, sh - 4, 1.4]} p={[sx * (w / 2 - 1.4), (sh - 4) / 2, sz * (d / 2 - 1.8)]} m={fm} />)}
        <Bx s={[w, h - sh + 1, 3]} p={[0, sh + (h - sh) / 2 - 0.5, -d / 2 + 1.8]} r={[-0.1, 0, 0]} m={fab} />
      </group>
    )
  }
  // modern
  return (
    <group>
      <Bx s={[w, 1.3, d * 0.9]} p={[0, sh - 0.65, d * 0.04]} m={sm} />
      {legs.map(([sx, sz], i) => <Bx key={i} s={[1.3, sz < 0 ? h : sh - 1.3, 1.3]} p={[sx * (w / 2 - 0.9), (sz < 0 ? h : sh - 1.3) / 2, sz * (d / 2 - 1.2)]} m={fm} />)}
      <Bx s={[w - 2.6, (h - sh) * 0.42, 0.9]} p={[0, h - (h - sh) * 0.24, -d / 2 + 1.2]} m={sm} />
      <Bx s={[w - 2.6, 1.4, 0.9]} p={[0, sh + (h - sh) * 0.28, -d / 2 + 1.2]} m={fm} />
    </group>
  )
}

// ---------- Lighting ----------
export function LightFixture({ it, basic, lighting, shadows }) {
  const { w, d, h } = it
  const p = it.props
  const fmm = metalM(p.finish === 'white' ? '#f2f2f0' : p.finish, basic)
  const on = p.on && lighting.fixtures
  const col = kelvin(p.temp || lighting.temp || 3000)
  const bulb = M({ color: on ? '#fff6e2' : '#d9d6cf', emissive: on ? col : '#000000', emissiveIntensity: on ? 2.2 : 0, rough: 0.4, basic })
  const power = (p.power ?? 1) * (lighting.fixturePower ?? 1)
  // The fixture hangs from y = h (ceiling) down to y = 0.
  const parts = []
  let lightY = 2
  const model = p.model
  if (model === 'drum') {
    const sh = Math.min(9, h * 0.45)
    const mesh = M({ color: '#2a2a2b', rough: 0.7, metal: 0.4, opacity: 0.55, side: 'double', basic })
    parts.push(<Cy key="rod" rad={0.3} h={h - sh} p={[0, sh + (h - sh) / 2, 0]} m={fmm} />)
    parts.push(<Cy key="can" rad={2.6} h={0.8} p={[0, h - 0.4, 0]} m={fmm} />)
    parts.push(<Cy key="shade" rad={w / 2} h={sh} p={[0, sh / 2, 0]} m={mesh} open shadow={false} />)
    parts.push(<mesh key="r1" geometry={RING} scale={[w, w, 3]} position={[0, sh, 0]} rotation={[Math.PI / 2, 0, 0]} material={fmm} />)
    parts.push(<mesh key="r2" geometry={RING} scale={[w, w, 3]} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={fmm} />)
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; parts.push(<Sp key={'b' + i} rad={1.5} p={[Math.cos(a) * w * 0.2, sh * 0.5, Math.sin(a) * w * 0.2]} m={bulb} />) }
    lightY = sh * 0.4
  } else if (model === 'glass') {
    const sh = Math.min(8, h * 0.4)
    parts.push(<Cy key="cord" rad={0.12} h={h - sh} p={[0, sh + (h - sh) / 2, 0]} m={fmm} />)
    parts.push(<Cy key="can" rad={2.2} h={0.6} p={[0, h - 0.3, 0]} m={fmm} />)
    parts.push(<Cy key="cap" rad={w * 0.3} h={1.6} p={[0, sh - 0.8, 0]} m={fmm} />)
    parts.push(<Cy key="jar" rad={w / 2} h={sh - 1.6} p={[0, (sh - 1.6) / 2, 0]} m={M({ color: '#f1d9a8', rough: 0.08, opacity: 0.35, basic })} shadow={false} />)
    parts.push(<Sp key="b" rad={1.3} p={[0, sh * 0.45, 0]} m={bulb} />)
    lightY = sh * 0.4
  } else if (model === 'dome') {
    const sh = Math.min(w * 0.55, h * 0.4)
    parts.push(<Cy key="cord" rad={0.15} h={h - sh} p={[0, sh + (h - sh) / 2, 0]} m={fmm} />)
    parts.push(<Cy key="can" rad={2.4} h={0.6} p={[0, h - 0.3, 0]} m={fmm} />)
    parts.push(<mesh key="dome" geometry={DOME} scale={[w, sh * 2, w]} position={[0, 0, 0]} material={M({ ...{ color: fin(METALS, p.finish).color, metal: 0.8, rough: 0.35 }, side: 'double', basic })} castShadow />)
    parts.push(<Sp key="b" rad={1.6} p={[0, sh * 0.25, 0]} m={bulb} />)
    lightY = -1
  } else if (model === 'linear') {
    parts.push(<Cy key="c1" rad={0.12} h={h - 2} p={[-w * 0.35, 2 + (h - 2) / 2, 0]} m={fmm} />)
    parts.push(<Cy key="c2" rad={0.12} h={h - 2} p={[w * 0.35, 2 + (h - 2) / 2, 0]} m={fmm} />)
    parts.push(<Bx key="bar" s={[w, 2, d]} p={[0, 1, 0]} m={fmm} />)
    parts.push(<Bx key="glow" s={[w - 1, 0.2, d - 1]} p={[0, -0.05, 0]} m={bulb} shadow={false} />)
    lightY = -1.5
  } else if (model === 'flush') {
    parts.push(<Cy key="base" rad={w / 2} h={1} p={[0, h - 0.5, 0]} m={fmm} />)
    parts.push(<mesh key="gl" geometry={HEMI} scale={[w * 0.92, (h - 1) * 2, w * 0.92]} position={[0, h - 1, 0]} material={bulb} />)
    lightY = -1.5
  } else {
    parts.push(<Cy key="trim" rad={w / 2} h={h} p={[0, h / 2, 0]} m={fmm} />)
    parts.push(<Cy key="lens" rad={w * 0.38} h={0.2} p={[0, -0.05, 0]} m={bulb} shadow={false} />)
    lightY = -1.5
  }
  return (
    <group>
      {parts}
      {on && !basic && (
        <pointLight position={[0, lightY, 0]} color={col} intensity={power * 9} distance={7} decay={1.6} castShadow={shadows} shadow-mapSize={[1024, 1024]} shadow-bias={-0.002} shadow-normalBias={0.03} />
      )}
      {on && basic && <pointLight position={[0, lightY, 0]} color={col} intensity={power * 6} distance={7} decay={1.6} />}
    </group>
  )
}

// ---------- Storage & decor ----------
export function Storage({ it, basic }) {
  const { w, d, h } = it
  const p = it.props
  const cm = M(finishSpec(fin(CABINET_FINISHES, p.color), { rough: 0.6, w, h, basic }))
  if (p.model === 'slats') {
    const n = Math.max(2, Math.round(w / 3.2))
    return (
      <group>
        <Bx s={[w, 2, d]} p={[0, 1, 0]} m={cm} />
        <Bx s={[w, 2, d]} p={[0, h - 1, 0]} m={cm} />
        {Array.from({ length: n }, (_, i) => <Bx key={i} s={[1.5, h - 4, d * 0.7]} p={[-w / 2 + 0.75 + (i * (w - 1.5)) / (n - 1), h / 2, 0]} m={cm} />)}
      </group>
    )
  }
  if (p.model === 'cubes') {
    // Cube storage shelf: thick outer frame, thin dividers, open at the front and back panel.
    const g = cubeGrid(it)
    const T = g.T, t = g.t
    const parts = [
      <Bx key="top" s={[w, T, d]} p={[0, h - T / 2, 0]} m={cm} />,
      <Bx key="bot" s={[w, T, d]} p={[0, T / 2, 0]} m={cm} />,
      <Bx key="l" s={[T, h - 2 * T, d]} p={[-w / 2 + T / 2, h / 2, 0]} m={cm} />,
      <Bx key="r" s={[T, h - 2 * T, d]} p={[w / 2 - T / 2, h / 2, 0]} m={cm} />,
      <Bx key="bk" s={[w - 2 * T, h - 2 * T, 0.3]} p={[0, h / 2, -d / 2 + 0.15]} m={cm} />,
    ]
    for (let c = 1; c < g.cols; c++) parts.push(<Bx key={'v' + c} s={[t, h - 2 * T, d - 0.3]} p={[-w / 2 + T + c * (g.cw + t) - t / 2, h / 2, 0.15]} m={cm} />)
    for (let k = 1; k < g.rows; k++) parts.push(<Bx key={'s' + k} s={[w - 2 * T, t, d - 0.3]} p={[0, g.floors[k] - t / 2, 0.15]} m={cm} />)
    return <group>{parts}</group>
  }
  if (p.model === 'shelving') {
    const fmm = metalM(p.frame || 'black', basic)
    const n = Math.max(2, p.shelves | 0)
    return (
      <group>
        {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz], i) => <Bx key={i} s={[1, h, 1]} p={[sx * (w / 2 - 0.5), h / 2, sz * (d / 2 - 0.5)]} m={fmm} />)}
        {Array.from({ length: n + 1 }, (_, i) => <Bx key={'s' + i} s={[w - 0.4, 1, d - 0.4]} p={[0, 3 + (i * (h - 4)) / n, 0]} m={cm} />)}
      </group>
    )
  }
  if (p.model === 'cart') {
    const tm = woodM(p.top || 'honey', basic, w, d)
    return (
      <group>
        {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz], i) => (
          <group key={i}>
            <Bx s={[1.4, h - 4.5, 1.4]} p={[sx * (w / 2 - 1.2), (h - 4.5) / 2 + 3, sz * (d / 2 - 1.2)]} m={cm} />
            <Cy rad={1.5} h={1} p={[sx * (w / 2 - 1.2), 1.5, sz * (d / 2 - 1.2)]} r={[0, 0, Math.PI / 2]} m={DARK(basic)} />
          </group>
        ))}
        <Bx s={[w - 2, 0.8, d - 2]} p={[0, 8, 0]} m={cm} />
        <Bx s={[w - 2, 0.8, d - 2]} p={[0, h * 0.55, 0]} m={cm} />
        <Bx s={[w, 1.5, d]} p={[0, h - 0.75, 0]} m={tm} />
      </group>
    )
  }
  if (p.model === 'dresser' || p.model === 'wardrobe') {
    const hm = metalM('black', basic)
    const tmw = woodM(p.top || 'oak', basic, w, d)
    const n = p.model === 'dresser' ? Math.max(2, Math.round((h - 4) / 9)) : 0
    return (
      <group>
        <Bx s={[w, h - 3, d]} p={[0, (h - 3) / 2 + 3, 0]} m={cm} />
        <Bx s={[w - 2, 3, d - 2]} p={[0, 1.5, -1]} m={DARK(basic)} />
        {p.model === 'dresser' && <Bx s={[w + 0.6, 1.2, d + 0.6]} p={[0, h + 0.6 - 1.2, 0]} m={tmw} />}
        {p.model === 'dresser' && Array.from({ length: n }, (_, i) => {
          const fh = (h - 5) / n
          return (
            <group key={i} position={[0, 3.5 + fh * (i + 0.5), d / 2 + 0.3]}>
              <Bx s={[w - 1, fh - 0.5, 0.6]} m={cm} />
              <Bx s={[Math.min(8, w * 0.2), 0.6, 0.6]} p={[0, 0, 0.5]} m={hm} />
            </group>
          )
        })}
        {p.model === 'wardrobe' && [-1, 1].map((sx) => (
          <group key={sx} position={[sx * w / 4, (h - 3) / 2 + 3, d / 2 + 0.3]}>
            <Bx s={[w / 2 - 0.5, h - 4, 0.6]} m={cm} />
            <Bx s={[0.6, 10, 0.6]} p={[-sx * (w / 4 - 2), 0, 0.5]} m={hm} />
          </group>
        ))}
      </group>
    )
  }
  // buffet
  const tm = woodM(p.top || 'walnut', basic, w, d)
  const hm = metalM('black', basic)
  const nd = Math.max(2, Math.round(w / 20))
  return (
    <group>
      <Bx s={[w, h - 5.5, d]} p={[0, (h - 5.5) / 2 + 4, 0]} m={cm} />
      {[-1, 1].map((sx) => <Bx key={sx} s={[w * 0.04, 4, d * 0.8]} p={[sx * w * 0.42, 2, 0]} m={cm} />)}
      <Bx s={[w + 1, 1.5, d + 1]} p={[0, h - 0.75, 0]} m={tm} />
      {Array.from({ length: nd }, (_, i) => {
        const fw = w / nd
        return (
          <group key={i} position={[-w / 2 + fw * (i + 0.5), (h - 5.5) / 2 + 4, d / 2 + 0.3]}>
            <Bx s={[fw - 0.4, h - 6.2, 0.6]} m={cm} />
            <Bx s={[0.4, 5, 0.6]} p={[(i % 2 ? -1 : 1) * (fw / 2 - 1.6), 4, 0.5]} m={hm} />
          </group>
        )
      })}
    </group>
  )
}

const shade = (hex, f) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString()
/** Woven basket: cube, rectangular or round, with handle holes, an optional fabric liner, lid and contents. */
export function Basket({ it, basic }) {
  const { w, d, h } = it
  const p = it.props
  const col = p.color?.startsWith?.('#') ? p.color : '#c79a5b'
  const dk = shade(col, 0.55)
  const strands = p.weave === 'chunky' ? 9 : 5 // inches per texture repeat: chunky = thicker strands
  const wm = (a, b) => M({ color: col, rough: 0.95, basic, side: 'double', tex: { kind: 'weave', a: col, b: dk, rx: Math.max(0.5, a / strands), ry: Math.max(0.5, b / strands) } })
  const rim = M({ color: shade(col, 0.8), rough: 0.9, basic })
  const hole = M({ color: '#17120d', rough: 1, basic })
  const liner = M({ color: p.linerColor || '#f1ede4', rough: 1, basic })
  const t = 0.55
  const parts = []
  const fillH = h * 0.85
  if (p.shape === 'round') {
    const r = Math.min(w, d) / 2
    parts.push(<Cy key="wall" rad={r} h={h} p={[0, h / 2, 0]} m={wm(Math.PI * w, h)} open />)
    parts.push(<Cy key="btm" rad={r - 0.2} h={t} p={[0, t / 2, 0]} m={wm(w, d)} />)
    parts.push(<mesh key="rim" geometry={RING} scale={[w, w, 10]} position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]} material={rim} castShadow />)
    if (p.handles !== 'none') for (const s of [-1, 1]) parts.push(<mesh key={'hd' + s} geometry={TORUS_HALF} scale={[4, 4, 14]} position={[s * r, h - 0.5, 0]} rotation={[0, Math.PI / 2, 0]} material={rim} castShadow />)
    if (p.liner) parts.push(<Cy key="ln" rad={r + 0.15} h={3} p={[0, h - 1.2, 0]} m={liner} />)
  } else {
    parts.push(<Bx key="f" s={[w, h, t]} p={[0, h / 2, d / 2 - t / 2]} m={wm(w, h)} />)
    parts.push(<Bx key="b" s={[w, h, t]} p={[0, h / 2, -d / 2 + t / 2]} m={wm(w, h)} />)
    parts.push(<Bx key="l" s={[t, h, d - 2 * t]} p={[-w / 2 + t / 2, h / 2, 0]} m={wm(d, h)} />)
    parts.push(<Bx key="r" s={[t, h, d - 2 * t]} p={[w / 2 - t / 2, h / 2, 0]} m={wm(d, h)} />)
    parts.push(<Bx key="btm" s={[w - 2 * t, t, d - 2 * t]} p={[0, t / 2, 0]} m={wm(w, d)} />)
    // rolled rim around the top
    parts.push(<Bx key="r1" s={[w + 0.2, 0.9, t + 0.3]} p={[0, h - 0.45, d / 2 - t / 2]} m={rim} />)
    parts.push(<Bx key="r2" s={[w + 0.2, 0.9, t + 0.3]} p={[0, h - 0.45, -d / 2 + t / 2]} m={rim} />)
    parts.push(<Bx key="r3" s={[t + 0.3, 0.9, d]} p={[-w / 2 + t / 2, h - 0.45, 0]} m={rim} />)
    parts.push(<Bx key="r4" s={[t + 0.3, 0.9, d]} p={[w / 2 - t / 2, h - 0.45, 0]} m={rim} />)
    // handle holes (dark slots) on the front and back, or on the two sides
    const hw = Math.min(4, (p.handles === 'sides' ? d : w) * 0.32), hy = h - Math.min(2.6, h * 0.22)
    if (p.handles === 'sides') for (const s of [-1, 1]) parts.push(<Bx key={'h' + s} s={[t + 0.12, 1.3, hw]} p={[s * (w / 2 - t / 2), hy, 0]} m={hole} shadow={false} />)
    else if (p.handles !== 'none') for (const s of [-1, 1]) parts.push(<Bx key={'h' + s} s={[hw, 1.3, t + 0.12]} p={[0, hy, s * (d / 2 - t / 2)]} m={hole} shadow={false} />)
    // fabric liner folded over the top edge
    if (p.liner) parts.push(<Bx key="ln" s={[w + 0.4, Math.min(3, h * 0.25), d + 0.4]} p={[0, h - Math.min(3, h * 0.25) / 2 + 0.2, 0]} m={liner} />)
  }
  if (p.lid) {
    parts.push(p.shape === 'round'
      ? <Cy key="lid" rad={Math.min(w, d) / 2 + 0.3} h={1} p={[0, h + 0.5, 0]} m={wm(w, d)} />
      : <Bx key="lid" s={[w + 0.5, 1, d + 0.5]} p={[0, h + 0.5, 0]} m={wm(w, d)} />)
    parts.push(<Bx key="knob" s={[3, 0.8, 1]} p={[0, h + 1.3, 0]} m={rim} />)
  } else if (p.fill === 'blanket') {
    const fab = M({ color: p.fillColor || '#d8cfbf', rough: 1, basic })
    parts.push(<Sp key="fb1" s={[w * 0.85, h * 0.5, d * 0.75]} p={[0, fillH, 0]} m={fab} />)
    parts.push(<Sp key="fb2" s={[w * 0.5, h * 0.35, d * 0.5]} p={[w * 0.15, fillH + h * 0.12, -d * 0.1]} m={fab} />)
  } else if (p.fill === 'toys') {
    ;[['#d9573c', -0.2, 0.1], ['#3f6a7c', 0.18, -0.12], ['#e3c27a', 0.05, 0.2], ['#7d8c6a', -0.1, -0.2]].forEach(([c, fx, fz], i) =>
      parts.push(<Sp key={'t' + i} rad={Math.min(w, d) * 0.2} p={[fx * w, fillH - 1 + (i % 2) * 1.5, fz * d]} m={M({ color: c, rough: 0.6, basic })} />))
  }
  return <group>{parts}</group>
}

export function Rug({ it, basic }) {
  const m = M({ color: it.props.color, rough: 1, basic, tex: { kind: 'rug', a: it.props.color, b: it.props.accent || '#555', rx: 1, ry: 1 } })
  return <mesh geometry={BOX} scale={[it.w, it.h, it.d]} position={[0, it.h / 2, 0]} material={m} receiveShadow />
}

export function Decor({ it, basic }) {
  const { w, d, h } = it
  const p = it.props
  const cm = M({ color: p.color?.startsWith?.('#') ? p.color : fin(CABINET_FINISHES, p.color || 'oak').color, rough: 0.6, basic })
  const green = M({ color: '#4f7a48', rough: 0.8, basic })
  switch (p.model) {
    case 'plant': {
      const ph = Math.min(h * 0.3, w * 0.9)
      const leaves = [[0, 0.72, 0, 0.9], [-0.22, 0.6, 0.12, 0.6], [0.24, 0.62, -0.1, 0.62], [0.05, 0.86, 0.14, 0.55], [-0.1, 0.5, -0.2, 0.5]]
      return (
        <group>
          <Cy rad={w * 0.3} h={ph} p={[0, ph / 2, 0]} m={cm} />
          <Cy rad={0.5} h={h * 0.4} p={[0, ph + h * 0.2, 0]} m={M({ color: '#5a4630', rough: 0.9, basic })} />
          {leaves.map(([x, y, z, s], i) => <Sp key={i} s={[w * s, (h - ph) * s * 0.75, w * s]} p={[x * w, ph + (h - ph) * (y - 0.15), z * w]} m={i % 2 ? green : M({ color: '#63935a', rough: 0.8, basic })} />)}
        </group>
      )
    }
    case 'bowl':
      return (
        <group>
          <mesh geometry={HEMI} scale={[w, h * 1.6, d]} position={[0, h * 0.8, 0]} material={M({ color: p.color, rough: 0.4, side: 'double', basic })} castShadow />
          {[['#e8c53a', -0.15, 0.05], ['#e8c53a', 0.02, -0.12], ['#6f8f3a', 0.18, 0.08], ['#d9822b', -0.02, 0.16], ['#b8322a', 0.12, -0.14]].map(([c, x, z], i) => (
            <Sp key={i} rad={w * 0.14} p={[x * w, h * 0.62, z * d]} m={M({ color: c, rough: 0.5, basic })} />
          ))}
        </group>
      )
    case 'vase':
      return (
        <group>
          <Cy rad={w * 0.45} h={h * 0.5} p={[0, h * 0.25, 0]} m={cm} />
          <Cy rad={w * 0.25} h={h * 0.12} p={[0, h * 0.55, 0]} m={cm} />
          {[-0.3, 0, 0.3].map((a, i) => <Cy key={i} rad={0.18} h={h * 0.45} p={[a * 2, h * 0.78, 0]} r={[0, 0, -a * 0.6]} m={green} />)}
          {[-0.3, 0, 0.3].map((a, i) => <Sp key={'f' + i} rad={1.1} p={[a * 6, h * 0.98, 0]} m={M({ color: ['#e8b7c0', '#f1e3c0', '#d98a9b'][i], rough: 0.7, basic })} />)}
        </group>
      )
    case 'knifeblock':
      return (
        <group>
          <Bx s={[w, h * 0.75, d * 0.7]} p={[0, h * 0.38, 0]} r={[-0.3, 0, 0]} m={M(finishSpec(fin(CABINET_FINISHES, p.color), { rough: 0.6, w, h, basic }))} />
          {[-0.25, 0, 0.25].map((f) => <Bx key={f} s={[0.5, h * 0.3, 1.2]} p={[f * w, h * 0.82, d * 0.2]} r={[-0.3, 0, 0]} m={DARK(basic)} />)}
        </group>
      )
    case 'board':
      return <Bx s={[w, h, d]} p={[0, h / 2, 0]} m={M(finishSpec(fin(CABINET_FINISHES, p.color), { rough: 0.6, w, h: d, basic }))} />
    case 'towel':
      return (<group><Cy rad={w * 0.5} h={0.6} p={[0, 0.3, 0]} m={metalM('nickel', basic)} /><Cy rad={0.3} h={h} p={[0, h / 2, 0]} m={metalM('nickel', basic)} /><Cy rad={w * 0.42} h={h * 0.82} p={[0, h * 0.46, 0]} m={M({ color: '#f5f4f0', rough: 1, basic })} /></group>)
    case 'towel-wall': {
      // Horizontal roll held by two brackets that come off the wall (back of the item is at -d/2).
      const mm = metalM(p.finish || 'nickel', basic)
      const roll = Math.min(h, d) * 0.45
      return (
        <group>
          {[-1, 1].map((s) => <Bx key={s} s={[0.4, h * 0.9, d * 0.9]} p={[s * (w / 2 - 0.2), h / 2, 0]} m={mm} />)}
          <Cy rad={0.35} h={w - 0.6} p={[0, h / 2, d * 0.05]} r={[0, 0, Math.PI / 2]} m={mm} />
          <Cy rad={roll} h={w - 1.4} p={[0, h / 2, d * 0.05]} r={[0, 0, Math.PI / 2]} m={M({ color: '#f5f4f0', rough: 1, basic })} />
        </group>
      )
    }
    case 'rack':
      return (<group><Bx s={[w, 0.6, d]} p={[0, 0.3, 0]} m={M({ color: '#55585b', rough: 0.7, basic })} />{Array.from({ length: 7 }, (_, i) => <Bx key={i} s={[0.25, h, d * 0.9]} p={[-w * 0.4 + (i * w * 0.8) / 6, h / 2, 0]} m={metalM(p.finish || 'nickel', basic)} />)}</group>)
    case 'crock':
      return (<group><Cy rad={w * 0.45} h={h * 0.55} p={[0, h * 0.275, 0]} m={cm} />{[-0.25, 0.05, 0.3].map((a, i) => <Cy key={i} rad={0.3} h={h * 0.6} p={[a * w * 0.6, h * 0.7, (i - 1) * 0.6]} r={[0, 0, -a * 0.5]} m={M({ color: ['#a97f4d', '#2a2a2b', '#c9a06c'][i], rough: 0.6, basic })} />)}</group>)
    case 'trash':
      return (<group><Bx s={[w, h - 2, d]} p={[0, (h - 2) / 2, 0]} m={applM(p.finish || 'stainless', basic)} /><Bx s={[w + 0.3, 2, d + 0.3]} p={[0, h - 1, 0]} m={DARK(basic)} /><Bx s={[w * 0.5, 1, 2]} p={[0, 0.7, d / 2 + 0.8]} m={DARK(basic)} /></group>)
    case 'frame':
      return (<group><Bx s={[w, h, d * 0.6]} p={[0, h / 2, -d * 0.2]} m={cm} /><Bx s={[w - 3, h - 3, 0.2]} p={[0, h / 2, d * 0.12]} m={M({ color: '#f1ede4', rough: 0.9, basic })} /><Bx s={[w * 0.5, h * 0.45, 0.1]} p={[0, h * 0.52, d * 0.2]} m={M({ color: p.art || '#c98f5a', rough: 0.9, basic })} /><Cy rad={Math.min(w, h) * 0.12} h={0.1} p={[w * 0.08, h * 0.6, d * 0.26]} r={[Math.PI / 2, 0, 0]} m={M({ color: '#3f6a7c', rough: 0.9, basic })} /></group>)
    case 'clock':
      return (<group position={[0, h / 2, 0]}><Cy rad={w / 2} h={d * 0.7} r={[Math.PI / 2, 0, 0]} m={cm} /><Cy rad={w / 2 - 0.8} h={0.1} p={[0, 0, d * 0.36]} r={[Math.PI / 2, 0, 0]} m={M({ color: '#f4f2ec', rough: 0.8, basic })} /><Bx s={[0.35, w * 0.3, 0.1]} p={[0, w * 0.13, d * 0.42]} m={DARK(basic)} /><Bx s={[w * 0.22, 0.35, 0.1]} p={[w * 0.1, 0, d * 0.42]} m={DARK(basic)} /></group>)
    case 'mirror':
      return (<group position={[0, h / 2, 0]}><Cy rad={w / 2} h={d * 0.6} r={[Math.PI / 2, 0, 0]} m={metalM('brass', basic)} /><Cy rad={w / 2 - 1} h={0.1} p={[0, 0, d * 0.32]} r={[Math.PI / 2, 0, 0]} m={M({ color: '#dfe6ea', metal: 1, rough: 0.03, basic })} /></group>)
    case 'winefridge': {
      const am = applM(p.finish || 'stainless', basic)
      return (
        <group>
          <Bx s={[w, h - 4, d - 1.5]} p={[0, (h - 4) / 2 + 4, -0.75]} m={am} />
          <Bx s={[w - 1, 4, d - 3]} p={[0, 2, -1.5]} m={DARK(basic)} />
          <Bx s={[w - 2, h - 9, 0.4]} p={[0, (h - 9) / 2 + 5.5, d / 2 - 1.2]} m={GLASS_DARK(basic)} />
          {Array.from({ length: 5 }, (_, i) => (
            <group key={i} position={[0, 7 + i * ((h - 13) / 4.5), d / 2 - 4]}>
              {[-0.3, 0, 0.3].map((f) => <Cy key={f} rad={1.4} h={3} p={[f * w, 0, 0]} r={[Math.PI / 2, 0, 0]} m={M({ color: ['#4a1d24', '#2f3a24', '#5a1f28'][Math.round(f * 3.4 + 1)] || '#4a1d24', rough: 0.2, basic })} />)}
            </group>
          ))}
          <Bx s={[0.8, h * 0.6, 0.8]} p={[w / 2 - 1.6, h * 0.55, d / 2]} m={metalM('nickel', basic)} />
        </group>
      )
    }
    case 'fireplace': {
      const stone = M(finishSpec(fin(CABINET_FINISHES, p.color || 'white'), { rough: 0.7, w, h, basic }))
      const ow = w * 0.55, oh = h * 0.55
      return (
        <group>
          <Bx s={[(w - ow) / 2, h - 3, d]} p={[-(w + ow) / 4, (h - 3) / 2, 0]} m={stone} />
          <Bx s={[(w - ow) / 2, h - 3, d]} p={[(w + ow) / 4, (h - 3) / 2, 0]} m={stone} />
          <Bx s={[ow, h - 3 - oh, d]} p={[0, oh + (h - 3 - oh) / 2, 0]} m={stone} />
          <Bx s={[w + 4, 3, d + 3]} p={[0, h - 1.5, 1.5]} m={woodM('walnut', basic, w, d)} />
          <Bx s={[ow, oh, 1]} p={[0, oh / 2, -d / 2 + 0.5]} m={DARK(basic)} />
          <Bx s={[w + 6, 1, 10]} p={[0, 0.5, d / 2 + 5]} m={M({ color: '#2b2c2e', rough: 0.6, basic })} />
          {[-0.2, 0.15].map((f) => <Cy key={f} rad={1.5} h={ow * 0.7} p={[f * 4, 2, f * 6]} r={[0, 0.3 + f, Math.PI / 2]} m={M({ color: '#5a3d28', rough: 0.9, basic })} />)}
          {p.on && <Sp s={[ow * 0.5, oh * 0.45, 4]} p={[0, oh * 0.32, 0]} m={M({ color: '#ffb347', emissive: '#ff8a1f', emissiveIntensity: 1.6, basic })} />}
          {p.on && !basic && <pointLight position={[0, oh * 0.4, d / 2 + 4]} color="#ff9a3c" intensity={4} distance={6} decay={1.6} />}
        </group>
      )
    }
    case 'curtain': {
      const cloth = M({ color: p.color?.startsWith?.('#') ? p.color : '#d8cfbf', rough: 0.95, basic, side: 'double' })
      const pw = w * 0.28, folds = 6
      return (
        <group>
          <Cy rad={0.5} h={w + 6} p={[0, h - 0.5, d * 0.2]} r={[0, 0, Math.PI / 2]} m={metalM(p.finish || 'brass', basic)} />
          {[-1, 1].map((sx) => (
            <group key={sx} position={[sx * (w / 2 - pw / 2), 0, 0]}>
              {Array.from({ length: folds }, (_, i) => <Cy key={i} rad={pw / folds * 0.62} h={h - 1.5} p={[-pw / 2 + (i + 0.5) * (pw / folds), (h - 1.5) / 2, (i % 2 ? 0.6 : -0.2) * d * 0.4]} m={cloth} />)}
            </group>
          ))}
        </group>
      )
    }
    case 'bookshelf': {
      const books = ['#8c3b2f', '#2f4a5e', '#d9c9a3', '#3e5446', '#c98f5a', '#1f1f20', '#a39486', '#6b2b33']
      const n = Math.max(3, Math.floor((w - 6) / 1.6))
      let x = -w / 2 + 2
      const items = []
      for (let i = 0; i < n && x < w * 0.25; i++) { const bw = 1 + (i * 7 % 5) * 0.25; const bh = h - 3.5 - (i * 5 % 4) * 0.6; items.push(<Bx key={i} s={[bw, bh, d * 0.7]} p={[x + bw / 2, 1.5 + bh / 2, 0]} m={M({ color: books[i % books.length], rough: 0.8, basic })} />); x += bw + 0.1 }
      return (
        <group>
          <Bx s={[w, 1.5, d]} p={[0, 0.75, 0]} m={cm} />
          {items}
          <Cy rad={2} h={4} p={[w * 0.32, 3.5, 0]} m={M({ color: '#e9e4d8', rough: 0.5, basic })} />
          <Sp s={[5, 4, 5]} p={[w * 0.32, 7, 0]} m={green} />
          <Bx s={[1, 6, d * 0.6]} p={[x + 1.8, 4.5, 0]} r={[0, 0, -0.25]} m={metalM('black', basic)} />
        </group>
      )
    }
    case 'canisters': {
      const mm = metalM(p.finish || 'brass', basic)
      const cc = M({ color: p.color?.startsWith?.('#') ? p.color : '#f4f1ea', rough: 0.35, basic })
      return (
        <group>
          {[[-w * 0.34, h], [0, h * 0.82], [w * 0.34, h * 0.65]].map(([x, ch], i) => (
            <group key={i} position={[x, 0, 0]}>
              <Cy rad={Math.min(d, w / 3) * 0.46} h={ch - 0.8} p={[0, (ch - 0.8) / 2, 0]} m={cc} />
              <Cy rad={Math.min(d, w / 3) * 0.47} h={0.8} p={[0, ch - 0.4, 0]} m={mm} />
            </group>
          ))}
        </group>
      )
    }
    case 'breadbox':
      return (
        <group>
          <Bx s={[w, h * 0.55, d]} p={[0, h * 0.275, 0]} m={M(finishSpec(fin(CABINET_FINISHES, p.color), { rough: 0.6, w, h, basic }))} />
          <mesh geometry={CYL} scale={[d, w, h * 0.9]} position={[0, h * 0.55, 0]} rotation={[0, 0, Math.PI / 2]} material={M(finishSpec(fin(CABINET_FINISHES, p.color), { rough: 0.6, w, h, basic }))} castShadow />
          <Bx s={[w * 0.3, 0.6, 0.6]} p={[0, h * 0.55, d / 2 + 0.2]} m={metalM('black', basic)} />
        </group>
      )
    case 'spicerack': {
      const jars = ['#a5462e', '#c9993b', '#5d6b3a', '#7a4b2a', '#d8b65c', '#3c2f25']
      const nj = Math.max(2, Math.floor(w / 2.4))
      return (
        <group>
          <Bx s={[w, h, 0.6]} p={[0, h / 2, -d / 2 + 0.3]} m={cm} />
          {[0.1, 0.55].map((fy, r) => (
            <group key={r}>
              <Bx s={[w, 0.6, d]} p={[0, h * fy, 0]} m={cm} />
              {Array.from({ length: nj }, (_, i) => <Cy key={i} rad={0.85} h={h * 0.34} p={[-w / 2 + 1.2 + i * ((w - 2.4) / (nj - 1)), h * fy + 0.3 + h * 0.17, 0.4]} m={M({ color: jars[(i + r) % jars.length], rough: 0.5, basic })} />)}
            </group>
          ))}
        </group>
      )
    }
    case 'platerack': {
      const pm = M({ color: p.plate || '#f4f1ea', rough: 0.3, basic })
      const n = Math.max(3, Math.floor((w - 2) / 2.2))
      return (
        <group>
          {[-1, 1].map((sx) => <Bx key={sx} s={[0.8, h, d]} p={[sx * (w / 2 - 0.4), h / 2, 0]} m={cm} />)}
          <Bx s={[w, 0.8, d]} p={[0, 0.4, 0]} m={cm} />
          <Bx s={[w, 0.8, d]} p={[0, h * 0.55, 0]} m={cm} />
          <Bx s={[w, 0.8, d]} p={[0, h - 0.4, 0]} m={cm} />
          {Array.from({ length: n }, (_, i) => <Cy key={i} rad={Math.min(h * 0.27, d * 0.95)} h={0.4} p={[-w / 2 + 1.6 + i * ((w - 3.2) / (n - 1)), Math.min(h * 0.27, d * 0.95) + 0.8, 0]} r={[0, 0, Math.PI / 2]} m={pm} />)}
          {Array.from({ length: 4 }, (_, i) => <Cy key={'c' + i} rad={1.5} h={3.2} p={[-w * 0.3 + i * w * 0.2, h * 0.55 + 2, 0]} m={M({ color: ['#3f6a7c', '#c9573c', '#f4f1ea', '#7d8c6a'][i], rough: 0.35, basic })} />)}
        </group>
      )
    }
    case 'knifestrip': {
      const nk = Math.max(3, Math.floor(w / 3))
      return (
        <group>
          <Bx s={[w, 1.6, d]} p={[0, h - 0.8, 0]} m={cm} />
          {Array.from({ length: nk }, (_, i) => {
            const x = -w / 2 + 1.5 + i * ((w - 3) / (nk - 1))
            return (<group key={i}><Bx s={[0.9, h * 0.3, 0.7]} p={[x, h - h * 0.15, d / 2 + 0.3]} m={DARK(basic)} /><Bx s={[1.1, h * 0.65, 0.15]} p={[x, h * 0.35, d / 2 + 0.3]} m={metalM('chrome', basic)} /></group>)
          })}
        </group>
      )
    }
    case 'books': {
      const cols = ['#8c3b2f', '#2f4a5e', '#d9c9a3', '#3e5446']
      return (
        <group>
          {cols.map((c, i) => <Bx key={i} s={[w * 0.2, h * (0.82 + (i % 2) * 0.15), d]} p={[-w * 0.36 + i * w * 0.22, h * (0.41 + (i % 2) * 0.075), 0]} m={M({ color: c, rough: 0.8, basic })} />)}
        </group>
      )
    }
    case 'soap':
      return (
        <group>
          <Cy rad={1.2} h={h * 0.75} p={[-w * 0.25, h * 0.375, 0]} m={cm} />
          <Cy rad={0.25} h={h * 0.25} p={[-w * 0.25, h * 0.87, 0]} m={metalM('black', basic)} />
          <Bx s={[w * 0.45, 0.4, d * 0.8]} p={[w * 0.22, 0.2, 0]} m={metalM('nickel', basic)} />
          <Bx s={[w * 0.4, 1.4, d * 0.6]} p={[w * 0.22, 1.1, 0]} m={M({ color: '#e3c27a', rough: 1, basic })} />
        </group>
      )
    case 'rail':
      return (<group><Cy rad={0.4} h={w} p={[0, h * 0.7, d * 0.6]} r={[0, 0, Math.PI / 2]} m={metalM(p.finish || 'black', basic)} />{Array.from({ length: 5 }, (_, i) => <Bx key={i} s={[0.3, h * 0.7, 0.3]} p={[-w * 0.4 + i * w * 0.2, h * 0.35, d * 0.6]} m={metalM(p.finish || 'black', basic)} />)}<Bx s={[1, 1, d * 0.6]} p={[-w * 0.45, h * 0.7, d * 0.3]} m={metalM(p.finish || 'black', basic)} /><Bx s={[1, 1, d * 0.6]} p={[w * 0.45, h * 0.7, d * 0.3]} m={metalM(p.finish || 'black', basic)} /></group>)
    default:
      return <Bx s={[w, h, d]} p={[0, h / 2, 0]} m={cm} />
  }
}

// ---------- Living, bedroom, bathroom, stairs ----------
const fabM = (id, basic) => M({ color: fin(FABRICS, id).color, rough: id === 'black' || id === 'tan' ? 0.45 : 0.95, basic })

export function Sofa({ it, basic }) {
  const { w, d, h } = it
  const p = it.props
  const fm = fabM(p.fabric, basic)
  const lm = woodM(p.legs || 'black', basic, 4, 4)
  const leg = 4, seatH = 17, backD = Math.min(9, d * 0.27), arm = p.arms ? Math.min(7, w * 0.14) : 0
  const n = Math.max(1, p.seats || 1)
  const cw = (w - arm * 2) / n
  return (
    <group>
      {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz], i) => <Bx key={i} s={[1.6, leg, 1.6]} p={[sx * (w / 2 - 2), leg / 2, sz * (d / 2 - 2)]} m={lm} />)}
      <Bx s={[w, seatH - leg - 4, d]} p={[0, leg + (seatH - leg - 4) / 2, 0]} m={fm} />
      {Array.from({ length: n }, (_, i) => <Bx key={'c' + i} s={[cw - 0.6, 4.5, d - backD - 0.8]} p={[-w / 2 + arm + cw * (i + 0.5), seatH - 2, backD / 2 + 0.4]} m={fm} />)}
      <Bx s={[w, h - leg, backD]} p={[0, leg + (h - leg) / 2, -d / 2 + backD / 2]} m={fm} />
      {Array.from({ length: n }, (_, i) => <Bx key={'b' + i} s={[cw - 1, (h - seatH) * 0.8, 4]} p={[-w / 2 + arm + cw * (i + 0.5), seatH + (h - seatH) * 0.42, -d / 2 + backD + 1.6]} r={[-0.12, 0, 0]} m={fm} />)}
      {arm > 0 && [-1, 1].map((sx) => <Bx key={sx} s={[arm, h * 0.72 - leg, d]} p={[sx * (w / 2 - arm / 2), leg + (h * 0.72 - leg) / 2, 0]} m={fm} />)}
    </group>
  )
}

export function Bed({ it, basic }) {
  const { w, d, h } = it
  const p = it.props
  const frame = woodM(p.frame || 'walnut', basic, w, d)
  const fm = fabM(p.fabric || 'linen', basic)
  const bed = M({ color: p.bedding || '#e9e6df', rough: 0.95, basic })
  const white = M({ color: '#f7f6f2', rough: 0.9, basic })
  const base = 12, mat = 10
  const pw = Math.min(26, (w - 6) / 2)
  return (
    <group>
      <Bx s={[w, base, d - 2]} p={[0, base / 2, 1]} m={frame} />
      <Bx s={[w - 1, mat, d - 3]} p={[0, base + mat / 2, 1.5]} m={white} />
      <Bx s={[w + 0.6, 2, d * 0.66]} p={[0, base + mat + 0.6, d / 2 - d * 0.33 + 0.4]} m={bed} />
      <Bx s={[w + 1, mat + 2, 1]} p={[0, base + mat / 2 + 0.6, d / 2 + 0.2]} m={bed} />
      {(w > 50 ? [-1, 1] : [0]).map((k) => <Bx key={k} s={[pw, 4.5, 13]} p={[k * (pw / 2 + 1.5), base + mat + 2.4, -d / 2 + 10]} r={[-0.25, 0, 0]} m={white} />)}
      <Bx s={[w + 2, h, 3]} p={[0, h / 2, -d / 2 + 1.5]} m={fm} />
    </group>
  )
}

export function BathFixture({ it, basic }) {
  const { w, d, h } = it
  const p = it.props
  const por = M({ color: '#f7f7f5', rough: 0.15, basic, env: 2 })
  const chrome = metalM('chrome', basic)
  if (p.model === 'toilet') {
    return (
      <group>
        <Bx s={[w * 0.95, h - 15, 7]} p={[0, 15 + (h - 15) / 2, -d / 2 + 3.5]} m={por} />
        <Cy rad={w * 0.28} h={14} p={[0, 7, 2]} m={por} />
        <mesh geometry={CYL} scale={[w, 2.5, d * 0.62]} position={[0, 15.25, 2.5]} material={por} castShadow receiveShadow />
        <Bx s={[2, 0.8, 0.8]} p={[w * 0.32, h - 3, -d / 2 + 7.4]} m={chrome} />
      </group>
    )
  }
  if (p.model === 'tub') {
    return (
      <group>
        <Bx s={[w, h, d]} p={[0, h / 2, 0]} m={por} />
        <Bx s={[w - 5, 0.4, d - 5]} p={[0, h + 0.05, 0]} m={M({ color: '#dfe6ea', rough: 0.05, metal: 0.2, basic })} />
        <Cy rad={0.7} h={6} p={[-w / 2 + 3, h + 3, 0]} m={chrome} />
      </group>
    )
  }
  if (p.model === 'shower') {
    const gl = M({ color: '#cfe3ea', rough: 0.05, opacity: 0.25, basic })
    return (
      <group>
        <Bx s={[w, 3, d]} p={[0, 1.5, 0]} m={por} />
        <Bx s={[w, h - 3, 0.4]} p={[0, h / 2 + 1.5, d / 2 - 0.2]} m={gl} />
        <Bx s={[0.4, h - 3, d]} p={[w / 2 - 0.2, h / 2 + 1.5, 0]} m={gl} />
        <Cy rad={0.6} h={12} p={[0, h - 8, -d / 2 + 1]} m={chrome} />
        <Cy rad={3} h={0.6} p={[0, h - 9, -d / 2 + 5]} m={chrome} />
      </group>
    )
  }
  // vanity
  const cm = M(finishSpec(fin(CABINET_FINISHES, p.color || 'white'), { rough: 0.6, w, h, basic }))
  const top = byId(COUNTERTOPS, p.top || 'marble-carrara')
  const tm = M(finishSpec(top, { rough: 0.3, w, h: d, basic }))
  return (
    <group>
      <Bx s={[w, h - 1.5 - 4, d]} p={[0, 4 + (h - 5.5) / 2, 0]} m={cm} />
      <Bx s={[w - 2, 4, d - 3]} p={[0, 2, -1.5]} m={DARK(basic)} />
      <Bx s={[w + 0.5, 1.5, d + 0.5]} p={[0, h - 0.75, 0]} m={tm} />
      <mesh geometry={CYL} scale={[Math.min(w - 8, 17), 0.4, Math.min(d - 6, 13)]} position={[0, h + 0.05, 1]} material={por} />
      <Cy rad={0.6} h={7} p={[0, h + 3.5, -d / 2 + 3]} m={chrome} />
      <Bx s={[0.8, 0.8, 4]} p={[0, h + 6.5, -d / 2 + 5]} m={chrome} />
      {[-1, 1].map((sx) => <Bx key={sx} s={[w / 2 - 1, h - 9, 0.6]} p={[sx * (w / 4), 4 + (h - 9) / 2 + 1, d / 2 + 0.3]} m={cm} />)}
    </group>
  )
}

export function Stairs({ it, basic }) {
  const { w, d, h } = it
  const p = it.props
  const n = Math.max(2, p.steps || 13)
  const rise = h / n, run = d / n
  const tread = woodM(p.color || 'oak', basic, w, run)
  const riser = M({ color: '#f3f2ee', rough: 0.6, basic })
  const rail = metalM(p.rail || 'black', basic)
  // the stairs climb toward -z (the back), from the front edge at +d/2
  return (
    <group>
      {Array.from({ length: n }, (_, i) => {
        const top = rise * (i + 1)
        const z = d / 2 - run * (i + 0.5)
        return (
          <group key={i}>
            <Bx s={[w, top - 1, run]} p={[0, (top - 1) / 2, z]} m={riser} />
            <Bx s={[w + 0.5, 1, run + 1]} p={[0, top - 0.5, z - 0.5]} m={tread} />
          </group>
        )
      })}
      <Bx s={[1.2, 34, 1.2]} p={[w / 2 - 1, rise + 17, d / 2 - run / 2]} m={rail} />
      <group position={[w / 2 - 1, rise + 34, d / 2 - run / 2]} rotation={[Math.atan2(h - rise, d - run), 0, 0]}>
        <Bx s={[1.6, 1.6, Math.hypot(h - rise, d - run)]} p={[0, 0, -Math.hypot(h - rise, d - run) / 2]} m={rail} />
      </group>
      {Array.from({ length: Math.floor(n / 2) }, (_, i) => {
        const k = i * 2 + 1
        return <Bx key={'b' + i} s={[0.7, 34, 0.7]} p={[w / 2 - 1, rise * (k + 1) + 17, d / 2 - run * (k + 0.5)]} m={rail} />
      })}
    </group>
  )
}

export function TV({ it, basic }) {
  const { w, d, h } = it
  return (
    <group>
      <Bx s={[w, h, d * 0.6]} p={[0, h / 2, -d * 0.2]} m={DARK(basic)} />
      <Bx s={[w - 1, h - 1, 0.1]} p={[0, h / 2, d * 0.12]} m={GLASS_DARK(basic)} />
      {it.props.panel && <Bx s={[w + 14, h + 30, 0.8]} p={[0, h / 2 - 4, -d / 2 - 0.2]} m={M({ color: '#eeeeec', rough: 0.25, basic, tex: { kind: 'marble', a: '#f3f3f1', b: '#8d9299', rx: 1, ry: 1 } })} />}
    </group>
  )
}

export function Furniture({ it, basic }) {
  const { w, d, h } = it
  const p = it.props
  if (p.model === 'ottoman') {
    const wick = M({ color: p.color || '#b09a78', rough: 0.95, basic, tex: { kind: 'rug', a: p.color || '#b09a78', b: '#8b7655', rx: 3, ry: 2 } })
    return (<group><Bx s={[w, h - 2, d]} p={[0, (h - 2) / 2, 0]} m={wick} /><Bx s={[w + 0.6, 2, d + 0.6]} p={[0, h - 1, 0]} m={wick} /></group>)
  }
  if (p.model === 'pouf') {
    const knit = M({ color: p.color || '#c9993b', rough: 0.95, basic, tex: { kind: 'rug', a: p.color || '#c9993b', b: '#5a4a30', rx: 3, ry: 2 } })
    return (<group><mesh geometry={CYL} scale={[w, h - 2, d]} position={[0, (h - 2) / 2, 0]} material={knit} castShadow receiveShadow /><Sp s={[w, 4, d]} p={[0, h - 2, 0]} m={knit} /></group>)
  }
  const tm = woodM(p.top || 'walnut', basic, w, d, 0.4)
  const fm = woodM(p.frame || 'black', basic, 4, h)
  if (p.model === 'coffee-round') {
    // A thick round top on a drum base (stone coffee table look).
    return (
      <group>
        <mesh geometry={CYL} scale={[w, 2, d]} position={[0, h - 1, 0]} material={tm} castShadow receiveShadow />
        <mesh geometry={CYL} scale={[w * 0.55, h - 2, d * 0.55]} position={[0, (h - 2) / 2, 0]} material={fm} castShadow receiveShadow />
      </group>
    )
  }
  if (p.model === 'console') {
    return (
      <group>
        <Bx s={[w, 1.4, d]} p={[0, h - 0.7, 0]} m={tm} />
        <Bx s={[w - 3, 1, d - 2]} p={[0, 6, 0]} m={tm} />
        {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz], i) => <Bx key={i} s={[1, h - 1.4, 1]} p={[sx * (w / 2 - 1), (h - 1.4) / 2, sz * (d / 2 - 1)]} m={fm} />)}
        <Cy rad={2.5} h={9} p={[-w * 0.3, h + 4.5, 0]} m={M({ color: '#3f6a7c', rough: 0.4, basic })} />
        <Bx s={[8, 2.5, 6]} p={[w * 0.25, h + 1.25, 0]} m={M({ color: '#d9c9a3', rough: 0.8, basic })} />
      </group>
    )
  }
  if (p.model === 'side') {
    return (
      <group>
        <mesh geometry={CYL} scale={[w, 0.6, d]} position={[0, h - 0.3, 0]} material={tm} castShadow receiveShadow />
        {[0, 1, 2].map((i) => { const a = (i * Math.PI * 2) / 3; return <Bx key={i} s={[0.7, h - 0.6, 0.7]} p={[Math.sin(a) * w * 0.38, (h - 0.6) / 2, Math.cos(a) * d * 0.38]} m={fm} /> })}
        <mesh geometry={CYL} scale={[w * 0.8, 0.4, d * 0.8]} position={[0, 2, 0]} material={fm} />
      </group>
    )
  }
  if (p.model === 'desk') {
    return (
      <group>
        <Bx s={[w, 1.2, d]} p={[0, h - 0.6, 0]} m={tm} />
        {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz], i) => <Bx key={i} s={[1.2, h - 1.2, 1.2]} p={[sx * (w / 2 - 1), (h - 1.2) / 2, sz * (d / 2 - 1)]} m={fm} />)}
        <Bx s={[w * 0.35, 5, d - 2]} p={[w * 0.3, h - 4, 0]} m={tm} />
      </group>
    )
  }
  // coffee table
  return (
    <group>
      <Bx s={[w, 1.4, d]} p={[0, h - 0.7, 0]} m={tm} />
      <Bx s={[w - 4, 0.8, d - 4]} p={[0, 4, 0]} m={tm} />
      {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz], i) => <Bx key={i} s={[1.2, h - 1.4, 1.2]} p={[sx * (w / 2 - 1.2), (h - 1.4) / 2, sz * (d / 2 - 1.2)]} m={fm} />)}
    </group>
  )
}

function FloorLamp({ it, basic }) {
  const { w, h } = it
  const mm = metalM(it.props.finish || 'black', basic)
  const shade = M({ color: it.props.color || '#efe8da', rough: 0.9, basic, emissive: '#ffe2b0', emissiveIntensity: 0.15, side: 'double' })
  return (
    <group>
      <Cy rad={w * 0.38} h={1} p={[0, 0.5, 0]} m={mm} />
      <Cy rad={0.45} h={h - 10} p={[0, (h - 10) / 2, 0]} m={mm} />
      <Cy rad={w * 0.5} h={11} p={[0, h - 5.5, 0]} m={shade} open />
    </group>
  )
}

/** A free-standing stretch of wall (added like furniture), painted like a room wall, with baseboards. */
function Partition({ it, basic }) {
  const { w, d, h } = it
  const c = it.props.color
  const paint = M({ color: c?.startsWith?.('#') ? c : (WALL_COLORS.find((x) => x.id === c) || WALL_COLORS[0]).color, rough: 0.92, basic })
  const trim = M({ color: '#f6f5f1', rough: 0.5, basic })
  return (
    <group>
      <Bx s={[w, h, d]} p={[0, h / 2, 0]} m={paint} />
      <Bx s={[w, 3.5, d + 1]} p={[0, 1.75, 0]} m={trim} />
    </group>
  )
}

/** Picks the right model for an item. */
export const ItemModel = React.memo(function ItemModel({ it, ct, basic, lighting, shadows }) {
  switch (it.kind) {
    case 'cabinet': return <Cabinet it={it} ct={ct} basic={basic} />
    case 'shelf': return <Shelf it={it} basic={basic} />
    case 'counter': return <CounterSlab it={it} ct={ct} basic={basic} />
    case 'fridge': return <Fridge it={it} basic={basic} />
    case 'range': return <Range it={it} basic={basic} />
    case 'dishwasher': return <Dishwasher it={it} ct={ct} basic={basic} />
    case 'hood': return <Hood it={it} basic={basic} />
    case 'microwave': return <Microwave it={it} basic={basic} />
    case 'small': return <SmallAppliance it={it} basic={basic} />
    case 'table': return <Table it={it} basic={basic} />
    case 'chair': return <Chair it={it} basic={basic} />
    case 'light': return <LightFixture it={it} basic={basic} lighting={lighting} shadows={shadows} />
    case 'storage': return <Storage it={it} basic={basic} />
    case 'rug': return <Rug it={it} basic={basic} />
    case 'decor': return it.props.model === 'floorlamp' ? <FloorLamp it={it} basic={basic} /> : it.props.model === 'basket' ? <Basket it={it} basic={basic} /> : <Decor it={it} basic={basic} />
    case 'sofa': return <Sofa it={it} basic={basic} />
    case 'bed': return <Bed it={it} basic={basic} />
    case 'bath': return <BathFixture it={it} basic={basic} />
    case 'stairs': return <Stairs it={it} basic={basic} />
    case 'tv': return <TV it={it} basic={basic} />
    case 'furniture': return <Furniture it={it} basic={basic} />
    case 'partition': return <Partition it={it} basic={basic} />
    default: return <Bx s={[it.w, it.h, it.d]} p={[0, it.h / 2, 0]} m={M({ color: '#999', basic })} />
  }
})
