import React, { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, TransformControls, PerspectiveCamera, OrthographicCamera, Html, Line } from '@react-three/drei'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { useStore } from './store.js'
import { ItemModel } from './models.jsx'
import { M, byId, FLOORS, WALL_COLORS, BACKSPLASHES, kelvin } from './materials.js'
import { rad, deg, normDeg, hasCountertop, clearancesFor, clampToRoom, aabb } from './geometry.js'
import { solidParts, sideLine, insideSpace, OUT } from './house.js'
import { viewOf } from './store.js'
import { limitsFor } from './catalog.js'
import { fmt } from './units.js'

export const S = 0.0254 // inches → metres
const ACCENT = '#0e8f7e'
const BOX = new THREE.BoxGeometry(1, 1, 1)
const EDGES = new THREE.EdgesGeometry(BOX)
const HILITE = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.3, depthWrite: false })
export const sceneApi = { capture: null, pointToFloor: null }

const Bx = ({ s, p, m, cast = true, receive = true }) => <mesh geometry={BOX} scale={s} position={p} material={m} castShadow={cast} receiveShadow={receive} />

// ---------- House shell: floors, walls with openings, ceilings for the rooms in view ----------
const LOW_WALL = 36
const wallPaint = (r, basic) => M({ color: r.wallColor?.startsWith?.('#') ? r.wallColor : byId(WALL_COLORS, r.wallColor).color, rough: 0.92, basic })
/** Paint for one face of a wall: the colour picked for that wall, else the room's wall colour. */
const facePaint = (r, side, basic) => wallPaint({ ...r, wallColor: r.sideColors?.[side] || r.wallColor }, basic)
/** Box spanning [a,b] along a wall piece, [q0,q1] across it, [v0,v1] up. */
const pbox = (axis, a, b, q0, q1, v0, v1) => {
  const qa = Math.min(q0, q1), qb = Math.max(q0, q1)
  return axis === 'h'
    ? { s: [b - a, v1 - v0, qb - qa], p: [(a + b) / 2, (v0 + v1) / 2, (qa + qb) / 2] }
    : { s: [qb - qa, v1 - v0, b - a], p: [(qa + qb) / 2, (v0 + v1) / 2, (a + b) / 2] }
}
const PB = ({ b, m, cast = true }) => <Bx s={b.s} p={b.p} m={m} cast={cast} />
const faceOf = (room, side) => ({ at: sideLine(room, side).at, n: side === 'N' || side === 'W' ? 1 : -1 }) // n: direction into the room

/** Runs of counter-height units along a room side → where backsplash tile goes. */
function backsplashRuns(room, items) {
  const runs = { N: [], E: [], S: [], W: [] }
  const x0 = room.x, y0 = room.y, x1 = room.x + room.w, y1 = room.y + room.d
  for (const it of items) {
    if (it.hidden || it.x < x0 || it.x > x1 || it.y < y0 || it.y > y1) continue
    const counter = hasCountertop(it) || it.kind === 'range' || it.kind === 'counter'
    if (!counter || it.z > 2 && it.kind !== 'counter') continue
    const b = aabb(it)
    if (b.minY < y0 + 3) runs.N.push([b.minX, b.maxX])
    if (b.maxY > y1 - 3) runs.S.push([b.minX, b.maxX])
    if (b.minX < x0 + 3) runs.W.push([b.minY, b.maxY])
    if (b.maxX > x1 - 3) runs.E.push([b.minY, b.maxY])
  }
  for (const k of Object.keys(runs)) {
    const merged = []
    for (const r of runs[k].sort((a, b) => a[0] - b[0])) { const last = merged[merged.length - 1]; if (last && r[0] <= last[1] + 1.5) last[1] = Math.max(last[1], r[1]); else merged.push([...r]) }
    runs[k] = merged
  }
  return runs
}

function Backsplash({ room, items, basic }) {
  const bs = byId(BACKSPLASHES, room.backsplash)
  const runs = useMemo(() => backsplashRuns(room, items), [room, items])
  if (!bs.color || !room.backsplashWalls?.length) return null
  const top0 = room.backsplashTop || 54, bot = 34
  const out = []
  for (const side of room.backsplashWalls) {
    const L = sideLine(room, side), F = faceOf(room, side)
    const ops = (room.openings || []).filter((o) => o.side === side).map((o) => ({ ...o, a: L.s0 + o.pos, b: L.s0 + o.pos + o.width }))
    for (const [r0, r1] of runs[side] || []) {
      const cuts = [r0, r1]
      for (const o of ops) { if (o.a > r0 && o.a < r1) cuts.push(o.a); if (o.b > r0 && o.b < r1) cuts.push(o.b) }
      cuts.sort((x, y) => x - y)
      for (let i = 0; i < cuts.length - 1; i++) {
        const a = cuts[i], b = cuts[i + 1], mid = (a + b) / 2
        if (b - a < 0.5) continue
        const op = ops.find((o) => mid > o.a && mid < o.b)
        if (op && op.type !== 'window') continue
        const top = op ? Math.min(top0, op.sill) : top0
        if (top - bot < 1) continue
        const big = bs.tex === 'marble' || bs.tex === 'concrete'
        const m = M({ color: bs.color, rough: bs.tex === 'subway' || bs.tex === 'tile' ? 0.25 : 0.4, basic, tex: bs.tex ? { kind: bs.tex, a: bs.a, b: bs.b, rx: (b - a) / (big ? 48 : 12), ry: (top - bot) / (big ? 48 : 12) } : undefined })
        out.push(<PB key={`${side}${r0}-${i}`} b={pbox(L.axis, a, b, F.at, F.at + F.n * 0.3, bot, top)} m={m} cast={false} />)
      }
    }
  }
  return <group>{out}</group>
}

/** One wall piece, built for a given height (full, or cut low for the cut-away view). */
function WallPiece({ p, h, space, basic, low }) {
  const byId_ = Object.fromEntries(space.house.rooms.map((r) => [r.id, r]))
  const inView = p.rooms.filter((id) => space.ids.includes(id))
  const both = inView.length === 2
  const rooms = inView.map((id) => byId_[id])
  const paint = facePaint(rooms[0], p.sides[rooms[0].id], basic)
  const trim = M({ color: rooms[0].trimColor || '#f6f5f1', rough: 0.5, basic })
  const parts = solidParts(p, h)
  const out = []
  parts.forEach((q, i) => out.push(<PB key={'w' + i} b={pbox(p.axis, q.a, q.b, p.p0, p.p1, q.v0, q.v1)} m={paint} />))
  // each room in view gets its own paint and baseboard on its face
  rooms.forEach((r, ri) => {
    const F = faceOf(r, p.sides[r.id])
    const pm = ri === 0 ? null : facePaint(r, p.sides[r.id], basic)
    parts.forEach((q, i) => {
      const a = Math.max(q.a, p.a), b = Math.min(q.b, p.b)
      if (b - a < 0.1) return
      if (pm) out.push(<PB key={`s${ri}-${i}`} b={pbox(p.axis, a, b, F.at, F.at + F.n * 0.08, q.v0, q.v1)} m={pm} cast={false} />)
      const fz = r.floorZ || 0
      if (!q.riser && q.v0 <= fz + 0.1 && q.v1 >= fz + 4) out.push(<PB key={`bb${ri}-${i}`} b={pbox(p.axis, a, b, F.at, F.at + F.n * 0.5, fz, fz + 3.5)} m={trim} cast={false} />)
    })
  })
  const fw = 3, mid = (p.p0 + p.p1) / 2
  for (const o of p.openings) {
    if (o.type === 'open') continue
    const z0 = o.fz || 0 // openings sit on their own room's floor (lower in a sunken room)
    const sill = z0 + (o.type === 'window' ? o.sill : 0)
    const top = Math.min(h, sill + o.height)
    const c = (o.a + o.b) / 2, wdt = o.b - o.a
    if (o.type === 'window') {
      if (sill >= h) continue
      const glass = M({ color: '#bcd8ea', rough: 0.05, metal: 0.1, opacity: 0.22, basic })
      const g = []
      g.push(<PB key="gl" b={pbox(p.axis, o.a, o.b, mid - 0.15, mid + 0.15, sill, top)} m={glass} cast={false} />)
      if (top > sill + 4) {
        g.push(<PB key="mv" b={pbox(p.axis, c - 0.8, c + 0.8, mid - 0.8, mid + 0.8, sill, top)} m={trim} />)
        if (sill + o.height * 0.72 < top) g.push(<PB key="mh" b={pbox(p.axis, o.a, o.b, mid - 0.8, mid + 0.8, sill + o.height * 0.72 - 0.6, sill + o.height * 0.72 + 0.6)} m={trim} />)
      }
      for (const r of rooms) {
        const F = faceOf(r, p.sides[r.id])
        if (sill + o.height <= h) g.push(<PB key={'hd' + r.id} b={pbox(p.axis, o.a - fw, o.b + fw, F.at, F.at + F.n * 1, top, Math.min(h, top + fw))} m={trim} />)
        g.push(<PB key={'sl' + r.id} b={pbox(p.axis, o.a - fw, o.b + fw, F.at - F.n * 0.2, F.at + F.n * 2.5, sill - 1.4, sill)} m={trim} />)
        g.push(<PB key={'jl' + r.id} b={pbox(p.axis, o.a - fw, o.a, F.at, F.at + F.n * 1, sill, top)} m={trim} />)
        g.push(<PB key={'jr' + r.id} b={pbox(p.axis, o.b, o.b + fw, F.at, F.at + F.n * 1, sill, top)} m={trim} />)
      }
      out.push(<group key={o.id + o.roomId}>{g}</group>)
      continue
    }
    // doors and cased openings: casing on every face in view
    const g = []
    for (const r of rooms) {
      const F = faceOf(r, p.sides[r.id])
      if (top < h) g.push(<PB key={'hd' + r.id} b={pbox(p.axis, o.a - fw, o.b + fw, F.at, F.at + F.n * 0.9, top, Math.min(h, top + fw))} m={trim} />)
      g.push(<PB key={'jl' + r.id} b={pbox(p.axis, o.a - fw, o.a, F.at, F.at + F.n * 0.9, z0, top)} m={trim} />)
      g.push(<PB key={'jr' + r.id} b={pbox(p.axis, o.b, o.b + fw, F.at, F.at + F.n * 0.9, z0, top)} m={trim} />)
    }
    if (o.type === 'door' && !low) {
      const leafM = M({ color: '#f1efe9', rough: 0.5, basic })
      const knobM = M({ color: '#3a3a3b', metal: 0.8, rough: 0.3, basic })
      const host = byId_[o.roomId]
      if (both && host && space.ids.includes(host.id)) {
        // interior door between two rooms in view: shown open, swung into its room
        const F = faceOf(host, p.sides[host.id])
        g.push(<PB key="leaf" b={pbox(p.axis, o.a + 0.2, o.a + 1.8, F.at, F.at + F.n * wdt, z0, z0 + o.height)} m={leafM} />)
      } else {
        g.push(<PB key="leaf" b={pbox(p.axis, o.a, o.b, mid - 0.8, mid + 0.8, z0, z0 + o.height)} m={leafM} />)
        if (p.ext) g.push(<PB key="lite" b={pbox(p.axis, c - wdt * 0.3, c + wdt * 0.3, mid - 0.9, mid + 0.9, z0 + o.height * 0.52, z0 + o.height * 0.88)} m={M({ color: '#bcd8ea', rough: 0.05, opacity: 0.3, basic })} cast={false} />)
        for (const r of rooms) { const F = faceOf(r, p.sides[r.id]); g.push(<PB key={'kn' + r.id} b={pbox(p.axis, o.b - 4.6, o.b - 2.2, mid + (F.at - mid) * 0.5, F.at + F.n * 2.2, z0 + 35, z0 + 37.4)} m={knobM} />) }
      }
    }
    out.push(<group key={o.id + o.roomId}>{g}</group>)
  }
  return <group>{out}</group>
}

function HouseShell({ design, basic, readOnly }) {
  const space = design.room
  const refs = useRef({})
  const ceilRefs = useRef({})
  const wallMode = useStore((s) => (readOnly ? 'auto' : s.ui.wallMode || 'auto'))
  const byId_ = useMemo(() => Object.fromEntries(space.house.rooms.map((r) => [r.id, r])), [space])
  const pieceH = (p) => Math.min(...p.rooms.map((id) => byId_[id]?.h || 96))
  useFrame(({ camera }) => {
    const ui = useStore.getState().ui
    const cx = camera.position.x / S, cy = camera.position.y / S, cz = camera.position.z / S
    const walking = !readOnly && ui.walk
    const inside = walking || (cy < space.h && insideSpace(space, cx, cz, 0))
    const mode = walking ? 'all' : wallMode
    for (const p of space.pieces) {
      const r = refs.current[p.id]
      if (!r) continue
      let full = true, low = false
      if (mode === 'none') full = false
      else if (mode === 'low') { full = false; low = true }
      else if (mode === 'auto' && !inside) {
        const inView = p.rooms.filter((id) => space.ids.includes(id))
        if (inView.length === 2) { full = false; low = true }
        else {
          const rm = byId_[inView[0]], side = p.sides[rm.id]
          const o = OUT[side], at = sideLine(rm, side).at
          const away = p.axis === 'h' ? (cz - at) * o[1] : (cx - at) * o[0]
          if (away > 2) full = false
        }
      }
      if (r.full) r.full.visible = full
      if (r.low) r.low.visible = low
    }
    for (const rm of space.rooms) {
      const c = ceilRefs.current[rm.id]
      if (c) c.visible = walking || (!readOnly && ui.showCeiling && inside)
    }
  })
  const cx = (space.x0 + space.x1) / 2, cz = (space.y0 + space.y1) / 2
  const ground = Math.min(0, ...space.rooms.map((r) => r.floorZ || 0)) - 0.6
  const floorFor = (r, w, d) => {
    const fl = byId(FLOORS, r.floor)
    return M({ color: fl.color, rough: fl.tex === 'checker' || fl.tex === 'tile' ? 0.35 : 0.6, basic, tex: { kind: fl.tex, a: fl.a, b: fl.b, rx: w / fl.tile, ry: d / fl.tile, opts: { plankW: fl.plankW, tile: fl.tile } } })
  }
  return (
    <group>
      {space.rooms.map((r) => (
        <group key={r.id}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[r.x + r.w / 2, r.floorZ || 0, r.y + r.d / 2]} material={floorFor(r, r.w, r.d)} receiveShadow>
            <planeGeometry args={[r.w, r.d]} />
          </mesh>
          <mesh ref={(m) => { ceilRefs.current[r.id] = m }} rotation={[Math.PI / 2, 0, 0]} position={[r.x + r.w / 2, r.h, r.y + r.d / 2]} material={M({ color: r.ceilingColor, rough: 0.95, side: 'double', basic })} receiveShadow visible={false}>
            <planeGeometry args={[r.w + 1, r.d + 1]} />
          </mesh>
          <Backsplash room={r} items={design.items} basic={basic} />
        </group>
      ))}
      {space.rects.filter((q) => q.connector).map((q, i) => (
        <mesh key={'c' + i} rotation={[-Math.PI / 2, 0, 0]} position={[(q.x0 + q.x1) / 2, 0.02, (q.y0 + q.y1) / 2]} material={floorFor(byId_[q.roomId] || space.rooms[0], q.x1 - q.x0, q.y1 - q.y0)} receiveShadow>
          <planeGeometry args={[q.x1 - q.x0, q.y1 - q.y0]} />
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, ground, cz]} receiveShadow material={M({ color: '#c9c7c2', rough: 1, basic })}>
        <planeGeometry args={[space.w + 260, space.d + 260]} />
      </mesh>
      {/* each floor sits on a slab down to the ground (deeper when a sunken room, like a side entrance at grade, is in view) */}
      {space.rooms.map((r) => { const top = r.floorZ || 0, t = top - ground; return <Bx key={'slab' + r.id} s={[r.w + 12, t, r.d + 12]} p={[r.x + r.w / 2, top - t / 2, r.y + r.d / 2]} m={M({ color: '#8a8782', rough: 0.9, basic })} cast={false} /> })}
      {space.pieces.map((p) => (
        <group key={p.id} onClick={readOnly ? undefined : (e) => {
          // click a wall to edit it (skip walls hidden by the cut-away, and orbit drags)
          if (e.delta > 5 || useStore.getState().ui.walk || useStore.getState().ui.tool === 'measure') return
          for (let o = e.object; o; o = o.parent) if (!o.visible) return
          e.stopPropagation()
          const along = (p.axis === 'h' ? e.point.x : e.point.z) / S
          useStore.getState().selectWall(p.id, Math.max(p.a, Math.min(p.b, along)))
        }}>
          <group ref={(g) => { (refs.current[p.id] ||= {}).full = g }}><WallPiece p={p} h={pieceH(p)} space={space} basic={basic} /></group>
          <group ref={(g) => { (refs.current[p.id] ||= {}).low = g }} visible={false}><WallPiece p={p} h={LOW_WALL} space={space} basic={basic} low /></group>
        </group>
      ))}
      <WallHighlight space={space} />
    </group>
  )
}

/** Accent outline over the selected wall. */
function WallHighlight({ space }) {
  const wall = useStore((s) => s.wall)
  const p = wall && space.pieces.find((q) => q.id === wall.pid)
  if (!p) return null
  const h = Math.min(...p.rooms.map((id) => space.house.rooms.find((r) => r.id === id)?.h || 96))
  const base = p.base || 0, t = 1.2
  const b = pbox(p.axis, p.a, p.b, p.p0 - t, p.p1 + t, base, h + t)
  return <mesh position={b.p} scale={b.s} geometry={BOX} material={HILITE} raycast={() => null} renderOrder={5} />
}

// ---------- Lighting ----------
function Lighting({ design, quality }) {
  const { room, lighting, items } = design
  const { scene, gl } = useThree()
  const basic = quality === 'basic'
  const pres = quality === 'presentation'
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    return () => { scene.environment = null; env.dispose(); pmrem.dispose() }
  }, [gl, scene])
  useEffect(() => {
    scene.environmentIntensity = basic ? 0 : 0.06 + lighting.ambient * 0.22
    scene.background = new THREE.Color(lighting.sky || '#dfe9f2')
    gl.toneMapping = THREE.ACESFilmicToneMapping
    gl.toneMappingExposure = basic ? 0.9 : 0.92
  }, [basic, lighting.ambient, lighting.sky, gl, scene])
  const cx = ((room.x0 + room.x1) / 2) * S, cz = ((room.y0 + room.y1) / 2) * S
  const ext = Math.max(4, (Math.max(room.w, room.d) / 2) * S + 1.2)
  const sunRef = useRef()
  useEffect(() => { if (sunRef.current) { sunRef.current.target.position.set(cx, 0, cz); sunRef.current.target.updateMatrixWorld() } })
  const underCab = lighting.underCabinet
    ? items.filter((i) => i.kind === 'cabinet' && i.mount === 'wall' && !i.hidden && i.z >= 44 && i.z <= 66 && i.d <= 16).slice(0, 6)
    : []
  const tcol = kelvin(lighting.temp || 3000)
  const win = useMemo(() => {
    for (const p of room.pieces) for (const o of p.openings) if (o.type === 'window' && room.ids.includes(o.roomId)) {
      const r = room.rooms.find((x) => x.id === o.roomId), F = sideLine(r, p.sides[r.id]).at, c = (o.a + o.b) / 2
      const n = p.sides[r.id] === 'N' || p.sides[r.id] === 'W' ? 1 : -1
      return { x: p.axis === 'h' ? c : F + n * 12, z: p.axis === 'h' ? F + n * 12 : c, y: o.sill + o.height * 0.6 }
    }
    return null
  }, [room])
  return (
    <>
      <hemisphereLight args={['#ffffff', '#a39c90', (basic ? 1.25 : 0.5) * lighting.ambient + 0.04]} />
      <ambientLight intensity={(basic ? 0.7 : 0.16) * lighting.ambient} />
      {lighting.sun > 0.01 && (
        <directionalLight ref={sunRef} position={[cx + 2.6 * ext / 4, 6.5 + ext, cz + 3.4 * ext / 4]} intensity={lighting.sun * (basic ? 1.5 : 2.1)} color="#fff4e3"
          castShadow={!basic} shadow-mapSize={pres ? [4096, 4096] : [2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02}
          shadow-camera-left={-ext} shadow-camera-right={ext} shadow-camera-top={ext} shadow-camera-bottom={-ext} shadow-camera-near={0.5} shadow-camera-far={16 + ext * 2} />
      )}
      {win && lighting.sun > 0.01 && !basic && (
        <pointLight position={[win.x * S, win.y * S, win.z * S]} intensity={lighting.sun * 2.5} color="#dbe9ff" distance={6} decay={1.5} />
      )}
      <group scale={S}>
        {underCab.map((c) => {
          const r = rad(c.rot)
          return (
            <group key={c.id} position={[c.x + Math.sin(r) * 2, c.z - 0.3, c.y + Math.cos(r) * 2]} rotation={[0, r, 0]}>
              <mesh geometry={BOX} scale={[c.w - 2, 0.4, 1.2]} material={M({ color: '#fff3d6', emissive: tcol, emissiveIntensity: 2.5 })} />
              <pointLight position={[0, -3, 3]} intensity={basic ? 0.9 : 1.6} color={tcol} distance={2.2} decay={1.4} />
            </group>
          )
        })}
      </group>
    </>
  )
}

// ---------- Items ----------
function Outline({ it, color, pad = 0.6, top = 0 }) {
  return (
    <lineSegments geometry={EDGES} scale={[it.w + pad, it.h + top + pad, it.d + pad]} position={[0, (it.h + top) / 2, 0]} renderOrder={5}>
      <lineBasicMaterial color={color} depthTest={false} transparent opacity={0.95} />
    </lineSegments>
  )
}

function Item3D({ it, design, basic, quality, readOnly, registry, selected, hovered, colliding, startDrag }) {
  const ref = useRef()
  useEffect(() => { if (registry) { registry.current.set(it.id, ref.current); return () => registry.current.delete(it.id) } }, [it.id, registry])
  const ct = design.countertop
  const top = hasCountertop(it) ? ct.thickness : 0
  const handlers = readOnly ? {} : {
    onPointerDown: (e) => { if (e.button !== 0) return; startDrag(e, it) },
    onPointerOver: (e) => { e.stopPropagation(); useStore.getState().setHover(it.id) },
    onPointerOut: () => useStore.getState().setHover(null),
  }
  return (
    <group ref={ref} position={[it.x, it.z, it.y]} rotation={[0, rad(it.rot), 0]} {...handlers}>
      <ItemModel it={it} ct={ct} basic={basic} lighting={it.kind === 'light' ? design.lighting : null} shadows={quality === 'presentation'} />
      {quality !== 'presentation' && colliding && <Outline it={it} color="#e5484d" top={top} pad={1.2} />}
      {quality !== 'presentation' && selected && <Outline it={it} color={it.locked ? '#d08a1e' : ACCENT} top={top} />}
      {quality !== 'presentation' && hovered && !selected && <Outline it={it} color="#7fb8ae" top={top} pad={0.3} />}
    </group>
  )
}

function Gizmo({ registry, design }) {
  const tool = useStore((s) => s.ui.tool)
  const selection = useStore((s) => s.selection)
  const ui = useStore((s) => s.ui)
  const it = selection.length === 1 ? design.items.find((i) => i.id === selection[0]) : null
  const [, force] = useState(0)
  useEffect(() => { force((n) => n + 1) }, [it?.id, tool])
  if (!it || it.locked || !['translate', 'rotate', 'scale'].includes(tool)) return null
  const obj = registry.current.get(it.id)
  if (!obj) return null
  const st = useStore.getState()
  const onChange = () => {
    const cur = useStore.getState().design.items.find((i) => i.id === it.id)
    if (!cur) return
    if (tool === 'translate') {
      let z = Math.max(0, Math.min(design.room.h - cur.h, obj.position.y))
      if (ui.snapGrid) z = Math.round(z / ui.gridSize) * ui.gridSize
      let [x, y] = clampToRoom(cur, obj.position.x, obj.position.z, design.room)
      const ok = useStore.getState().patchItems([it.id], { x, y, z }, { live: true })
      const now = ok ? { x, y, z } : cur
      obj.position.set(now.x, now.z, now.y)
    } else if (tool === 'rotate') {
      const f = new THREE.Vector3(0, 0, 1).applyQuaternion(obj.quaternion)
      let rot = normDeg(deg(Math.atan2(f.x, f.z)))
      if (ui.snapGrid) rot = normDeg(Math.round(rot / 15) * 15)
      const [x, y] = clampToRoom({ ...cur, rot }, cur.x, cur.y, design.room)
      useStore.getState().patchItems([it.id], { rot, x, y }, { live: true })
    }
  }
  const onUp = () => {
    if (tool === 'scale') {
      const cur = useStore.getState().design.items.find((i) => i.id === it.id)
      const lim = limitsFor(cur)
      const cl = (v, k) => { const l = lim[k] || [1, 200]; const g = ui.snapGrid ? ui.gridSize : 0.25; return Math.min(l[1], Math.max(l[0], Math.round(v / g) * g)) }
      let w = cl(cur.w * Math.abs(obj.scale.x), 'w'), h = cl(cur.h * Math.abs(obj.scale.y), 'h'), d = cl(cur.d * Math.abs(obj.scale.z), 'd')
      if (cur.props.shape === 'round') d = w
      obj.scale.set(1, 1, 1)
      const z = cur.mount === 'ceiling' ? design.room.h - h : cur.z
      const ok = useStore.getState().patchItems([it.id], { w, h, d, z })
      if (!ok) st.notify('That size would collide with something or leave the room.', 'warn')
    } else {
      const cur = useStore.getState().design.items.find((i) => i.id === it.id)
      obj.position.set(cur.x, cur.z, cur.y); obj.rotation.set(0, rad(cur.rot), 0)
    }
    useStore.getState().end()
  }
  return (
    <TransformControls object={obj} mode={tool} size={0.75} space={tool === 'translate' ? 'world' : 'local'}
      showX={tool !== 'rotate'} showZ={tool !== 'rotate'}
      translationSnap={ui.snapGrid ? ui.gridSize * S : null} rotationSnap={ui.snapGrid ? Math.PI / 12 : null}
      onMouseDown={() => useStore.getState().begin()} onMouseUp={onUp} onObjectChange={onChange} />
  )
}

function SelectionDims({ design, units }) {
  const selection = useStore((s) => s.selection)
  const it = selection.length === 1 ? design.items.find((i) => i.id === selection[0]) : null
  const cl = useMemo(() => (it ? clearancesFor(it, design.items, design) : []), [it, design.items, design.room])
  if (!it) return null
  const y = Math.max(0.6, it.z + 0.6)
  return (
    <group>
      {cl.filter((c) => c.dist > 1.5 && c.dist < 200).map((c) => (
        <group key={c.side}>
          <Line points={[[c.from[0], y, c.from[1]], [c.to[0], y, c.to[1]]]} color="#1b6fe0" lineWidth={1.6} depthTest={false} renderOrder={6} />
          <Html position={[(c.from[0] + c.to[0]) / 2, y, (c.from[1] + c.to[1]) / 2]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <div className="dim3d">{fmt(c.dist, units)}</div>
          </Html>
        </group>
      ))}
      <Html position={[it.x, it.z + it.h + 7, it.y]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div className="tag3d">{it.name}<span>{fmt(it.w, units, { feet: false })} × {fmt(it.d, units, { feet: false })} × {fmt(it.h, units, { feet: false })}</span></div>
      </Html>
    </group>
  )
}

// ---------- Cameras ----------
const VIEWS = {
  iso: [3.5, 3.9, 5.3], top: [0, 7.5, 0.01], bottom: [0, -6.5, 0.01], front: [0, 0.35, 6.6], back: [0, 0.35, -6.6],
  left: [-6.8, 0.35, 0], right: [6.8, 0.35, 0], corner: [-3.6, 3.2, 5.0],
}
function CameraRig({ room, readOnly }) {
  const camMode = useStore((s) => (readOnly ? 'persp' : s.ui.camera))
  const walk = useStore((s) => !readOnly && s.ui.walk)
  const view = useStore((s) => s.view)
  const persp = useRef(), ortho = useRef(), ctl = useRef()
  const size = useThree((s) => s.size)
  const C = useMemo(() => new THREE.Vector3(((room.x0 + room.x1) / 2) * S, 1.05, ((room.y0 + room.y1) / 2) * S), [room.x0, room.x1, room.y0, room.y1])
  const big = Math.max(1, Math.max(room.w, room.d * 1.1) / 230)
  const apply = (preset) => {
    const v0 = VIEWS[preset] || VIEWS.iso
    // pull back in narrow panes (and for bigger spaces) so all the rooms stay in frame
    const aspect = size.width / Math.max(1, size.height)
    const f = Math.min(2.4, Math.max(1, 1.35 / aspect)) * big
    const v = v0.map((n) => n * f)
    for (const cam of [persp.current, ortho.current]) {
      if (!cam) continue
      cam.position.set(C.x + v[0], C.y + v[1], C.z + v[2])
      cam.up.set(0, 1, 0)
      cam.lookAt(C)
    }
    if (ortho.current) { ortho.current.zoom = Math.min(size.width / 5.4, size.height / 4.4) / big; ortho.current.updateProjectionMatrix() }
    if (ctl.current) { ctl.current.target.copy(C); ctl.current.update() }
  }
  const ready = size.width > 0
  useEffect(() => { if (ready) apply(view.preset) }, [view.nonce, ready, room.key])
  useEffect(() => {
    // keep the two cameras in step when switching projection
    const from = camMode === 'ortho' ? persp.current : ortho.current, to = camMode === 'ortho' ? ortho.current : persp.current
    if (from && to && ctl.current) {
      to.position.copy(from.position); to.quaternion.copy(from.quaternion)
      if (camMode === 'ortho') { const dist = from.position.distanceTo(ctl.current.target); to.zoom = size.height / (2 * dist * Math.tan((42 * Math.PI) / 360)); to.updateProjectionMatrix() }
      ctl.current.update()
    }
  }, [camMode])
  return (
    <>
      <PerspectiveCamera ref={persp} makeDefault={camMode === 'persp' || walk} fov={42} near={0.05} far={120} position={[C.x + 3.5, C.y + 3.9, C.z + 5.3]} />
      <OrthographicCamera ref={ortho} makeDefault={camMode === 'ortho' && !walk} near={-60} far={120} zoom={110} position={[C.x + 3.5, C.y + 3.9, C.z + 5.3]} />
      {!walk && <OrbitControls ref={ctl} makeDefault target={[C.x, C.y, C.z]} enableDamping dampingFactor={0.12} minDistance={0.4} maxDistance={22 * big} maxPolarAngle={Math.PI} zoomToCursor />}
      {walk && <Walk room={room} />}
    </>
  )
}

function Walk({ room }) {
  const { camera, gl } = useThree()
  const st = useRef({ yaw: 0, pitch: -0.05, keys: {}, drag: null })
  useEffect(() => {
    const saved = { p: camera.position.clone(), q: camera.quaternion.clone() }
    const r0 = room.rooms[0]
    camera.position.set((r0.x + r0.w * 0.62) * S, 64 * S, (r0.y + r0.d - 14) * S)
    const s = st.current
    const kd = (e) => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return; s.keys[e.code] = true; if (e.code.startsWith('Arrow')) e.preventDefault() }
    const ku = (e) => { s.keys[e.code] = false }
    const el = gl.domElement
    const pd = (e) => { s.drag = { x: e.clientX, y: e.clientY }; el.setPointerCapture?.(e.pointerId) }
    const pm = (e) => {
      if (!s.drag) return
      s.yaw -= (e.clientX - s.drag.x) * 0.004; s.pitch = Math.max(-1.3, Math.min(1.3, s.pitch - (e.clientY - s.drag.y) * 0.004))
      s.drag = { x: e.clientX, y: e.clientY }
    }
    const pu = () => { s.drag = null }
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku)
    el.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu)
    return () => {
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku)
      el.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu)
      camera.position.copy(saved.p); camera.quaternion.copy(saved.q)
    }
  }, [])
  useFrame((_, dt) => {
    const s = st.current, k = s.keys
    const turn = (k.KeyQ ? 1 : 0) - (k.KeyE ? 1 : 0)
    s.yaw += turn * dt * 1.8
    const fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0)
    const strafe = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0)
    if (fwd || strafe) {
      const sp = (k.ShiftLeft ? 2.4 : 1.25) * dt
      const dx = (-Math.sin(s.yaw) * fwd + Math.cos(s.yaw) * strafe) * sp
      const dz = (-Math.cos(s.yaw) * fwd - Math.sin(s.yaw) * strafe) * sp
      const st = useStore.getState()
      const items = viewOf(st.design, st.ui.viewRooms).items
      const free = (x, z) => {
        const ix = x / S, iz = z / S, R = 7
        if (!insideSpace(room, ix - R, iz, 0) || !insideSpace(room, ix + R, iz, 0) || !insideSpace(room, ix, iz - R, 0) || !insideSpace(room, ix, iz + R, 0)) return false
        for (const o of items) {
          if (o.hidden || o.kind === 'rug' || o.kind === 'light' || o.z > 60 || o.z + o.h < 4) continue
          const c = Math.cos(rad(o.rot)), sn = Math.sin(rad(o.rot))
          const ddx = ix - o.x, ddy = iz - o.y
          const lx = ddx * c - ddy * sn, lz = ddx * sn + ddy * c
          if (Math.abs(lx) < o.w / 2 + R && Math.abs(lz) < o.d / 2 + R) return false
        }
        return true
      }
      const p = camera.position
      if (free(p.x + dx, p.z + dz)) { p.x += dx; p.z += dz }
      else if (free(p.x + dx, p.z)) p.x += dx
      else if (free(p.x, p.z + dz)) p.z += dz
    }
    camera.rotation.set(s.pitch, s.yaw, 0, 'YXZ')
  })
  return null
}

function Bridge() {
  const get = useThree((s) => s.get)
  useEffect(() => {
    sceneApi.capture = () => { const { gl, scene, camera } = get(); gl.render(scene, camera); return gl.domElement.toDataURL('image/png') }
    sceneApi.pointToFloor = (clientX, clientY) => {
      const { gl, camera } = get()
      const r = gl.domElement.getBoundingClientRect()
      const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1)
      const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera)
      const hit = new THREE.Vector3()
      return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit) ? { x: hit.x / S, y: hit.z / S } : null
    }
    return () => { sceneApi.capture = null; sceneApi.pointToFloor = null }
  }, [get])
  return null
}

function SceneContent({ design, readOnly, quality, collidingIds }) {
  const registry = useRef(new Map())
  const selection = useStore((s) => (readOnly ? EMPTY : s.selection))
  const hover = useStore((s) => (readOnly ? null : s.hover))
  const hiddenKinds = useStore((s) => s.ui.hiddenKinds)
  const units = useStore((s) => s.ui.units)
  const showDims = useStore((s) => s.ui.show.dims)
  const basic = quality === 'basic'
  const get = useThree((s) => s.get)

  const startDrag = (e, it) => {
    const st = useStore.getState()
    if (st.ui.walk) return
    if (st.ui.tool === 'measure') return
    e.stopPropagation()
    const ne = e.nativeEvent
    // Shift (or Ctrl/Cmd) + click adds a piece to the selection; pressing a piece that is already selected
    // keeps the selection so all of it can be dragged together. A Shift-click without dragging removes it again.
    const additive = ne.shiftKey || ne.metaKey || ne.ctrlKey
    const wasSelected = st.selection.includes(it.id)
    if (!wasSelected) st.select(it.id, additive, ne.altKey)
    if (st.ui.tool !== 'select') return
    const { camera, gl, controls } = get()
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -e.point.y)
    const ray = new THREE.Raycaster()
    const rect = gl.domElement.getBoundingClientRect()
    const hitAt = (cx, cy) => {
      ray.setFromCamera(new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1), camera)
      const v = new THREE.Vector3()
      return ray.ray.intersectPlane(plane, v) ? v : null
    }
    const p0 = hitAt(ne.clientX, ne.clientY)
    let session = null, moved = false
    const sx = ne.clientX, sy = ne.clientY
    if (controls) controls.enabled = false
    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return
      if (!moved) {
        moved = true
        session = useStore.getState().dragStart(it.id)
        if (!session) { const cur = useStore.getState().design.items.find((i) => i.id === it.id); if (cur?.locked) useStore.getState().notify(`${cur.name} is locked${cur.fixed ? ' (fixed element)' : ''}. Unlock it in the properties panel to move it.`, 'warn') }
      }
      if (!session || !p0) return
      const p = hitAt(ev.clientX, ev.clientY)
      if (!p) return
      useStore.getState().dragMove(session, (p.x - p0.x) / S, (p.z - p0.z) / S)
    }
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up)
      if (controls) controls.enabled = true
      if (session) useStore.getState().dragEnd()
      else if (!moved && additive && wasSelected) useStore.getState().select(it.id, true, ne.altKey) // Shift-click on a selected piece: unselect it
      document.body.style.cursor = ''
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
    document.body.style.cursor = 'grabbing'
  }

  return (
    <>
      <Lighting design={design} quality={quality} />
      <group scale={S}>
        <HouseShell design={design} basic={basic} readOnly={readOnly} />
        {design.items.map((it) => (it.hidden || hiddenKinds[kindGroup(it)]) && !readOnly ? null : (
          <Item3D key={it.id} it={it} design={design} basic={basic} quality={quality} readOnly={readOnly} registry={readOnly ? null : registry}
            selected={selection.includes(it.id)} hovered={hover === it.id} colliding={collidingIds?.has(it.id)} startDrag={startDrag} />
        ))}
        {!readOnly && showDims && quality !== 'presentation' && <SelectionDims design={design} units={units} />}
      </group>
      {!readOnly && <Gizmo registry={registry} design={design} />}
      <CameraRig room={design.room} readOnly={readOnly} />
      {!readOnly && <Bridge />}
    </>
  )
}
const EMPTY = []

/** Layer a given item belongs to (for the show/hide menu). */
export function kindGroup(it) {
  if (it.kind === 'cabinet') return it.mount === 'wall' ? 'wallCabinets' : 'baseCabinets'
  if (['fridge', 'range', 'dishwasher', 'hood', 'microwave', 'small'].includes(it.kind)) return 'appliances'
  if (it.kind === 'table' || it.kind === 'chair') return 'dining'
  if (it.kind === 'light') return 'lighting'
  if (it.kind === 'counter' || it.kind === 'shelf' || it.kind === 'storage') return 'storage'
  if (['sofa', 'bed', 'furniture', 'tv'].includes(it.kind)) return 'furniture'
  if (it.kind === 'bath') return 'bath'
  if (it.kind === 'stairs') return 'structure'
  return 'decor'
}
export const KIND_GROUPS = [
  ['baseCabinets', 'Base & tall cabinets'], ['wallCabinets', 'Wall cabinets'], ['appliances', 'Appliances'],
  ['dining', 'Table & chairs'], ['furniture', 'Sofas, beds & furniture'], ['bath', 'Bathroom fixtures'], ['structure', 'Stairs'],
  ['storage', 'Shelves & storage'], ['lighting', 'Light fixtures'], ['decor', 'Decor & accessories'],
]

export default function Scene3D({ design: designProp, readOnly = false, collidingIds }) {
  const storeDesign = useStore((s) => s.design)
  const viewRooms = useStore((s) => s.ui.viewRooms)
  const design = viewOf(designProp || storeDesign, viewRooms)
  const quality = useStore((s) => (readOnly ? 'realistic' : s.ui.quality))
  const dpr = quality === 'basic' ? 1 : quality === 'presentation' ? [1.5, 2] : [1, 1.5]
  return (
    <Canvas shadows={quality === 'basic' ? false : { type: THREE.PCFSoftShadowMap }} dpr={dpr}
      gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
      onPointerMissed={(e) => { if (!readOnly && e.button === 0 && !useStore.getState().ui.walk) useStore.getState().clearSelection() }}>
      <SceneContent design={design} readOnly={readOnly} quality={quality} collidingIds={collidingIds} />
    </Canvas>
  )
}
