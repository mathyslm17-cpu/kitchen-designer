// The house: rooms are axis-aligned rectangles (interior dimensions, inches) placed on one floor plan.
// House coordinates: x to the right (east), y down (south). The kitchen's window wall is north.
// Rooms that face each other across a gap of up to GAP_MAX share a wall; the gap is the wall thickness.
// Openings belong to a room side: { id, side: 'N'|'E'|'S'|'W', type: 'window'|'door'|'opening'|'open', pos, width, height, sill }
//   pos is measured from the side's start (its left end for N/S, its top end for E/W).
//   'opening' = cased doorway, 'open' = no wall at all over that span.

export const GAP_MAX = 12
export const EXT_T = 6
export const MIN_T = 3.5
export const OPP = { N: 'S', S: 'N', E: 'W', W: 'E' }
export const OUT = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] } // outward normal of a side
export const SIDE_NAMES = { N: 'North (top)', E: 'East (right)', S: 'South (bottom)', W: 'West (left)' }

export const ROOM_TYPES = [
  { id: 'kitchen', name: 'Kitchen' }, { id: 'living', name: 'Living room' }, { id: 'dining', name: 'Dining room' },
  { id: 'hall', name: 'Hallway' }, { id: 'entry', name: 'Entrance / stairs' }, { id: 'bath', name: 'Bathroom' },
  { id: 'bed', name: 'Bedroom' }, { id: 'office', name: 'Office' }, { id: 'laundry', name: 'Laundry' }, { id: 'other', name: 'Other' },
]
export const OPENING_TYPES = [
  { id: 'window', name: 'Window' }, { id: 'door', name: 'Door' }, { id: 'opening', name: 'Open doorway' }, { id: 'open', name: 'No wall (open)' },
]
export const PASSABLE = new Set(['door', 'opening', 'open'])

export function sideLine(r, side) {
  if (side === 'N') return { axis: 'h', at: r.y, s0: r.x, s1: r.x + r.w }
  if (side === 'S') return { axis: 'h', at: r.y + r.d, s0: r.x, s1: r.x + r.w }
  if (side === 'W') return { axis: 'v', at: r.x, s0: r.y, s1: r.y + r.d }
  return { axis: 'v', at: r.x + r.w, s0: r.y, s1: r.y + r.d }
}
export const sideLen = (r, side) => (side === 'N' || side === 'S' ? r.w : r.d)

/** Every wall piece of the house, with the openings that fall on it. Cached per rooms array. */
const pieceCache = new WeakMap()
export function wallPieces(house) {
  const hit = pieceCache.get(house.rooms)
  if (hit) return hit
  const rooms = house.rooms
  const pieces = []
  rooms.forEach((A, ai) => {
    for (const side of ['N', 'E', 'S', 'W']) {
      const L = sideLine(A, side)
      const shared = []
      rooms.forEach((B, bi) => {
        if (bi === ai) return
        const LB = sideLine(B, OPP[side])
        const gap = side === 'N' || side === 'W' ? L.at - LB.at : LB.at - L.at
        if (gap < -0.5 || gap > GAP_MAX) return
        const s0 = Math.max(L.s0, LB.s0), s1 = Math.min(L.s1, LB.s1)
        if (s1 - s0 < 1) return
        shared.push({ B, bi, s0, s1, faceB: LB.at })
      })
      const cuts = [...new Set([L.s0, L.s1, ...shared.flatMap((s) => [s.s0, s.s1])])].filter((c) => c >= L.s0 && c <= L.s1).sort((a, b) => a - b)
      for (let i = 0; i < cuts.length - 1; i++) {
        const a = cuts[i], b = cuts[i + 1]
        if (b - a < 0.5) continue
        const mid = (a + b) / 2
        const nb = shared.find((s) => mid > s.s0 && mid < s.s1)
        if (nb && nb.bi < ai) continue // emitted from the other room
        const o = OUT[side]
        let p0, p1
        if (nb) {
          p0 = Math.min(L.at, nb.faceB); p1 = Math.max(L.at, nb.faceB)
          if (p1 - p0 < MIN_T) { const c = (p0 + p1) / 2; p0 = c - MIN_T / 2; p1 = c + MIN_T / 2 }
        } else {
          const outer = L.at + (o[0] || o[1]) * EXT_T
          p0 = Math.min(L.at, outer); p1 = Math.max(L.at, outer)
        }
        const t = p1 - p0
        // extend at room corners so walls meet without gaps
        const ra = Math.abs(a - L.s0) < 0.01 ? a - t : a
        const rb = Math.abs(b - L.s1) < 0.01 ? b + t : b
        const sides = { [A.id]: side }
        if (nb) sides[nb.B.id] = OPP[side]
        pieces.push({ id: `${A.id}-${side}-${Math.round(a)}`, axis: L.axis, a, b, ra, rb, p0, p1, rooms: nb ? [A.id, nb.B.id] : [A.id], sides, ext: !nb, openings: [] })
      }
    }
  })
  const byId = Object.fromEntries(rooms.map((r) => [r.id, r]))
  for (const p of pieces) {
    for (const rid of p.rooms) {
      const r = byId[rid], side = p.sides[rid]
      const L = sideLine(r, side)
      for (const o of r.openings || []) {
        if (o.side !== side) continue
        const a = Math.max(p.a, L.s0 + o.pos), b = Math.min(p.b, L.s0 + o.pos + o.width)
        if (b - a < 0.5) continue
        p.openings.push({ ...o, a, b, roomId: rid, fz: r.floorZ || 0, full: { a: L.s0 + o.pos, b: L.s0 + o.pos + o.width } })
      }
    }
    // a wall beside a sunken room (one whose floor sits below the main floor) starts at that lower floor
    p.base = Math.min(0, ...p.rooms.map((id) => byId[id].floorZ || 0))
    p.openings.sort((x, y) => x.a - y.a)
  }
  pieceCache.set(house.rooms, pieces)
  return pieces
}

/**
 * Pieces of solid wall between openings: [{a,b,v0,v1,floor}] along the piece (v = height above the main floor).
 * `floor` marks parts that stand on the floor (what a plan draws). Next to a sunken room the wall reaches down to
 * its floor; an open side of a higher room there leaves a riser (the edge of the upper floor) below it.
 */
export function solidParts(p, h) {
  const base = p.base || 0
  const out = []
  let cur = p.ra
  for (const o of p.openings) {
    const a = Math.max(cur, o.a), b = o.b
    if (a > cur) out.push({ a: cur, b: o.a, v0: base, v1: h, floor: true })
    const z0 = o.fz || 0
    if (o.type === 'open') {
      if (z0 > base) out.push({ a: o.a, b, v0: base, v1: z0, riser: true })
      cur = Math.max(cur, b); continue
    }
    const s = z0 + (o.type === 'window' ? o.sill : 0)
    const t = Math.min(h, s + o.height)
    if (s > base) out.push({ a: o.a, b, v0: base, v1: s, floor: true, riser: o.type !== 'window' })
    if (t < h) out.push({ a: o.a, b, v0: t, v1: h })
    cur = Math.max(cur, b)
  }
  if (cur < p.rb) out.push({ a: cur, b: p.rb, v0: base, v1: h, floor: true })
  // no free-standing pillars: a full-height scrap of wall (6" or less) at the end of an open side is dropped
  const opens = p.openings.filter((o) => o.type === 'open')
  const pillar = (q) => q.b - q.a <= 6 && q.v0 <= base + 0.1 && q.v1 >= h - 0.1 &&
    opens.some((o) => Math.abs(o.a - q.b) < 0.1 || Math.abs(o.b - q.a) < 0.1)
  return out.filter((q) => q.b - q.a > 0.05 && q.v1 - q.v0 > 0.05 && !pillar(q))
}

/** Rectangle (x0,y0,x1,y1) covering a span [a,b] of a piece across its thickness. */
export function pieceRect(p, a, b) {
  return p.axis === 'h' ? { x0: a, x1: b, y0: p.p0, y1: p.p1 } : { x0: p.p0, x1: p.p1, y0: a, y1: b }
}

const viewKey = (ids) => ids.join(',')

/**
 * The working space for a set of rooms: everything the geometry code needs.
 * rects: rooms + passages through doorways/openings between two selected rooms.
 */
export function buildSpace(house, ids) {
  const sel = house.rooms.filter((r) => ids.includes(r.id))
  const selSet = new Set(sel.map((r) => r.id))
  const byId = Object.fromEntries(house.rooms.map((r) => [r.id, r]))
  const pieces = wallPieces(house).filter((p) => p.rooms.some((id) => selSet.has(id)))
  const rects = sel.map((r) => ({ x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.d, roomId: r.id }))
  const barriers = [], openEdges = [], doors = []
  for (const p of pieces) {
    const inRooms = p.rooms.filter((id) => selSet.has(id))
    const interior = inRooms.length === 2
    const mid = (p.p0 + p.p1) / 2
    if (interior) {
      let cur = p.a
      for (const o of p.openings) {
        if (!PASSABLE.has(o.type)) continue
        rects.push({ ...pieceRect(p, o.a, o.b), connector: true, roomId: o.roomId })
        if (o.a > cur) barriers.push(p.axis === 'h' ? [cur, mid, o.a, mid] : [mid, cur, mid, o.a])
        cur = Math.max(cur, o.b)
      }
      if (cur < p.b) barriers.push(p.axis === 'h' ? [cur, mid, p.b, mid] : [mid, cur, mid, p.b])
    }
    for (const rid of inRooms) {
      const r = byId[rid], side = p.sides[rid]
      const face = sideLine(r, side).at
      const out = OUT[side]
      const other = p.rooms.find((x) => x !== rid)
      for (const o of p.openings) {
        if (!interior && (o.type === 'open' || o.type === 'opening')) {
          openEdges.push({ axis: p.axis, at: face, a: o.a, b: o.b, n: out, roomId: rid, to: other ? byId[other]?.name : 'outside', type: o.type })
        }
        if (o.type === 'door') {
          const c = (o.a + o.b) / 2
          doors.push({ id: `${o.id}@${rid}`, openingId: o.id, roomId: rid, x: p.axis === 'h' ? c : face, y: p.axis === 'h' ? face : c, width: o.b - o.a, n: [-out[0], -out[1]], ext: !other, outer: !other || !selSet.has(other) })
        }
      }
    }
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const r of rects) { x0 = Math.min(x0, r.x0); y0 = Math.min(y0, r.y0); x1 = Math.max(x1, r.x1); y1 = Math.max(y1, r.y1) }
  if (!rects.length) { x0 = y0 = 0; x1 = y1 = 120 }
  const h = Math.max(84, ...sel.map((r) => r.h || 96))
  return { ids: sel.map((r) => r.id), key: viewKey(ids), rooms: sel, rects, pieces, openEdges, doors, barriers, x0, y0, x1, y1, w: x1 - x0, d: y1 - y0, h, house }
}

export function rectAt(space, x, y, tol = 0.06, roomsOnly = false) {
  let best = null
  for (const r of space.rects) {
    if (roomsOnly && r.connector) continue
    if (x >= r.x0 - tol && x <= r.x1 + tol && y >= r.y0 - tol && y <= r.y1 + tol) { if (!r.connector) return r; best = best || r }
  }
  return best
}
export const insideSpace = (space, x, y, tol = 0.06) => !!rectAt(space, x, y, tol)
export function nearestRoomRect(space, x, y) {
  let best = null, bd = Infinity
  for (const r of space.rects) {
    if (r.connector) continue
    const dx = Math.max(r.x0 - x, 0, x - r.x1), dy = Math.max(r.y0 - y, 0, y - r.y1)
    const d = Math.hypot(dx, dy)
    if (d < bd) { bd = d; best = r }
  }
  return best
}
export const roomAt = (house, x, y, tol = 0.5) => house.rooms.find((r) => x >= r.x - tol && x <= r.x + r.w + tol && y >= r.y - tol && y <= r.y + r.d + tol) || null

/** Point just past an open edge (outside the space)? Used so walkways along an open side aren't penalised. */
export function inOpenStrip(space, x, y, depth) {
  for (const e of space.openEdges) {
    const along = e.axis === 'h' ? x : y
    if (along < e.a - 0.5 || along > e.b + 0.5) continue
    const off = e.axis === 'h' ? (y - e.at) * e.n[1] : (x - e.at) * e.n[0]
    if (off >= -0.5 && off <= depth) return true
  }
  return false
}
export function isOpenAt(space, x, y) {
  for (const e of space.openEdges) {
    if (e.axis === 'h' ? Math.abs(y - e.at) < 0.7 && x >= e.a - 0.7 && x <= e.b + 0.7 : Math.abs(x - e.at) < 0.7 && y >= e.a - 0.7 && y <= e.b + 0.7) return e
  }
  return null
}

/** Fraction of a room side taken by doors / openings (to skip it when looking for a wall to put things on). */
export function sideOpenFraction(space, room, side) {
  const len = sideLen(room, side)
  let open = 0
  for (const p of space.pieces) {
    if (p.sides[room.id] !== side) continue
    for (const o of p.openings) if (PASSABLE.has(o.type)) open += o.b - o.a
  }
  return open / len
}

// ---------- Turning rooms ----------
/**
 * Turn rooms a quarter turn (dir 1 = clockwise on the plan, -1 = counter-clockwise), with their doors,
 * windows, open sides, backsplash walls and every item inside. The block's top-left corner stays put.
 * Pure: returns { rooms, items } or null when no room matched.
 */
export function turnBlock(allRooms, allItems, ids, dir = 1) {
  const group = allRooms.filter((r) => ids.includes(r.id))
  if (!group.length) return null
  const x0 = Math.min(...group.map((r) => r.x)), y0 = Math.min(...group.map((r) => r.y))
  const x1 = Math.max(...group.map((r) => r.x + r.w)), y1 = Math.max(...group.map((r) => r.y + r.d))
  const cw = dir > 0
  const turn = (x, y) => (cw ? [x0 + (y1 - y), y0 + (x - x0)] : [x0 + (y - y0), y0 + (x1 - x)])
  const NEXT = cw ? { N: 'E', E: 'S', S: 'W', W: 'N' } : { N: 'W', W: 'S', S: 'E', E: 'N' }
  // walls are measured from the left (N, S) or the top (E, W); some land measured the other way round
  const FLIP = cw ? { N: false, E: true, S: false, W: true } : { N: true, E: false, S: true, W: false }
  const rooms = allRooms.map((r) => {
    if (!ids.includes(r.id)) return r
    const [ax, ay] = turn(r.x, r.y), [bx, by] = turn(r.x + r.w, r.y + r.d)
    const len = (side) => (side === 'N' || side === 'S' ? r.w : r.d)
    return {
      ...r, x: Math.min(ax, bx), y: Math.min(ay, by), w: r.d, d: r.w,
      ...(r.openings ? { openings: r.openings.map((o) => ({ ...o, side: NEXT[o.side], pos: FLIP[o.side] ? Math.max(0, len(o.side) - o.pos - o.width) : o.pos })) } : {}),
      ...(r.backsplashWalls ? { backsplashWalls: r.backsplashWalls.map((k) => NEXT[k]) } : {}),
    }
  })
  const inGroup = (it) => group.some((r) => it.x >= r.x - 0.5 && it.x <= r.x + r.w + 0.5 && it.y >= r.y - 0.5 && it.y <= r.y + r.d + 0.5)
  const items = allItems.map((it) => {
    if (!inGroup(it)) return it
    const [x, y] = turn(it.x, it.y)
    return { ...it, x, y, rot: (((it.rot || 0) + (cw ? -90 : 90)) % 360 + 360) % 360 }
  })
  return { rooms, items }
}

/**
 * The kitchen was first drawn with the sink window at the top. In the house the sink wall is the west
 * wall (the side stairs arrive facing it), so kitchen-only layouts are turned a quarter turn left.
 * Takes the old room size / openings and items in the old room's own coordinates.
 */
export function legacyKitchen({ w = 144, d = 120, openings = null, backsplashWalls = ['N', 'W'] }, items) {
  const room = { id: 'kitchen', x: 0, y: 0, w, d, backsplashWalls: backsplashWalls || ['N', 'W'], ...(openings ? { openings } : {}) }
  const out = turnBlock([room], items, ['kitchen'], -1)
  return { room: out.rooms[0], items: out.items }
}

// ---------- Default house (from Mathys's sketch: kitchen top-left, entrance strip along the top right) ----------
// The side door is at grade on the north wall of the entrance strip, 36" below the main floor. A short flight
// climbs west; its top step meets a short kitchen-level landing at the coffee-bar wall (where the hallway starts),
// facing the sink. From the landing, on the left, a coffee bar stands against the wall, then a slatted
// divider and the TV wall of the living room.
// The hallway runs south from the kitchen (its top end is open to the kitchen and the living room); near
// the bottom of the living room a cased opening leads back into it, in line with the front door.
const G = 4.5
const op = (side, type, pos, width, extra = {}) => ({ id: `${type[0]}${Math.random().toString(36).slice(2, 8)}`, side, type, pos, width, height: type === 'window' ? 44 : 80, sill: type === 'window' ? 36 : 0, ...extra })
const base = { h: 96, wallColor: 'pale-grey', ceilingColor: '#f4f4f2', trimColor: '#f6f5f1', backsplash: 'none', backsplashWalls: [], backsplashTop: 54 }

export const KITCHEN_ORIGIN = { x: 0, y: 0 } // top-left corner of the house
export const ENTRY_DROP = 36 // the side entrance floor sits this far below the main floor (5 steps)

/** Kitchen size before it was corrected to 12' x 10' (used to convert older designs). */
export const OLD_KITCHEN = { kw: 120, kd: 144, bw: 120, bd: 87, oldLiving: true }

/**
 * bw/bd: bathroom width (along the hallway wall's run, x) and depth (y). Measured 8.7' x 5' = 104.4" x 60".
 * Older houses used the kitchen's width and 87" (pass bw/bd to rebuild one).
 * lw/ld: living room width (x, from the hallway to the outside wall) and its window wall (y). Measured 123" x 216".
 * The entrance strip and the master bedroom share the living room's outside (east) wall, so they follow its width;
 * the master bedroom takes up what the living room leaves of the depth.
 * oldLiving: the house before the living room was measured (outer width 384", master bedroom starting at y 283").
 */
export function defaultHouse({ kw = 111.6, kd = 121.92, bw = 104.4, bd = 60, lw = 123, ld = 216, oldLiving = false } = {}) {
  const D = 444
  const KW = kw, KD = kd // kitchen (measured): fridge/pantry wall (south) 9.3' = 111.6", sink wall (west) 10.16' = 121.92"
  const eX = KW + G // entrance strip, hallway and living room start past the kitchen
  const entryD = 40
  const topY = entryD + G // hallway top and living room start under the entrance strip
  const hallX = eX, hallW = 40
  const livX = hallX + hallW + G
  const bathY = KD + G, bathD = bd, r1Y = bathY + bathD + G
  const bathX = hallX - G - bw // the bathroom sits against the hallway (its door is on the hallway wall)
  const W = oldLiving ? 384 : livX + lw
  const livD = oldLiving ? 283 - G - topY : ld
  const r2Y = 357.5, masterY = topY + livD + G
  const eastW = W - livX // width of the entrance strip, living room and master bedroom
  const hallD = r2Y - G - topY
  const hy = (worldY) => worldY - topY // hallway wall positions are measured from its top
  const rooms = [
    { ...base, id: 'kitchen', name: 'Kitchen', type: 'kitchen', x: 0, y: 0, w: KW, d: KD, floor: 'vinyl-grey',
      backsplash: 'subway-white', backsplashWalls: ['W', 'S'],
      // window sits 18" toward the range from the sink's centre (as in the photos)
      openings: [op('W', 'window', KD - 25 - 18 - 18 - 31, 62, { id: 'win1', sill: 42, height: 44 }), op('E', 'open', 0, KD, { id: 'kopen' })] },
    // top of the stairs: kitchen-level floor above the start of the hallway, up to the coffee-bar wall
    { ...base, id: 'landing', name: 'Stair landing', type: 'entry', x: eX, y: 0, w: hallW, d: entryD, floor: 'vinyl-grey',
      openings: [op('E', 'open', 0, entryD, { id: 'landopen' }), op('S', 'open', 0, hallW, { id: 'landhall' })] }, // open to the hallway below
    { ...base, id: 'entry', name: 'Side entrance & stairs', type: 'entry', x: livX, y: 0, w: W - livX, d: entryD, floor: 'slate', floorZ: -ENTRY_DROP,
      openings: [op('N', 'door', Math.min(135.5, eastW - 32 - 6), 32, { id: 'sidedoor' })] },
    { ...base, id: 'living', name: 'Living room', type: 'living', x: livX, y: topY, w: W - livX, d: livD, floor: 'maple',
      openings: [op('E', 'window', 110, 64, { id: 'lrwin', sill: 14, height: 66 }), op('E', 'door', livD - 36, 34, { id: 'frontdoor' })] },
    { ...base, id: 'hall', name: 'Hallway', type: 'hall', x: hallX, y: topY, w: hallW, d: hallD, floor: 'maple',
      openings: [op('E', 'open', 0, KD - topY, { id: 'hallopen' }), op('E', 'opening', livD - 36, 36, { id: 'hallhole' }),
        op('W', 'door', hy(bathY + (bathD - 28) / 2), 28, { id: 'dbath' }), op('W', 'door', hy(r1Y + 68.5), 30, { id: 'dbed1' }),
        op('E', 'door', hy(masterY + 15.5), 30, { id: 'dmaster' }), op('S', 'door', 5, 30, { id: 'dbed2' })] },
    { ...base, id: 'bath', name: 'Bathroom', type: 'bath', x: bathX, y: bathY, w: bw, d: bathD, floor: 'slate', wallColor: 'soft-white',
      openings: [op('W', 'window', 15, 24, { sill: 48, height: 30 })] },
    { ...base, id: 'bed1', name: 'Room 1', type: 'bed', x: 0, y: r1Y, w: KW, d: r2Y - G - r1Y, floor: 'maple',
      openings: [op('W', 'window', 30, 40)] },
    { ...base, id: 'bed2', name: 'Room 2', type: 'bed', x: 0, y: r2Y, w: hallX + hallW, d: D - r2Y, floor: 'maple', wallColor: 'charcoal',
      openings: [op('W', 'window', 22, 40), op('S', 'window', 60, 40)] },
    { ...base, id: 'master', name: 'Master bedroom', type: 'bed', x: livX, y: masterY, w: W - livX, d: D - masterY, floor: 'maple',
      openings: [op('S', 'window', Math.min(110, eastW - 48 - 10), 48, { id: 'mwin' }), op('E', 'window', 50, 40)] },
  ]
  return { rooms }
}

/** Quick combinations offered on the Rooms page (only those whose rooms exist). */
export function presetViews(house) {
  const has = (id) => house.rooms.some((r) => r.id === id)
  const list = [
    { ids: ['kitchen'], name: 'Kitchen' },
    { ids: ['kitchen', 'landing', 'entry'], name: 'Kitchen + stairs' },
    { ids: ['kitchen', 'living'], name: 'Kitchen + living room' },
    { ids: ['kitchen', 'landing', 'entry', 'hall', 'living'], name: 'Kitchen, stairs & living room' },
    { ids: ['kitchen', 'hall', 'bath'], name: 'Kitchen + hallway + bathroom' },
    { ids: ['living', 'hall', 'master'], name: 'Living room + master' },
    { ids: ['hall', 'bath', 'bed1', 'bed2', 'master'], name: 'Bedrooms + bathroom' },
  ].filter((v) => v.ids.every(has))
  list.push({ ids: house.rooms.map((r) => r.id), name: 'Whole floor' })
  return list
}

export function viewName(house, ids) {
  const names = house.rooms.filter((r) => ids.includes(r.id)).map((r) => r.name)
  if (names.length === house.rooms.length && names.length > 2) return 'Whole floor'
  if (names.length <= 3) return names.join(' + ')
  return `${names.slice(0, 2).join(' + ')} + ${names.length - 2} more`
}
