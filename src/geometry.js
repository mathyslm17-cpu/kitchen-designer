// Plan-space geometry: footprints, collisions, snapping, clearances, circulation and dining checks.
// House coords in inches: x right (east), y down (south). `design.room` is the working *space* for the
// rooms in view (see house.js buildSpace): room rectangles plus passages through doorways.
import { makeItem } from './catalog.js'
import { rectAt, insideSpace, nearestRoomRect, inOpenStrip, isOpenAt, sideOpenFraction, roomAt } from './house.js'

export const rad = (d) => (d * Math.PI) / 180
export const deg = (r) => (r * 180) / Math.PI
export const normDeg = (d) => ((d % 360) + 360) % 360
const EPS = 0.2
export const TUCK = 5 // how far a chair slides under a table edge
export const SEATS_REQUIRED = 6

export function localToWorld(it, lx, lz) {
  const c = Math.cos(rad(it.rot)), s = Math.sin(rad(it.rot))
  return [it.x + lx * c + lz * s, it.y - lx * s + lz * c]
}
export function worldToLocal(it, x, y) {
  const c = Math.cos(rad(it.rot)), s = Math.sin(rad(it.rot))
  const dx = x - it.x, dy = y - it.y
  return [dx * c - dy * s, dx * s + dy * c]
}
export function corners(it) {
  const hw = it.w / 2, hd = it.d / 2
  return [localToWorld(it, -hw, -hd), localToWorld(it, hw, -hd), localToWorld(it, hw, hd), localToWorld(it, -hw, hd)]
}
export function aabb(it) {
  const cs = corners(it)
  const xs = cs.map((c) => c[0]), ys = cs.map((c) => c[1])
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
}
export const hasCountertop = (it) =>
  (it.kind === 'cabinet' && it.props.countertop && !['wall', 'tall'].includes(it.props.sub) && !(it.mount === 'wall')) ||
  (it.kind === 'dishwasher' && it.props.countertop)
/**
 * The open appliance hole in a cabinet (sub 'appliance'), as heights measured from the cabinet's own bottom:
 * { a, b } = floor and ceiling of the hole. Without props.nicheY the hole sits at the top (base microwave cabinet).
 * Used both to draw the cabinet (models.jsx) and to let a microwave sit inside it.
 */
export function nicheRange(it) {
  const p = it.props || {}
  if (it.kind !== 'cabinet' || p.sub !== 'appliance' || p.open) return null
  const toe = it.mount === 'wall' ? 0 : 4
  const H = it.h - toe
  const nh = Math.max(6, Math.min(p.nicheH ?? Math.min(17, H * 0.55), H - 1.5))
  const a = p.nicheY != null ? Math.min(Math.max(toe, toe + p.nicheY), it.h - nh) : it.h - nh
  return { a, b: a + nh }
}
const NICHE_SHELF = 0.75
const fitsInside = (it) => it.kind === 'microwave' || it.kind === 'small' || isBasket(it)
/** True if appliance (or basket) `app` sits inside the hole of cabinet `cab` (footprint inside the cabinet, height inside the hole). */
export function inNiche(app, cab) {
  if (!fitsInside(app)) return false
  const n = nicheRange(cab)
  if (!n) return false
  const z0 = cab.z + n.a + NICHE_SHELF / 2, z1 = cab.z + n.b
  if (app.z < z0 - 0.6 || app.z + app.h > z1 + 0.3) return false
  const ab = corners(app)
  return ab.every(([x, y]) => { const [lx, lz] = worldToLocal(cab, x, y); return Math.abs(lx) <= cab.w / 2 - 0.5 && Math.abs(lz) <= cab.d / 2 + 0.6 })
}
/** If `it` (a microwave) is over a cabinet hole it fits in, that cabinet and the hole's floor height. */
export function nicheBelow(it, x, y, items) {
  if (!fitsInside(it)) return null
  for (const o of items) {
    if (o.id === it.id || o.hidden) continue
    const n = nicheRange(o)
    if (!n || it.h > n.b - n.a - NICHE_SHELF / 2 + 0.3 || it.w > o.w - 1) continue
    const [lx, lz] = worldToLocal(o, x, y)
    if (Math.abs(lx) <= o.w / 2 && Math.abs(lz) <= o.d / 2) return { cab: o, z: o.z + n.a + NICHE_SHELF / 2 }
  }
  return null
}
/**
 * Where `it` goes in the cabinet hole under (x, y), front flush and facing out. A microwave is centred;
 * baskets line up side by side: the hole is split into as many equal slots as fit, and the nearest one is used.
 */
export function nicheSlot(it, x, y, items) {
  const nb = nicheBelow(it, x, y, items)
  if (!nb) return null
  const c = nb.cab
  let lx = 0
  if (isBasket(it)) {
    const inner = c.w - 1.5
    const n = Math.max(1, Math.floor(inner / (it.w + 0.5)))
    const step = inner / n
    const [px] = worldToLocal(c, x, y)
    const k = Math.max(0, Math.min(n - 1, Math.floor((px + inner / 2) / step)))
    lx = -inner / 2 + step * (k + 0.5)
  }
  const [wx, wy] = localToWorld(c, lx, c.d / 2 - it.d / 2 - 0.25)
  return { cab: c, x: wx, y: wy, z: nb.z, rot: c.rot }
}
// ---------- Baskets in cube storage shelves ----------
export const isBasket = (it) => it.kind === 'decor' && it.props?.model === 'basket'
/** Layout of a cube storage shelf (storage, model 'cubes'): cell sizes, the floor height of each row, the centre of each column. */
export function cubeGrid(it) {
  const p = it.props || {}
  if (it.kind !== 'storage' || p.model !== 'cubes') return null
  const cols = Math.max(1, p.cols | 0 || 2), rows = Math.max(1, p.rows | 0 || 2)
  const T = 1.5, t = 0.6
  const cw = (it.w - 2 * T - (cols - 1) * t) / cols, ch = (it.h - 2 * T - (rows - 1) * t) / rows
  return {
    cols, rows, T, t, cw, ch,
    floors: Array.from({ length: rows }, (_, k) => T + k * (ch + t)),
    xs: Array.from({ length: cols }, (_, c) => -it.w / 2 + T + c * (cw + t) + cw / 2),
  }
}
/** True if basket `b` sits on one of the floors inside cube shelf `shelf`. */
export function inCube(b, shelf) {
  if (!isBasket(b)) return false
  const g = cubeGrid(shelf)
  if (!g || b.h > g.ch + 0.3) return false
  const rel = b.z - shelf.z
  if (!g.floors.some((f) => Math.abs(rel - f) < 0.6)) return false
  return corners(b).every(([x, y]) => { const [lx, lz] = worldToLocal(shelf, x, y); return Math.abs(lx) <= shelf.w / 2 + 0.3 && Math.abs(lz) <= shelf.d / 2 + 2 })
}
/** The cube shelf a basket is sitting in, if any. */
export const cubeHost = (b, items) => items.find((o) => o.id !== b.id && inCube(b, o)) || null
/**
 * A basket over a cube shelf goes into the cubby nearest to it: the row closest to its current height
 * (so it stays on the row it is on), the column under it, front flush. Returns null to rest on top instead.
 */
export function cubeSlot(it, x, y, items) {
  if (!isBasket(it)) return null
  for (const o of items) {
    if (o.id === it.id || o.hidden) continue
    const g = cubeGrid(o)
    if (!g || it.h > g.ch + 0.3 || it.w > g.cw + 0.5) continue
    const [lx, lz] = worldToLocal(o, x, y)
    if (Math.abs(lx) > o.w / 2 || Math.abs(lz) > o.d / 2 + 2) continue
    const rel = it.z - o.z
    let best = 0
    for (let k = 1; k < g.rows; k++) if (Math.abs(g.floors[k] - rel) < Math.abs(g.floors[best] - rel)) best = k
    if (Math.abs(o.h - rel) < Math.abs(g.floors[best] - rel)) return null // it is up on top of the shelf
    let col = 0
    for (let c = 1; c < g.cols; c++) if (Math.abs(g.xs[c] - lx) < Math.abs(g.xs[col] - lx)) col = c
    const fz = it.d <= o.d ? o.d / 2 - it.d / 2 - 0.3 : -o.d / 2 + it.d / 2
    const [wx, wy] = localToWorld(o, g.xs[col], fz)
    return { shelf: o, z: o.z + g.floors[best], x: wx, y: wy, rot: o.rot, row: best }
  }
  return null
}
export function vext(it, design) {
  const t = hasCountertop(it) ? design?.countertop?.thickness ?? 1.5 : 0
  return [it.z, it.z + it.h + t]
}
export const topOf = (it, design) => vext(it, design)[1]

function project(cs, ax, ay) {
  let mn = Infinity, mx = -Infinity
  for (const [x, y] of cs) { const p = x * ax + y * ay; if (p < mn) mn = p; if (p > mx) mx = p }
  return [mn, mx]
}
/** Separating-axis test for two convex quads. Returns penetration depth (0 = not overlapping). */
export function polyOverlap(ca, cb) {
  let minPen = Infinity
  for (const cs of [ca, cb]) {
    for (let i = 0; i < 2; i++) {
      const [x1, y1] = cs[i], [x2, y2] = cs[i + 1]
      const len = Math.hypot(x2 - x1, y2 - y1) || 1
      const ax = (x2 - x1) / len, ay = (y2 - y1) / len
      const [a0, a1] = project(ca, ax, ay), [b0, b1] = project(cb, ax, ay)
      const pen = Math.min(a1, b1) - Math.max(a0, b0)
      if (pen <= 0) return 0
      if (pen < minPen) minPen = pen
    }
  }
  return minPen
}
const isChairish = (it) => it.kind === 'chair'
export function exemptPair(a, b) {
  if (a.kind === 'rug' || b.kind === 'rug') return true
  if (a.kind === 'counter' || b.kind === 'counter') return true
  if ((isChairish(a) && b.kind === 'table') || (isChairish(b) && a.kind === 'table')) return true
  return false
}
export function collides(a, b, design) {
  if (a.id === b.id || exemptPair(a, b)) return false
  if (inNiche(a, b) || inNiche(b, a)) return false
  if (inCube(a, b) || inCube(b, a)) return false
  const [a0, a1] = vext(a, design), [b0, b1] = vext(b, design)
  if (Math.min(a1, b1) - Math.max(a0, b0) <= EPS) return false
  return polyOverlap(corners(a), corners(b)) > EPS
}
function segHitsPoly(seg, cs) {
  const [x1, y1, x2, y2] = seg
  // segment midpoint or either end inside the polygon?
  const inPoly = (px, py) => { let s = 0; for (let i = 0; i < 4; i++) { const [ax, ay] = cs[i], [bx, by] = cs[(i + 1) % 4]; const c = (bx - ax) * (py - ay) - (by - ay) * (px - ax); if (Math.abs(c) < 1e-6) continue; if (s === 0) s = Math.sign(c); else if (Math.sign(c) !== s) return false } return true }
  const shrink = (px, py) => inPoly(px, py)
  for (const f of [0.02, 0.5, 0.98]) if (shrink(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f)) {
    // ignore contact along the polygon's own edge
    const c = [cs[0][0] + cs[2][0], cs[0][1] + cs[2][1]].map((v) => v / 2)
    const px = x1 + (x2 - x1) * f, py = y1 + (y2 - y1) * f
    const q = [c[0] + (px - c[0]) * 1.0, c[1] + (py - c[1]) * 1.0]
    let inner = true
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = cs[i], [bx, by] = cs[(i + 1) % 4]
      const len = Math.hypot(bx - ax, by - ay) || 1
      const dist = Math.abs((bx - ax) * (q[1] - ay) - (by - ay) * (q[0] - ax)) / len
      if (dist < 0.25) { inner = false; break }
    }
    if (inner) return true
  }
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = cs[i], [bx, by] = cs[(i + 1) % 4]
    const d = (x2 - x1) * (by - ay) - (y2 - y1) * (bx - ax)
    if (Math.abs(d) < 1e-9) continue
    const t = ((ax - x1) * (by - ay) - (ay - y1) * (bx - ax)) / d
    const u = ((ax - x1) * (y2 - y1) - (ay - y1) * (x2 - x1)) / d
    if (t > 0.01 && t < 0.99 && u > 0.01 && u < 0.99) return true
  }
  return false
}
/** Footprint fully inside the rooms in view, not through a wall, and between floor and ceiling. */
export function inBounds(it, space) {
  const low = Math.min(0, ...(space.rooms || []).map((r) => r.floorZ || 0)) // a sunken room (side entrance) goes lower
  if (it.z < low - 0.06 || it.z + it.h > space.h + 0.06) return false
  const b = aabb(it)
  for (const r of space.rects) {
    if (b.minX >= r.x0 - 0.06 && b.minY >= r.y0 - 0.06 && b.maxX <= r.x1 + 0.06 && b.maxY <= r.y1 + 0.06) return true
  }
  if (space.rects.length < 2) return false
  // spans several rectangles (through a doorway): sample the footprint every 2"
  const nx = Math.max(1, Math.ceil(it.w / 2)), nz = Math.max(1, Math.ceil(it.d / 2))
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const [x, y] = localToWorld(it, -it.w / 2 + (it.w * i) / nx, -it.d / 2 + (it.d * j) / nz)
    if (!insideSpace(space, x, y, 0.06)) return false
  }
  if (space.barriers.length) { const cs = corners(it); for (const s of space.barriers) if (segHitsPoly(s, cs)) return false }
  return true
}
/** Keep an object inside the space: if it is out of bounds, pull it into the room under its centre. */
export function clampToRoom(it, x, y, space) {
  if (inBounds({ ...it, x, y, z: Math.max(Math.min(0, it.z), Math.min(it.z, space.h - it.h)) }, space)) return [x, y]
  const r = rectAt(space, x, y, 0.06, true) || nearestRoomRect(space, x, y)
  if (!r) return [x, y]
  const b = aabb({ ...it, x: 0, y: 0 })
  return [
    Math.min(Math.max(x, r.x0 - b.minX), Math.max(r.x0 - b.minX, r.x1 - b.maxX)),
    Math.min(Math.max(y, r.y0 - b.minY), Math.max(r.y0 - b.minY, r.y1 - b.maxY)),
  ]
}
/** Can you walk in a straight line from one point to another without crossing a wall? */
export function pathClear(space, x0, y0, x1, y1) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.5))
  for (let i = 0; i <= n; i++) if (!insideSpace(space, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 0.06)) return false
  return true
}
/** The room an object (or point) belongs to. */
export const roomOf = (house, it) => roomAt(house, it.x, it.y)
/** The room the design tools should focus on: the one holding the table, else the kitchen, else the first. */
export function focusRoom(space, items = []) {
  const t = items.find((i) => i.kind === 'table' && !i.hidden)
  const r = t && space.rooms.find((r) => t.x >= r.x && t.x <= r.x + r.w && t.y >= r.y && t.y <= r.y + r.d)
  return r || space.rooms.find((r) => r.type === 'kitchen') || space.rooms.find((r) => r.type === 'dining') || space.rooms[0]
}
export function findCollisions(items, design) {
  const out = []
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    if (collides(items[i], items[j], design)) out.push([items[i], items[j]])
  }
  return out
}
/** True if every "moving" item is in bounds and clear of all "others". */
export function canPlace(moving, others, design) {
  for (const m of moving) {
    if (!inBounds(m, design.room)) return false
    for (const o of others) if (collides(m, o, design)) return false
  }
  for (let i = 0; i < moving.length; i++) for (let j = i + 1; j < moving.length; j++) if (collides(moving[i], moving[j], design)) return false
  return true
}

// ---------- Snapping ----------
export function snapPosition(it, x, y, others, design, ui) {
  const space = design.room
  const guides = []
  const b0 = aabb({ ...it, x: 0, y: 0 })
  const T = 2.5
  if (ui.snapGrid && ui.gridSize > 0) {
    const g = ui.gridSize
    const aligned = Math.abs(normDeg(it.rot) % 90) < 0.01
    if (aligned) {
      x = Math.round((x + b0.minX) / g) * g - b0.minX
      y = Math.round((y + b0.minY) / g) * g - b0.minY
    } else { x = Math.round(x / g) * g; y = Math.round(y / g) * g }
  }
  if (ui.snapObjects) {
    let bestX = null, bestY = null
    const mine = { minX: x + b0.minX, maxX: x + b0.maxX, minY: y + b0.minY, maxY: y + b0.maxY }
    for (const o of others) {
      if (o.kind === 'rug' || o.hidden) continue
      const ob = aabb(o)
      const nearY = mine.minY < ob.maxY + 30 && mine.maxY > ob.minY - 30
      const nearX = mine.minX < ob.maxX + 30 && mine.maxX > ob.minX - 30
      if (nearY) for (const line of [ob.minX, ob.maxX]) for (const [edge, off] of [[mine.minX, b0.minX], [mine.maxX, b0.maxX]]) {
        const dlt = Math.abs(edge - line)
        if (dlt < T && (!bestX || dlt < bestX.dlt)) bestX = { dlt, x: line - off, line, a: Math.min(ob.minY, mine.minY), b: Math.max(ob.maxY, mine.maxY) }
      }
      if (nearX) for (const line of [ob.minY, ob.maxY]) for (const [edge, off] of [[mine.minY, b0.minY], [mine.maxY, b0.maxY]]) {
        const dlt = Math.abs(edge - line)
        if (dlt < T && (!bestY || dlt < bestY.dlt)) bestY = { dlt, y: line - off, line, a: Math.min(ob.minX, mine.minX), b: Math.max(ob.maxX, mine.maxX) }
      }
    }
    if (bestX) { x = bestX.x; guides.push({ x1: bestX.line, y1: bestX.a, x2: bestX.line, y2: bestX.b }) }
    if (bestY) { y = bestY.y; guides.push({ x1: bestY.a, y1: bestY.line, x2: bestY.b, y2: bestY.line }) }
  }
  if (ui.snapWalls) {
    const W = 3
    const r = rectAt(space, x, y, 0.06, true)
    if (r) {
      if (Math.abs(x + b0.minX - r.x0) < W) x = r.x0 - b0.minX
      else if (Math.abs(x + b0.maxX - r.x1) < W) x = r.x1 - b0.maxX
      if (Math.abs(y + b0.minY - r.y0) < W) y = r.y0 - b0.minY
      else if (Math.abs(y + b0.maxY - r.y1) < W) y = r.y1 - b0.maxY
    }
  }
  // Dropping a microwave over a cabinet hole: centre it in the hole, front flush with the cabinet, facing out.
  const nb = nicheSlot(it, x, y, others)
  let rot
  if (nb) { x = nb.x; y = nb.y; rot = nb.rot }
  // a basket over a cube shelf slides into the nearest cubby
  const cs = cubeSlot(it, x, y, others)
  if (cs) { x = cs.x; y = cs.y; rot = cs.rot }
  ;[x, y] = clampToRoom(rot != null ? { ...it, rot } : it, x, y, space)
  return { x, y, guides, rot }
}

/** Height of the surface a counter-mounted item would rest on at (x, y). */
export function surfaceBelow(it, x, y, items, design) {
  // A microwave over a cabinet with an appliance hole drops into the hole instead of onto the counter.
  const nb = nicheBelow(it, x, y, items)
  if (nb) return nb.z
  const cs = cubeSlot(it, x, y, items)
  if (cs) return cs.z
  let best = 0
  for (const o of items) {
    if (o.id === it.id || o.hidden) continue
    const supports = hasCountertop(o) || o.kind === 'table' || o.kind === 'counter' || o.kind === 'storage' || o.kind === 'shelf' ||
      (o.kind === 'cabinet' && o.props.sub !== 'tall' && o.mount !== 'wall')
    if (!supports) continue
    const [lx, lz] = worldToLocal(o, x, y)
    if (Math.abs(lx) <= o.w / 2 && Math.abs(lz) <= o.d / 2) {
      const t = topOf(o, design)
      if (t > best && t < 60) best = t
    }
  }
  return best
}
/** Small things resting on top of `host` — they travel with it. */
export function ridersOf(host, items, design) {
  if (!['table', 'cabinet', 'counter', 'storage', 'dishwasher'].includes(host.kind)) return []
  const t = topOf(host, design)
  return items.filter((o) => {
    if (o.id === host.id || o.mount !== 'counter' || o.locked) return false
    if (inNiche(o, host)) return true // the microwave in its cabinet hole moves with the cabinet
    if (inCube(o, host)) return true // and baskets move with their cube shelf
    if (Math.abs(o.z - t) > 1.5) return false
    const [lx, lz] = worldToLocal(host, o.x, o.y)
    return Math.abs(lx) <= host.w / 2 && Math.abs(lz) <= host.d / 2
  })
}

// ---------- Rays & clearances ----------
function raySeg(ox, oy, dx, dy, x1, y1, x2, y2) {
  const sx = x2 - x1, sy = y2 - y1
  const den = dx * sy - dy * sx
  if (Math.abs(den) < 1e-9) return null
  const t = ((x1 - ox) * sy - (y1 - oy) * sx) / den
  const u = ((x1 - ox) * dy - (y1 - oy) * dx) / den
  return t >= -1e-6 && u >= 0 && u <= 1 ? t : null
}
/** Where a ray leaves the space (walking through doorways into other rooms in view). */
function exitRay(space, ox, oy, dx, dy) {
  const len = Math.hypot(dx, dy) || 1
  let r = rectAt(space, ox + (dx / len) * 0.01, oy + (dy / len) * 0.01, 0.06)
  if (!r) return { t: 0, x: ox, y: oy }
  let t = 0
  for (let guard = 0; guard < 40; guard++) {
    const tx = dx > 1e-9 ? (r.x1 - ox) / dx : dx < -1e-9 ? (r.x0 - ox) / dx : Infinity
    const ty = dy > 1e-9 ? (r.y1 - oy) / dy : dy < -1e-9 ? (r.y0 - oy) / dy : Infinity
    const te = Math.max(t, Math.min(tx, ty))
    const px = ox + dx * te, py = oy + dy * te
    const nx = px + (dx / len) * 0.03, ny = py + (dy / len) * 0.03
    let next = null
    for (const q of space.rects) if (q !== r && nx >= q.x0 && nx <= q.x1 && ny >= q.y0 && ny <= q.y1) { next = q; break }
    if (!next) return { t: te, x: px, y: py }
    r = next; t = te
  }
  return { t, x: ox + dx * t, y: oy + dy * t }
}
export function rayHit(ox, oy, dx, dy, obstacles, space) {
  let best = Infinity, id = 'wall'
  // walls stop the ray; an open side does not (it reports as "open")
  const ex = exitRay(space, ox, oy, dx, dy)
  best = ex.t
  if (isOpenAt(space, ex.x, ex.y)) id = 'open'
  for (const o of obstacles) {
    const cs = o.cs || (o.cs = corners(o))
    for (let i = 0; i < 4; i++) {
      const [x1, y1] = cs[i], [x2, y2] = cs[(i + 1) % 4]
      const t = raySeg(ox, oy, dx, dy, x1, y1, x2, y2)
      if (t != null && t < best) { best = t; id = o.id }
    }
  }
  if (id === 'open') return { dist: Infinity, edge: Math.max(0, best), id }
  return { dist: Math.max(0, best), id }
}
const SIDES = [
  { side: 'front', n: [0, 1] }, { side: 'back', n: [0, -1] },
  { side: 'right', n: [1, 0] }, { side: 'left', n: [-1, 0] },
]
/** Clear distance from each side of `it` to the nearest wall or object. */
export function clearancesFor(it, items, design, { ignoreChairs = false } = {}) {
  const [z0, z1] = vext(it, design)
  const obstacles = items.filter((o) => {
    if (o.id === it.id || o.kind === 'rug' || o.hidden) return false
    if (ignoreChairs && o.kind === 'chair') return false
    if (exemptPair(it, o)) return false
    const [a, b] = vext(o, design)
    return Math.min(z1, b) - Math.max(z0, a) > EPS
  }).map((o) => ({ id: o.id, cs: corners(o) }))
  const c = Math.cos(rad(it.rot)), s = Math.sin(rad(it.rot))
  return SIDES.map(({ side, n }) => {
    const half = n[0] ? it.w / 2 : it.d / 2
    const span = n[0] ? it.d / 2 : it.w / 2
    const dir = [n[0] * c + n[1] * s, -n[0] * s + n[1] * c]
    let best = null
    for (const f of [0, -0.85, 0.85]) {
      const lx = n[0] ? n[0] * half : f * span
      const lz = n[1] ? n[1] * half : f * span
      const [ox, oy] = localToWorld(it, lx, lz)
      const hit = rayHit(ox + dir[0] * 0.01, oy + dir[1] * 0.01, dir[0], dir[1], obstacles, design.room)
      const len = isFinite(hit.dist) ? hit.dist : hit.edge
      if (!best || hit.dist < best.dist - 0.01) best = { ...hit, from: [ox, oy], to: [ox + dir[0] * len, oy + dir[1] * len] }
    }
    return { side, ...best }
  })
}

// ---------- Access zones ----------
const ZONE_NEED = { sink: 30, dishwasher: 30, fridge: 30, range: 30, door: 30, toilet: 21, stairs: 36 }
const zoneKind = (it) => (it.kind === 'cabinet' && it.props.sub === 'sink' ? 'sink' : ['dishwasher', 'fridge', 'range', 'stairs'].includes(it.kind) ? it.kind : it.kind === 'bath' && it.props.model === 'toilet' ? 'toilet' : null)
const ZONE_LABEL = { sink: 'the sink', dishwasher: 'the dishwasher', fridge: 'the refrigerator', range: 'the range', door: 'the door', toilet: 'the toilet', stairs: 'the stairs' }

export function accessZones(design) {
  const zones = []
  for (const it of design.items) {
    const k = zoneKind(it)
    if (!k || it.hidden) continue
    const need = ZONE_NEED[k]
    const [cx, cy] = localToWorld(it, 0, it.d / 2 + need / 2)
    const z = { id: 'zone-' + it.id, ownerId: it.id, kind: k, label: ZONE_LABEL[k], name: it.name, need, x: cx, y: cy, w: it.w, d: need, rot: it.rot }
    z.cs = corners(z)
    zones.push(z)
  }
  const space = design.room
  for (const dr of space.doors) {
    const need = ZONE_NEED.door
    const rot = Math.round(normDeg(deg(Math.atan2(dr.n[0], dr.n[1]))))
    const z = { id: 'zone-' + dr.id, ownerId: dr.openingId, kind: 'door', label: dr.ext ? 'the outside door' : 'the door', name: 'Door', need, w: dr.width, d: need, rot,
      x: dr.x + dr.n[0] * need / 2, y: dr.y + dr.n[1] * need / 2, seed: dr.outer }
    z.cs = corners(z)
    zones.push(z)
  }
  return zones
}

// ---------- Circulation grid ----------
export const WALK_CELL = 3
export const WALK_RADIUS = 12 // ≈ 22" minimum passage
export function walkGrid(design) {
  const { room: space, items } = design
  const cell = WALK_CELL
  // line the grid up with the first room so a room checks the same whichever rooms are shown with it
  const a0 = space.rects[0] || space
  const ox = a0.x0 + Math.floor((space.x0 - a0.x0) / cell) * cell, oy = a0.y0 + Math.floor((space.y0 - a0.y0) / cell) * cell
  const cols = Math.ceil((space.x1 - ox) / cell), rows = Math.ceil((space.y1 - oy) / cell)
  const cx = (c) => ox + (c + 0.5) * cell, cy = (r) => oy + (r + 0.5) * cell
  const blocked = new Uint8Array(cols * rows)
  const outside = new Uint8Array(cols * rows)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!insideSpace(space, cx(c), cy(r), 0)) { outside[r * cols + c] = 1; blocked[r * cols + c] = 1 }
  // stairs are walked on, so they carry the walkway (from a side door up into the room) rather than block it
  const obs = items.filter((o) => !o.hidden && o.kind !== 'rug' && o.kind !== 'light' && o.kind !== 'stairs' && o.z < 60 && o.z + o.h > 2)
  for (const o of obs) {
    const b = aabb(o)
    const c0 = Math.max(0, Math.floor((b.minX - ox) / cell)), c1 = Math.min(cols - 1, Math.floor((b.maxX - ox) / cell))
    const r0 = Math.max(0, Math.floor((b.minY - oy) / cell)), r1 = Math.min(rows - 1, Math.floor((b.maxY - oy) / cell))
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const [lx, lz] = worldToLocal(o, cx(c), cy(r))
      if (Math.abs(lx) <= o.w / 2 && Math.abs(lz) <= o.d / 2) blocked[r * cols + c] = 1
    }
  }
  const R = Math.ceil(WALK_RADIUS / cell)
  const walk = new Uint8Array(cols * rows)
  const stripCache = new Map()
  const solid = (c, r) => {
    const out = c < 0 || r < 0 || c >= cols || r >= rows
    const i = r * cols + c
    if (out || outside[i]) {
      const key = c * 100003 + r
      if (!stripCache.has(key)) stripCache.set(key, !inOpenStrip(space, cx(c), cy(r), WALK_RADIUS + cell * 2))
      return stripCache.get(key)
    }
    return blocked[i] === 1
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (blocked[r * cols + c]) continue
    let ok = true
    for (let dr = -R; dr <= R && ok; dr++) for (let dc = -R; dc <= R; dc++) {
      if (Math.hypot(dr, dc) * cell >= WALK_RADIUS) continue
      if (solid(c + dc, r + dr)) { ok = false; break }
    }
    if (ok) walk[r * cols + c] = 1
  }
  // flood fill from the open sides and from doors
  const reach = new Uint8Array(cols * rows)
  const queue = []
  const seed = (c, r) => { const i = r * cols + c; if (c >= 0 && r >= 0 && c < cols && r < rows && walk[i] && !reach[i]) { reach[i] = 1; queue.push(i) } }
  let seeded = false
  const edgeDepth = (R + 1) * cell
  // people arrive from an open side (another room), else through a door
  for (const e of space.openEdges) {
    if (e.b - e.a < 18) continue
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = cx(c), y = cy(r)
      const along = e.axis === 'h' ? x : y
      if (along < e.a || along > e.b) continue
      const into = e.axis === 'h' ? (e.at - y) * e.n[1] : (e.at - x) * e.n[0]
      if (into >= 0 && into <= edgeDepth) seed(c, r)
    }
    seeded = true
  }
  const inPoly = (z, x, y) => { const [lx, lz] = worldToLocal(z, x, y); return Math.abs(lx) <= z.w / 2 && Math.abs(lz) <= z.d / 2 }
  const zones = accessZones(design)
  // ...and through any door from a room that is not in view (or from outside)
  const doorZones = zones.filter((z) => z.kind === 'door')
  for (const z of doorZones) if (z.seed || (!seeded && !doorZones.some((q) => q.seed))) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (inPoly(z, cx(c), cy(r))) seed(c, r)
    z.seeded = true
  }
  if (doorZones.some((z) => z.seeded)) seeded = true
  if (!seeded) for (let i = 0; i < walk.length; i++) if (walk[i]) { reach[i] = 1 }
  while (queue.length) {
    const i = queue.pop()
    const c = i % cols, r = (i - c) / cols
    seed(c + 1, r); seed(c - 1, r); seed(c, r + 1); seed(c, r - 1)
  }
  let free = 0, reachN = 0
  for (let i = 0; i < blocked.length; i++) { if (!blocked[i]) free++; if (reach[i]) reachN++ }
  void outside
  const zoneReach = {}
  for (const z of zones) {
    let ok = false
    // a person standing in the zone: any reachable cell whose body circle touches the zone
    const b = aabb(z)
    const c0 = Math.max(0, Math.floor((b.minX - 6 - ox) / cell)), c1 = Math.min(cols - 1, Math.floor((b.maxX + 6 - ox) / cell))
    const r0 = Math.max(0, Math.floor((b.minY - 6 - oy) / cell)), r1 = Math.min(rows - 1, Math.floor((b.maxY + 6 - oy) / cell))
    for (let r = r0; r <= r1 && !ok; r++) for (let c = c0; c <= c1; c++) {
      if (reach[r * cols + c] && inPoly({ ...z, w: z.w + 8, d: z.d + 8 }, cx(c), cy(r))) { ok = true; break }
    }
    zoneReach[z.id] = ok
  }
  return { ox, oy, cols, rows, cell, blocked, walk, reach, freeArea: free * cell * cell, reachArea: reachN * cell * cell, zoneReach, zones }
}

// ---------- Dining ----------
export const seatsOf = (it) => (it.kind === 'chair' ? it.props.seats || 1 : 0)
export function tableCapacity(t) {
  if (t.props.shape === 'round') return Math.max(1, Math.floor((Math.PI * Math.min(t.w, t.d)) / 24))
  const long = Math.max(t.w, t.d), short = Math.min(t.w, t.d)
  return Math.floor(long / 23) * 2 + (short >= 30 ? 2 : short >= 26 && long >= 60 ? 2 : 0)
}
function distToTable(t, x, y) {
  const [lx, lz] = worldToLocal(t, x, y)
  if (t.props.shape === 'round') return Math.hypot(lx, lz) - Math.min(t.w, t.d) / 2
  const dx = Math.max(Math.abs(lx) - t.w / 2, 0), dz = Math.max(Math.abs(lz) - t.d / 2, 0)
  return Math.hypot(dx, dz) - (dx === 0 && dz === 0 ? Math.min(t.w / 2 - Math.abs(lx), t.d / 2 - Math.abs(lz)) : 0)
}
export function chairsAt(table, items) {
  return items.filter((c) => c.kind === 'chair' && !c.hidden && distToTable(table, c.x, c.y) <= c.d / 2 + 9)
}

/** Chair placements (world x, y, rot) around a table. mode: 'ends' | 'sides' | 'wall' (one long side free) */
export function chairSlots(table, n, chair, mode = 'ends') {
  const off = chair.d / 2 - TUCK
  const local = []
  if (table.props.shape === 'round') {
    const r = Math.min(table.w, table.d) / 2 + off
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.PI / n; local.push([Math.sin(a) * r, Math.cos(a) * r]) }
  } else {
    const longIsW = table.w >= table.d
    const L = longIsW ? table.w : table.d, S = longIsW ? table.d : table.w
    const put = (along, across) => local.push(longIsW ? [along, across] : [across, along])
    let ends = mode === 'ends' ? Math.min(2, n) : mode === 'wall' ? Math.min(2, n) : 0
    let sideA, sideB
    if (mode === 'wall') { sideA = n - ends; sideB = 0 } else { sideA = Math.ceil((n - ends) / 2); sideB = n - ends - sideA }
    const spread = (k, sign) => { for (let i = 0; i < k; i++) put(((i + 0.5) / k - 0.5) * L, sign * (S / 2 + off)) }
    spread(sideA, 1); spread(sideB, -1)
    if (ends >= 1) put(-(L / 2 + off), 0)
    if (ends >= 2) put(L / 2 + off, 0)
  }
  const c = Math.cos(rad(table.rot)), s = Math.sin(rad(table.rot))
  return local.map(([lx, lz]) => {
    const [x, y] = localToWorld(table, lx, lz)
    // chair's front (+Z) should point at the table centre
    let ux = -lx, uz = -lz
    if (table.props.shape !== 'round') { if (Math.abs(lz) > table.d / 2) ux = 0; else uz = 0 }
    const wx = ux * c + uz * s, wy = -ux * s + uz * c
    return { x, y, rot: Math.round(normDeg(deg(Math.atan2(wx, wy))) * 100) / 100 }
  })
}

/** Free distance behind a (tucked) chair, measured from its back edge. */
export function chairPullback(chair, items, design) {
  const obstacles = items.filter((o) => o.id !== chair.id && o.kind !== 'rug' && o.kind !== 'table' && !o.hidden && o.z < 36 && o.z + o.h > 2)
    .map((o) => ({ id: o.id, cs: corners(o) }))
  let best = null
  for (const f of [-0.4, 0, 0.4]) {
    const [ox, oy] = localToWorld(chair, f * chair.w, -chair.d / 2 - 0.05)
    const [bx, by] = localToWorld(chair, f * chair.w, -chair.d / 2 - 1.05)
    const hit = rayHit(ox, oy, bx - ox, by - oy, obstacles, design.room)
    const len = isFinite(hit.dist) ? hit.dist : hit.edge
    if (!best || hit.dist < best.dist) best = { ...hit, from: [ox, oy], to: [ox + (bx - ox) * len, oy + (by - oy) * len] }
  }
  return best
}

// ---------- Validation ----------
export function validate(design) {
  const { items, room: space } = design
  const live = items.filter((i) => !i.hidden)
  const issues = []
  const byId = Object.fromEntries(items.map((i) => [i.id, i]))
  const add = (level, msg, ids = [], extra = {}) => issues.push({ level, msg, ids, ...extra })

  const multi = space.rooms.length > 1
  for (const it of live) if (!inBounds(it, space)) add('error', `${it.name} ${multi ? 'goes through a wall or outside the rooms in view' : 'extends outside the room'}.`, [it.id], { code: 'bounds' })
  const collisions = findCollisions(live, design)
  for (const [a, b] of collisions) add('error', `${a.name} overlaps ${b.name}.`, [a.id, b.id], { code: 'collision' })

  const grid = walkGrid(design)
  const zones = grid.zones
  for (const z of zones) {
    const blockers = live.filter((o) => o.id !== z.ownerId && o.kind !== 'rug' && o.z < 34 && o.z + o.h > 2 && polyOverlap(corners(o), z.cs) > 0.75)
    z.blocked = blockers.length > 0
    for (const o of blockers) {
      const owner = byId[z.ownerId]
      let clear = null
      if (owner) {
        const cl = clearancesFor(owner, [o], design).find((c) => c.side === 'front')
        clear = cl && cl.id === o.id ? cl.dist : null
      }
      const movable = o.kind === 'chair'
      add(movable ? 'warn' : 'error',
        `${o.name} ${movable ? 'sits in front of' : 'blocks'} ${z.label}${clear != null ? ` — ${Math.round(clear)}" clear, ${z.need}" needed` : ` (needs ${z.need}" clear)`}.`,
        [o.id, z.ownerId].filter((id) => byId[id]), { code: 'zone', fix: o.kind === 'chair' || o.kind === 'table' ? 'dining' : null })
    }
    if (!z.blocked && !grid.zoneReach[z.id]) {
      add('error', `No walkway at least 22" wide reaches ${z.label}.`, byId[z.ownerId] ? [z.ownerId] : [], { code: 'reach', fix: 'dining' })
      z.unreachable = true
    }
  }

  // dining
  const tables = live.filter((i) => i.kind === 'table')
  const chairs = live.filter((i) => i.kind === 'chair')
  let seated = 0
  const tableInfo = []
  const chairInfo = {}
  const diningRoom = space.rooms.some((r) => r.type === 'kitchen' || r.type === 'dining')
  if (!tables.length && diningRoom) add('warn', `No dining table yet — the brief calls for seating for ${SEATS_REQUIRED}.`, [], { code: 'seats', fix: 'dining' })
  for (const t of tables) {
    const mine = chairsAt(t, live)
    const seats = mine.reduce((s, c) => s + seatsOf(c), 0)
    seated += seats
    const cap = tableCapacity(t)
    const sides = clearancesFor(t, live, design, { ignoreChairs: true })
    tableInfo.push({ id: t.id, seats, cap, sides })
    if (seats > cap) add('warn', `${t.name} has ${seats} seats but comfortably fits ${cap} (allow about 24" of edge per person).`, [t.id], { code: 'capacity' })
    for (const c of mine) {
      const pb = chairPullback(c, live, design)
      chairInfo[c.id] = pb
      if (c.props.style === 'banquette' || c.props.style === 'bench') continue
      const what = pb.id === 'wall' ? 'the wall' : byId[pb.id]?.name || 'an object'
      if (pb.dist < 8) add('error', `${c.name} can't be pulled out — only ${Math.round(pb.dist)}" to ${what} (18" needed to sit down).`, [c.id], { code: 'pull', fix: 'dining' })
      else if (pb.dist < 16) add('warn', `${c.name} is tight — ${Math.round(pb.dist)}" behind it to ${what} (18" is comfortable).`, [c.id], { code: 'pull', fix: 'dining' })
    }
  }
  if (tables.length && seated < SEATS_REQUIRED) add('warn', `Dining seats: ${seated} of ${SEATS_REQUIRED} required.`, tables.map((t) => t.id), { code: 'seats', fix: 'dining' })
  const loose = chairs.filter((c) => !tables.some((t) => chairsAt(t, [c]).length))

  const errors = issues.filter((i) => i.level === 'error').length
  const warns = issues.filter((i) => i.level === 'warn').length
  const collidingIds = new Set(collisions.flatMap(([a, b]) => [a.id, b.id]))
  for (const i of issues) if (i.code === 'bounds') i.ids.forEach((id) => collidingIds.add(id))
  return { issues, errors, warns, grid, zones, tableInfo, chairInfo, seated, looseChairs: loose.length, collidingIds, dining: diningRoom || tables.length > 0 }
}

// ---------- Auto-arrange ----------
const TABLE_FALLBACKS = [
  null, // keep the current table
  { type: 'table-rect', w: 60, d: 34 }, { type: 'table-rect', w: 60, d: 30 }, { type: 'table-rect', w: 54, d: 30 },
  { type: 'table-round', w: 48, d: 48 }, { type: 'table-round', w: 44, d: 44 },
]

/**
 * Searches for a practical six-seat dining arrangement around everything else in the room.
 * Returns { items, note } or null.
 */
export function suggestDining(design, { seats = SEATS_REQUIRED, allowSwap = true } = {}) {
  const { items, room: space } = design
  const F = focusRoom(space, items)
  const room = space
  const curTable = items.find((i) => i.kind === 'table' && !i.locked)
  const curChairs = items.filter((i) => i.kind === 'chair' && !i.locked && (i.props.seats || 1) === 1)
  const proto = curChairs[0] || makeItem('chair-windsor')
  const riders = curTable ? ridersOf(curTable, items, design) : []
  const skip = new Set([curTable?.id, ...curChairs.map((c) => c.id), ...riders.map((r) => r.id)])
  const others = items.filter((i) => !skip.has(i.id) && !i.hidden)
  const solids = others.filter((o) => o.kind !== 'rug')
  const zones = accessZones({ ...design, items: others })
  const floorObs = solids.filter((o) => o.z < 36 && o.z + o.h > 2).map((o) => ({ id: o.id, cs: corners(o) }))

  const tryTable = (tbl, note) => {
    let best = null
    const rots = tbl.props.shape === 'round' || tbl.w === tbl.d ? [0] : [0, 90]
    const modes = tbl.props.shape === 'round' ? ['round'] : ['ends', 'sides']
    for (const rot of rots) for (const mode of modes) {
      const t0 = { ...tbl, rot, x: 0, y: 0 }
      if (mode === 'sides' && Math.max(tbl.w, tbl.d) < 22 * Math.ceil(seats / 2)) continue
      const slots0 = chairSlots(t0, seats, proto, mode)
      // bounding box of the whole set, to limit the scan
      const all = [t0, ...slots0.map((s) => ({ ...proto, ...s }))]
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
      for (const a of all) { const b = aabb(a); minX = Math.min(minX, b.minX); maxX = Math.max(maxX, b.maxX); minY = Math.min(minY, b.minY); maxY = Math.max(maxY, b.maxY) }
      const X0 = Math.max(space.x0, F.x - 30), X1 = Math.min(space.x1, F.x + F.w + 30)
      const Y0 = Math.max(space.y0, F.y - 30), Y1 = Math.min(space.y1, F.y + F.d + 30)
      for (let x = Math.ceil(X0 - minX); x <= X1 - maxX; x += 2) for (let y = Math.ceil(Y0 - minY); y <= Y1 - maxY; y += 2) {
        const t = { ...t0, x, y }
        const chairs = slots0.map((s) => ({ ...proto, id: 'c' + s.x + s.y, x: s.x + x, y: s.y + y, rot: s.rot }))
        const set = [t, ...chairs]
        let ok = true, zoneHits = 0
        for (const m of set) {
          if (!inBounds(m, room)) { ok = false; break }
          const cs = corners(m)
          for (const o of solids) if (collides(m, o, design)) { ok = false; break }
          if (!ok) break
          for (const z of zones) if (polyOverlap(cs, z.cs) > 0.75) { if (m === t) { ok = false; break } else zoneHits++ }
          if (!ok) break
        }
        if (!ok) continue
        let minPull = Infinity
        for (const c of chairs) {
          let d = Infinity
          for (const f of [-0.4, 0, 0.4]) {
            const [ox, oy] = localToWorld(c, f * c.w, -c.d / 2 - 0.05)
            const [bx, by] = localToWorld(c, f * c.w, -c.d / 2 - 1.05)
            d = Math.min(d, rayHit(ox, oy, bx - ox, by - oy, floorObs, room).dist)
          }
          minPull = Math.min(minPull, d)
          if (minPull < 8) break
        }
        if (minPull < 8) continue
        const centre = Math.hypot(x - (F.x + F.w / 2), y - (F.y + F.d / 2))
        const score = Math.min(minPull, 24) * 10 - zoneHits * 30 - centre * 0.15
        if (!best || score > best.score) best = { score, t, chairs, minPull, mode, rot }
      }
    }
    if (!best) return null
    // make sure people can still reach everything
    const placedChairs = best.chairs.map((c, i) => {
      const src = curChairs[i]
      return src ? { ...src, x: c.x, y: c.y, rot: c.rot } : makeItem(proto.type, { x: c.x, y: c.y, rot: c.rot, w: proto.w, d: proto.d, h: proto.h, props: proto.props })
    })
    const dx = best.t.x - (curTable ? curTable.x : best.t.x), dy = best.t.y - (curTable ? curTable.y : best.t.y)
    const movedRiders = riders.map((r) => (tbl.id === curTable?.id ? { ...r, x: r.x + dx, y: r.y + dy } : { ...r, x: best.t.x, y: best.t.y, z: best.t.h }))
    const extraChairs = curChairs.slice(seats)
    const newItems = [...others, ...items.filter((i) => i.hidden && !skip.has(i.id)), best.t, ...placedChairs, ...movedRiders, ...extraChairs]
    const check = validate({ ...design, items: newItems })
    return { items: newItems, minPull: best.minPull, note, errors: check.errors, warns: check.warns, tableId: best.t.id }
  }

  let fallbackResult = null
  for (const fb of allowSwap ? TABLE_FALLBACKS : [null]) {
    let tbl, note
    if (!fb) {
      if (!curTable) continue
      tbl = curTable
      note = 'Re-arranged your table and six chairs.'
    } else {
      const base = makeItem(fb.type, { w: fb.w, d: fb.d })
      tbl = curTable ? { ...base, id: curTable.id, name: curTable.name, props: { ...base.props, top: curTable.props.top, base: curTable.props.base, legs: fb.type === 'table-round' ? 'pedestal' : curTable.props.legs } } : base
      note = `Your table doesn't fit six here, so this uses a ${fb.type === 'table-round' ? `${fb.w}" round` : `${fb.w}" × ${fb.d}"`} table.`
    }
    const res = tryTable(tbl, note)
    if (res && res.errors === 0) return res
    if (res && (!fallbackResult || res.errors < fallbackResult.errors)) fallbackResult = res
  }
  return fallbackResult
}

/**
 * Space-saving alternative: a banquette against a wall, the table in front of it,
 * two chairs opposite and one at an end. Returns { items, note } or null.
 */
export function suggestBanquette(design) {
  const { items, room: space } = design
  const room = space
  const F = focusRoom(space, items)
  const curTable = items.find((i) => i.kind === 'table' && !i.locked)
  const curChairs = items.filter((i) => i.kind === 'chair' && !i.locked)
  const singles = curChairs.filter((c) => (c.props.seats || 1) === 1)
  const proto = singles[0] || makeItem('chair-windsor')
  const riders = curTable ? ridersOf(curTable, items, design) : []
  const skip = new Set([curTable?.id, ...curChairs.map((c) => c.id), ...riders.map((r) => r.id)])
  const others = items.filter((i) => !skip.has(i.id))
  const solids = others.filter((o) => o.kind !== 'rug' && !o.hidden)
  const zones = accessZones({ ...design, items: others })
  const floorObs = solids.filter((o) => o.z < 36 && o.z + o.h > 2).map((o) => ({ id: o.id, cs: corners(o) }))
  const tblBase = curTable && curTable.props.shape !== 'round' ? curTable : makeItem('table-rect', { w: 60, d: 34 })
  const L = Math.max(tblBase.w, tblBase.d), S = Math.min(tblBase.w, tblBase.d, 36)
  const bq = makeItem('banquette', { w: Math.max(L, 60) })
  const off = proto.d / 2 - TUCK
  const frames = []
  const solidSide = (side) => sideOpenFraction(space, F, side) < 0.35
  if (solidSide('E')) frames.push({ n: [-1, 0], t: [0, 1], p: (a) => [F.x + F.w, F.y + a], len: F.d })
  if (solidSide('W')) frames.push({ n: [1, 0], t: [0, 1], p: (a) => [F.x, F.y + a], len: F.d })
  if (solidSide('N')) frames.push({ n: [0, 1], t: [1, 0], p: (a) => [F.x + a, F.y], len: F.w })
  if (solidSide('S')) frames.push({ n: [0, -1], t: [1, 0], p: (a) => [F.x + a, F.y + F.d], len: F.w })
  const rotFacing = (v) => Math.round(normDeg(deg(Math.atan2(v[0], v[1]))))
  let best = null
  for (const f of frames) for (const endSign of [1, -1]) for (let a = bq.w / 2; a <= f.len - bq.w / 2; a += 2) {
    const [px, py] = f.p(a)
    const at = (dn, dt) => [px + f.n[0] * dn + f.t[0] * dt, py + f.n[1] * dn + f.t[1] * dt]
    const bench = { ...bq, rot: rotFacing(f.n) }; [bench.x, bench.y] = at(bq.d / 2, 0)
    const table = { ...tblBase, w: L, d: S, rot: Math.round(normDeg(deg(Math.atan2(-f.t[1], f.t[0])))) }; [table.x, table.y] = at(bq.d - 3 + S / 2, 0)
    const mk = (dn, dt, face) => { const c = { ...proto, id: 'c' + dn + dt, rot: rotFacing(face) }; [c.x, c.y] = at(dn, dt); return c }
    const chairs = [
      mk(bq.d - 3 + S + off, -L / 4, [-f.n[0], -f.n[1]]), mk(bq.d - 3 + S + off, L / 4, [-f.n[0], -f.n[1]]),
      mk(bq.d - 3 + S / 2, endSign * (L / 2 + off), [-endSign * f.t[0], -endSign * f.t[1]]),
    ]
    let ok = true, zoneHits = 0
    for (const m of [bench, table, ...chairs]) {
      if (!inBounds(m, room)) { ok = false; break }
      const cs = corners(m)
      for (const o of solids) if (m.kind !== 'chair' || o.kind !== 'chair') if (collides(m, o, design)) { ok = false; break }
      if (!ok) break
      for (const z of zones) if (polyOverlap(cs, z.cs) > 0.75) { if (m.kind !== 'chair' || m === bench) { ok = false; break } else zoneHits++ }
      if (!ok) break
    }
    if (!ok) continue
    let minPull = Infinity
    for (const c of chairs) for (const k of [-0.4, 0, 0.4]) {
      const [ox, oy] = localToWorld(c, k * c.w, -c.d / 2 - 0.05)
      const [bx, by] = localToWorld(c, k * c.w, -c.d / 2 - 1.05)
      minPull = Math.min(minPull, rayHit(ox, oy, bx - ox, by - oy, floorObs, room).dist)
    }
    if (minPull < 8) continue
    const score = Math.min(minPull, 30) * 10 - zoneHits * 30
    if (!best || score > best.score) best = { score, bench, table, chairs, minPull }
  }
  if (!best) return null
  const placed = best.chairs.map((c, i) => (singles[i] ? { ...singles[i], x: c.x, y: c.y, rot: c.rot } : makeItem(proto.type, { x: c.x, y: c.y, rot: c.rot, w: proto.w, d: proto.d, h: proto.h, props: proto.props })))
  const table = { ...best.table, id: curTable?.id || best.table.id }
  const movedRiders = riders.map((r) => ({ ...r, x: table.x, y: table.y, z: table.h }))
  const newItems = [...others, best.bench, table, ...placed, ...movedRiders]
  const check = validate({ ...design, items: newItems })
  return { items: newItems, minPull: best.minPull, errors: check.errors, warns: check.warns, tableId: table.id,
    note: 'Banquette against the wall seats three; two chairs face it and one sits at the end.' }
}

/** Find a sensible free position for a newly added item. */
export function findFreeSpot(it, items, design, near, roomId) {
  const space = design.room
  const room = space
  const F = (roomId && space.rooms.find((r) => r.id === roomId)) || (near && space.rooms.find((r) => near.x >= r.x && near.x <= r.x + r.w && near.y >= r.y && near.y <= r.y + r.d)) || space.rooms[0]
  const others = items.filter((o) => !o.hidden)
  if (it.mount === 'ceiling') return { x: near?.x ?? F.x + F.w / 2, y: near?.y ?? F.y + F.d / 2, z: (F.h || space.h) - it.h }
  if (it.mount === 'counter' && !near && !isBasket(it)) { // baskets start on the floor, not on a countertop
    for (const o of others) {
      if (!hasCountertop(o) && o.kind !== 'table') continue
      const t = topOf(o, design)
      if (o.x < F.x || o.x > F.x + F.w || o.y < F.y || o.y > F.y + F.d) continue
      for (const f of [0, -0.3, 0.3]) {
        const [x, y] = localToWorld(o, f * o.w, o.kind === 'table' ? 0 : -o.d / 2 + it.d / 2 + 2)
        const cand = { ...it, x, y, z: t, rot: o.kind === 'table' ? 0 : o.rot }
        if (canPlace([cand], others, design)) return { x, y, z: t, rot: cand.rot }
      }
    }
  }
  const cx = near?.x ?? F.x + F.w / 2, cy = near?.y ?? F.y + F.d / 2
  let best = null
  const tryAt = (x, y, rot = it.rot, z = it.z) => {
    const cand = { ...it, x, y, rot, z }
    ;[cand.x, cand.y] = clampToRoom(cand, x, y, room)
    if (it.mount === 'counter') cand.z = surfaceBelow(cand, cand.x, cand.y, others, design)
    if (isBasket(it)) { // over a cube shelf or cabinet hole: sit squarely in a slot, not across a divider
      const sl = cubeSlot(cand, cand.x, cand.y, others) || nicheSlot(cand, cand.x, cand.y, others)
      if (sl && Math.abs(sl.z - cand.z) < 0.01) { cand.x = sl.x; cand.y = sl.y; cand.rot = sl.rot; rot = sl.rot }
    }
    if (!canPlace([cand], others, design)) return
    const dd = Math.hypot(cand.x - cx, cand.y - cy)
    if (!best || dd < best.dd) best = { dd, x: cand.x, y: cand.y, rot, z: cand.z }
  }
  if (it.mount === 'wall' && !near) {
    // hug the walls: top wall, then left, then right
    for (let x = F.x + it.w / 2; x <= F.x + F.w - it.w / 2 && !best; x += 3) tryAt(x, F.y + it.d / 2, 0)
    for (let y = F.y + it.w / 2; y <= F.y + F.d - it.w / 2 && !best; y += 3) tryAt(F.x + it.d / 2, y, 90)
    for (let y = F.y + it.w / 2; y <= F.y + F.d - it.w / 2 && !best; y += 3) tryAt(F.x + F.w - it.d / 2, y, 270)
    if (best) return best
  }
  // nearest free spot to the target, searched outward: the focus room first, then everything in view
  const scan = (x0, y0, x1, y1) => {
    const pts = []
    for (let x = x0; x <= x1; x += 3) for (let y = y0; y <= y1; y += 3) pts.push([x, y, Math.hypot(x - cx, y - cy)])
    pts.sort((a, b) => a[2] - b[2])
    for (const [x, y] of pts) { tryAt(x, y); if (best && Math.hypot(best.x - cx, best.y - cy) <= Math.hypot(x - cx, y - cy) + 4) return }
  }
  scan(F.x, F.y, F.x + F.w, F.y + F.d)
  if (!best && !roomId) scan(space.x0, space.y0, space.x1, space.y1)
  if (best) return best
  const [x, y] = clampToRoom(it, cx, cy, room)
  return { x, y, z: it.z, rot: it.rot, crowded: true }
}
