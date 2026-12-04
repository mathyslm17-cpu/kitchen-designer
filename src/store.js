import { create } from 'zustand'
import { makeItem, uid, layoutAsPhotographed, catalogByType, limitsFor, offsetItems, houseItems } from './catalog.js'
import {
  snapPosition, canPlace, clampToRoom, surfaceBelow, ridersOf, findFreeSpot, suggestDining, suggestBanquette,
  chairSlots, chairsAt, normDeg, aabb, inBounds, collides, pathClear,
} from './geometry.js'
import { buildSpace, insideSpace, defaultHouse, OLD_KITCHEN, KITCHEN_ORIGIN, roomAt, turnBlock, legacyKitchen, wallPieces, sideLine } from './house.js'
import LAYOUT_B from './layouts/layout-b.json'

export const LS_STATE = 'kd:v9:state'
const LS_DESIGNS = 'kd:v9:designs'
export const LS_CRASH = 'kd:v9:crash-backup'
const LS_OLD_STATE = 'kd:v2:state'
const LS_OLD_DESIGNS = 'kd:v2:designs'
const MAX_HISTORY = 120
const MAX_VERSIONS = 15

export const LIGHT_PRESETS = {
  daylight: { name: 'Natural daylight', sun: 1, ambient: 0.75, fixtures: false, fixturePower: 1, temp: 4000, underCabinet: false, sky: '#dfe9f2' },
  warm: { name: 'Warm evening', sun: 0.05, ambient: 0.28, fixtures: true, fixturePower: 1.1, temp: 2700, underCabinet: true, sky: '#1d2130' },
  cool: { name: 'Cool white', sun: 0.35, ambient: 0.55, fixtures: true, fixturePower: 1, temp: 5000, underCabinet: true, sky: '#c9d3dc' },
  night: { name: 'Night, accents only', sun: 0, ambient: 0.12, fixtures: false, fixturePower: 1, temp: 2700, underCabinet: true, sky: '#0d0f16' },
}

// ---------- views: the rooms currently shown and edited together ----------
const spaceCache = new WeakMap()
function spaceFor(house, ids) {
  let m = spaceCache.get(house.rooms)
  if (!m) { m = new Map(); spaceCache.set(house.rooms, m) }
  const key = ids.join(',')
  if (!m.has(key)) m.set(key, buildSpace(house, ids))
  return m.get(key)
}
export function cleanIds(house, ids) {
  const use = house.rooms.filter((r) => (ids || []).includes(r.id)).map((r) => r.id)
  return use.length ? use : [house.rooms.find((r) => r.type === 'kitchen')?.id || house.rooms[0].id]
}
const viewCache = new WeakMap()
/** The design as seen through a set of rooms: design.room is that space and items are the ones inside it. */
export function viewOf(design, ids) {
  const use = cleanIds(design.house, ids)
  const key = use.join(',')
  let m = viewCache.get(design)
  if (!m) { m = new Map(); viewCache.set(design, m) }
  let v = m.get(key)
  if (v) return v
  const space = spaceFor(design.house, use)
  v = { ...design, room: space, items: design.items.filter((it) => insideSpace(space, it.x, it.y, 1)), full: design }
  m.set(key, v)
  return v
}
const VW = (s) => viewOf(s.design, s.ui.viewRooms)
/** Replace the in-view items of a design with a new list (e.g. a suggested layout). */
const mergeView = (design, view, items) => {
  const inView = new Set(view.items.map((i) => i.id))
  return [...design.items.filter((i) => !inView.has(i.id)), ...items]
}

function blankDesign(name, items, house = defaultHouse()) {
  return {
    id: uid(), name,
    house,
    countertop: { material: 'laminate-charcoal', thickness: 1.5, edge: 'square', surface: 'honed' },
    lighting: { preset: 'daylight', ...LIGHT_PRESETS.daylight },
    items,
  }
}

const photoItems = (house) => [...offsetItems(legacyKitchen({ w: 144, d: 120 }, layoutAsPhotographed()).items, KITCHEN_ORIGIN), ...houseItems(house)]

/**
 * The kitchen was first modelled 10' wide x 12' deep (sink wall 12'). Measured, it is 9.3' wide x 10.16' deep
 * (111.6" x 121.92"): fridge/pantry wall (south) 9.3', sink/window wall (west) 10.16'.
 * upgradeKitchen converts a design made at an older size, once (kitchenFix = KITCHEN_FIX):
 *  - rooms still at their old default place/size move to the new default;
 *  - kitchen items on the sink wall and the fridge wall stay in their corner; everything else moves with the
 *    open east side; anything left poking through a wall is pulled back inside;
 *  - a design from the very first size also has its wall runs re-packed to fit.
 * A kitchen resized by hand is left alone.
 */
const KITCHEN_FIX = 5
// house sizes used by kitchenFix 1, 2 and 3 (the bathroom then took the kitchen's width and was 87" deep)
const PAST_SIZES = [{ kw: 144, kd: 120 }, { kw: 148.8, kd: 126 }, { kw: 111.6, kd: 121.92 }].map((s) => ({ ...s, bw: s.kw, bd: 87, oldLiving: true }))
// kitchenFix 4: measured kitchen and bathroom, living room not yet measured (fix 5 sets it to 123" x 216")
const FIX4_SIZE = { kw: 111.6, kd: 121.92, bw: 104.4, bd: 60, oldLiving: true }
const NAMED_OPENINGS = ['win1', 'kopen', 'landopen', 'landhall', 'sidedoor', 'lrwin', 'frontdoor', 'hallopen', 'hallhole', 'dbath', 'dbed1', 'dmaster', 'dbed2']
const near = (a, b) => Math.abs(a - b) < 0.5
export function upgradeKitchen(design) {
  if (!design?.house || (design.kitchenFix || 0) >= KITCHEN_FIX) return design
  const done = { ...design, kitchenFix: KITCHEN_FIX }
  const k0 = design.house.rooms.find((r) => r.id === 'kitchen')
  const is = (s) => k0 && near(k0.w, s.kw) && near(k0.d, s.kd)
  if (!design.kitchenFix && is(OLD_KITCHEN)) return refitKitchen(done, OLD_KITCHEN, true)
  // only the living room changed since fix 4; rooms still at their fix-4 default move, the rest stay as they are
  if (design.kitchenFix === 4) return refitKitchen(done, FIX4_SIZE, false)
  const past = PAST_SIZES.find(is)
  if (past) return refitKitchen(done, past, false)
  return done // already resized by hand
}

function refitKitchen(design, from, repack) {
  const done = design
  const oldRooms = Object.fromEntries(defaultHouse(from).rooms.map((r) => [r.id, r]))
  const newRooms = Object.fromEntries(defaultHouse().rooms.map((r) => [r.id, r]))
  const same = (a, b) => ['x', 'y', 'w', 'd'].every((k) => near(a[k], b[k]))
  const moved = [] // [old room, new room]
  const rooms = design.house.rooms.map((r) => {
    const o = oldRooms[r.id], n = newRooms[r.id]
    if (!o || !n || !same(r, o)) return r
    const byId = Object.fromEntries(n.openings.filter((x) => NAMED_OPENINGS.includes(x.id)).map((x) => [x.id, x]))
    const len = (x) => (x.side === 'N' || x.side === 'S' ? n.w : n.d)
    const openings = (r.openings || []).map((x) => (byId[x.id] ? { ...x, pos: byId[x.id].pos, width: byId[x.id].width } : x))
      .map((x) => (x.pos + x.width > len(x) ? { ...x, pos: Math.max(0, len(x) - x.width - 6) } : x)) // keep windows/doors on a shorter wall
    const next = { ...r, x: n.x, y: n.y, w: n.w, d: n.d, openings }
    moved.push([r, next])
    return next
  })
  const inRoom = (it, r) => it.x >= r.x - 0.5 && it.x <= r.x + r.w + 0.5 && it.y >= r.y - 0.5 && it.y <= r.y + r.d + 0.5
  const kitIds = new Set()
  const homeOf = {} // item id -> its (resized) room, for pulling items back inside
  let items = design.items.map((it) => {
    const pair = moved.find(([o]) => inRoom(it, o))
    if (!pair) return it
    const [o, n] = pair
    const kit = o.id === 'kitchen'
    if (kit) kitIds.add(it.id)
    if (!near(o.w, n.w) || !near(o.d, n.d)) homeOf[it.id] = n.id
    // a tub that ran wall to wall is cut to the new wall length
    if (it.type === 'bathtub') {
      const along = normDeg(it.rot) % 180 === 90 ? [o.d, n.d] : [o.w, n.w]
      if (it.w >= along[0] - 1 && along[1] < it.w) it = { ...it, w: along[1] }
    }
    const onWest = kit && it.x - o.x < 34, onSouth = kit && o.y + o.d - it.y < 34
    // kitchen: wall runs stay in the sink/fridge corner, everything else moves with the open east side
    const x = onWest || onSouth || it.x < o.x + o.w / 2 ? it.x + (n.x - o.x) : it.x + (n.x + n.w - o.x - o.w)
    const y = onWest || it.y >= o.y + o.d / 2 ? it.y + (n.y + n.d - o.y - o.d) : it.y + (n.y - o.y)
    return { ...it, x, y }
  })
  const k = rooms.find((r) => r.id === 'kitchen')
  // sink wall (west): if the run of base cabinets/appliances is now longer than the wall, take the
  // difference out of a filler and close the run up from the corner; things on or above each piece move with it
  if (!repack) {
    const westOf = (i) => kitIds.has(i.id) && i.x - k.x < 34
    const run = items.filter((i) => westOf(i) && normDeg(i.rot) === 90 && i.mount === 'floor' && i.z < 20 &&
      ['cabinet', 'range', 'dishwasher', 'fridge'].includes(i.kind)).sort((a, b) => b.y - a.y)
    const over = run.reduce((s, i) => s + i.w, 0) - k.d
    const filler = run.filter((i) => i.type === 'base-filler').sort((a, b) => b.w - a.w)[0]
    if (over > 0.5 && filler && filler.w >= over) {
      const nw = Math.round((filler.w - over) * 2) / 2
      const span = (i) => [i.y - i.w / 2, i.y + i.w / 2]
      const move = {}
      let cur = k.y + k.d
      for (const i of run) {
        if (i.id === filler.id && nw < 1) { move[i.id] = { remove: true, dy: 0 }; continue }
        const w = i.id === filler.id ? nw : i.w
        move[i.id] = { y: cur - w / 2, w, dy: cur - w / 2 - i.y }
        cur -= w
      }
      const riders = {}
      for (const i of items) {
        if (move[i.id] || !westOf(i)) continue
        const host = run.find((h) => { const [a, b] = span(h); return i.y >= a - 0.5 && i.y <= b + 0.5 })
        if (host && !move[host.id].remove) riders[i.id] = move[host.id].dy
      }
      items = items.flatMap((i) => {
        const m = move[i.id]
        if (m?.remove) return []
        if (m) return [{ ...i, y: m.y, w: m.w }]
        if (riders[i.id] != null) return [{ ...i, y: i.y + riders[i.id] }]
        return [i]
      })
    }
  }
  // pull kitchen items that now poke through a wall back inside (done last)
  const roomById = Object.fromEntries(rooms.map((r) => [r.id, r]))
  const inside = (list) => list.map((i) => {
    const r = kitIds.has(i.id) ? k : roomById[homeOf[i.id]]
    if (!r) return i
    const side = normDeg(i.rot) % 180 === 90
    const hx = Math.min((side ? i.d : i.w) / 2, r.w / 2), hy = Math.min((side ? i.w : i.d) / 2, r.d / 2)
    const x = Math.min(Math.max(i.x, r.x + hx), r.x + r.w - hx), y = Math.min(Math.max(i.y, r.y + hy), r.y + r.d - hy)
    return x === i.x && y === i.y ? i : { ...i, x, y }
  })
  if (!repack || !near(k.w, newRooms.kitchen.w)) return { ...done, house: { ...design.house, rooms }, items: inside(items) }
  // re-pack the sink wall (west), from the corner up: sink, dishwasher, pull-out (if it fits), range
  const west = items.filter((i) => kitIds.has(i.id) && normDeg(i.rot) === 90 && i.x - k.x < 34)
  const find = (f) => west.find(f)
  const sink = find((i) => i.type === 'base-sink'), dw = find((i) => i.type === 'dishwasher')
  const range = find((i) => i.type.startsWith('range')), hood = find((i) => i.type.startsWith('hood'))
  const filler = find((i) => i.type === 'base-filler')
  const topBase = find((i) => i.kind === 'cabinet' && /^base-(1door|2door|drawers)/.test(i.type) && i.y - k.y < 30)
  const knife = find((i) => i.type === 'knife-block'), blender = find((i) => i.type === 'blender')
  const pos = {}
  if (sink && dw) {
    pos[dw.id] = { y: sink.y - sink.w / 2 - dw.w / 2 }
    let top = pos[dw.id].y - dw.w / 2 // the free stretch of wall runs from k.y to here
    if (knife) pos[knife.id] = { y: pos[dw.id].y }
    if (range) {
      const fits = filler && top - k.y >= range.w + filler.w
      if (fits) {
        pos[filler.id] = { y: top - filler.w / 2 }
        if (knife) pos[knife.id] = { y: top - filler.w / 2 }
        top -= filler.w
      }
      const ry = top - range.w / 2
      pos[range.id] = { y: ry }
      if (hood) pos[hood.id] = { y: ry }
      const gap = ry - range.w / 2 - k.y
      if (filler && !fits) pos[filler.id] = gap >= 3 ? { y: k.y + gap / 2, w: Math.round(gap * 2) / 2, name: 'Filler' } : { remove: true }
    }
  }
  items = items.flatMap((i) => (pos[i.id]?.remove ? [] : pos[i.id] ? [{ ...i, ...pos[i.id] }] : [i]))
  // fridge wall (south): if the run is longer than the wall, narrow its widest plain base cabinet and close the gap
  const southWall = (i) => kitIds.has(i.id) && normDeg(i.rot) === 180 && k.y + k.d - i.y < 34
  const runOf = () => items.filter((i) => southWall(i) && i.mount === 'floor' && i.z < 20 && ['cabinet', 'fridge', 'range', 'dishwasher'].includes(i.kind))
  let run = runOf()
  let end = Math.max(k.x, ...run.map((i) => i.x + i.w / 2))
  const over = end - (k.x + k.w)
  if (over > 0.5) {
    const plain = run.filter((i) => /^base-(1door|2door)$/.test(i.type)).sort((a, b) => b.w - a.w)[0]
    const widths = (catalogByType[plain?.type]?.widths || []).filter((w) => plain && w <= plain.w - over).sort((a, b) => b - a)
    if (plain && widths.length) {
      const dw = widths[0] - plain.w // negative
      const cut = plain.x + plain.w / 2
      const shifts = (i) => (i.mount === 'wall' ? i.x - i.w / 2 >= cut - 0.5 : i.x > cut)
      items = items.map((i) => (i.id === plain.id ? { ...i, w: widths[0], x: i.x + dw / 2 } : southWall(i) && shifts(i) ? { ...i, x: i.x + dw } : i))
      // wall cabinets above that now overlap the next one get narrower
      const upper = items.filter((i) => southWall(i) && i.mount === 'wall' && i.kind === 'cabinet').sort((a, b) => a.x - b.x)
      const trim = {}
      for (let j = 0; j + 1 < upper.length; j++) {
        const a = upper[j], b = upper[j + 1], lap = a.x + a.w / 2 - (b.x - b.w / 2)
        if (lap > 0.5 && a.w - lap >= 9) trim[a.id] = { w: a.w - lap, x: a.x - lap / 2 }
      }
      items = items.map((i) => (trim[i.id] ? { ...i, ...trim[i.id] } : i))
      // things standing on the counter that now bump into the next one slide left
      const counter = items.filter((i) => southWall(i) && i.mount === 'counter').sort((a, b) => b.x - a.x)
      const slide = {}
      for (let j = 1; j < counter.length; j++) {
        const right = counter[j - 1], left = counter[j]
        const rl = (slide[right.id] ?? right.x) - right.w / 2, lap = left.x + left.w / 2 - rl
        if (lap > 0.25) slide[left.id] = Math.max(k.x + left.w / 2, left.x - lap)
      }
      items = items.map((i) => (slide[i.id] != null ? { ...i, x: slide[i.id] } : i))
      run = runOf()
      end = Math.max(k.x, ...run.map((i) => i.x + i.w / 2))
    }
  }
  // the base cabinet that stood beside the range goes to the free end of the fridge wall, or out if there's no room
  if (topBase && sink && dw) {
    const tb = items.find((i) => i.id === topBase.id)
    const free = tb && !run.includes(tb) && end + tb.w <= k.x + k.w + 0.5
    if (free) {
      const y = k.y + k.d - tb.d / 2
      items = items.map((i) => (i.id === tb.id ? { ...i, x: end + tb.w / 2, y, rot: 180 } : blender && i.id === blender.id ? { ...i, x: end + tb.w / 2, y: y + 2, rot: 180 } : i))
    } else if (tb && !run.includes(tb)) {
      items = items.filter((i) => i.id !== tb.id && i.id !== blender?.id)
    }
  }
  return { ...done, house: { ...design.house, rooms }, items: inside(items) }
}

export function seedDesigns() {
  const oldHouse = defaultHouse(OLD_KITCHEN)
  const a = upgradeKitchen(blankDesign('Layout A — original kitchen', photoItems(oldHouse), oldHouse))
  const house = a.house
  // Mathys's own reworked kitchen (src/layouts/layout-b.json, exported from the app); converted if sizes change later
  const b = upgradeKitchen({ ...structuredClone(LAYOUT_B), id: uid(), name: 'Layout B — my kitchen' })
  const va = viewOf(a, ['kitchen'])
  const bq = suggestBanquette(va)
  const c = { ...blankDesign('Layout C — banquette for six', bq ? mergeView(a, va, bq.items) : a.items, structuredClone(house)), kitchenFix: KITCHEN_FIX }
  const rd = suggestDining(va)
  const d = { ...blankDesign('Layout D — freestanding table for six', rd ? mergeView(a, va, rd.items) : a.items, structuredClone(house)), kitchenFix: KITCHEN_FIX }
  const now = Date.now()
  return [a, b, c, d].map((x, i) => ({ id: x.id, name: x.name, updatedAt: now - i, data: structuredClone(x), versions: [] }))
}

/** A one-room kitchen design (v2) becomes a whole-house design: the old room is the kitchen. */
export function migrateDesign(d) {
  if (!d) return d
  if (d.house) return upgradeKitchen(d)
  const house = defaultHouse(OLD_KITCHEN)
  const k = house.rooms[0]
  const r = d.room || {}
  Object.assign(k, {
    h: r.h ?? k.h, floor: r.floor ?? k.floor, wallColor: r.wallColor ?? k.wallColor,
    ceilingColor: r.ceilingColor ?? k.ceilingColor, trimColor: r.trimColor ?? k.trimColor, backsplash: r.backsplash ?? k.backsplash,
    backsplashTop: r.backsplashTop ?? k.backsplashTop,
  })
  // the kitchen-only version drew the window wall at the top; in the house it is the west wall, so turn it
  const ops = (r.openings || []).map((o) => ({ ...o, side: o.side || o.wall }))
  for (const side of ['N', 'E', 'S', 'W']) {
    if (r.walls?.[side] === 'open') ops.push({ id: 'open' + side, side, type: 'open', pos: 0, width: side === 'N' || side === 'S' ? (r.w ?? 144) : (r.d ?? 120), height: 80, sill: 0 })
  }
  const turned = legacyKitchen({ w: r.w ?? 144, d: r.d ?? 120, openings: r.openings ? ops : null, backsplashWalls: r.backsplashWalls }, d.items || [])
  Object.assign(k, { w: turned.room.w, d: turned.room.d, backsplashWalls: turned.room.backsplashWalls })
  if (r.openings) k.openings = turned.room.openings
  const { room, ...rest } = d
  void room
  return upgradeKitchen({ ...rest, house, items: [...offsetItems(turned.items, KITCHEN_ORIGIN), ...houseItems(house)] })
}
const fixSaved = (list) => {
  let fresh = null
  return list.map((e) => {
    // a starter layout that was never re-saved (no versions) is rebuilt for the current kitchen instead of squeezed
    // (only for designs from before the kitchen was measured: later ones may hold edits and are converted instead)
    if (!e.versions?.length && (e.data?.kitchenFix || 0) < 4 && /^Layout [ABC] — /.test(e.name)) {
      fresh = fresh || seedDesigns()
      const f = fresh.find((s) => s.name === e.name)
      if (f) return { ...e, data: { ...f.data, id: e.data.id ?? e.id, name: e.name } }
    }
    return { ...e, data: upgradeKitchen(e.data), versions: (e.versions || []).map((v) => ({ ...v, data: upgradeKitchen(v.data) })) }
  })
}

function load() {
  try {
    const designs = JSON.parse(localStorage.getItem(LS_DESIGNS) || 'null')
    const state = JSON.parse(localStorage.getItem(LS_STATE) || 'null')
    if (state?.design?.house) {
      // designs saved before the kitchen was corrected to 12' x 10' are converted once (see upgradeKitchen)
      return { designs: designs && designs.length ? fixSaved(designs) : seedDesigns(), design: upgradeKitchen(state.design), ui: state.ui || {} }
    }
  } catch (e) { console.warn('Could not read saved designs', e) }
  // bring forward designs saved by the kitchen-only version
  try {
    const old = JSON.parse(localStorage.getItem(LS_OLD_DESIGNS) || 'null')
    const oldState = JSON.parse(localStorage.getItem(LS_OLD_STATE) || 'null')
    if (old && old.length) {
      const designs = old.map((e) => ({ ...e, data: migrateDesign(e.data), versions: (e.versions || []).map((v) => ({ ...v, data: migrateDesign(v.data) })) }))
      const design = oldState?.design ? migrateDesign(oldState.design) : structuredClone(designs[0].data)
      const { wallVis, ...ui } = oldState?.ui || {}
      void wallVis
      return { designs, design, ui }
    }
  } catch (e) { console.warn('Could not migrate older designs', e) }
  const designs = seedDesigns()
  return { designs, design: structuredClone(designs[1].data), ui: {} }
}

const initial = load()

const DEFAULT_UI = {
  units: 'imperial',
  snapGrid: true, gridSize: 1, snapWalls: true, snapObjects: true,
  collisionMode: 'block', // 'block' | 'warn'
  quality: 'realistic', // 'basic' | 'realistic' | 'presentation'
  layout: 'split', // 'split' | '3d' | '2d'
  camera: 'persp', // 'persp' | 'ortho'
  tool: 'select', // 'select' | 'translate' | 'rotate' | 'scale' | 'measure'
  walk: false,
  autoHideWalls: true,
  wallMode: 'auto', // 'auto' (cut away walls facing the camera) | 'all' | 'low' | 'none'
  viewRooms: ['kitchen'],
  activeRoom: null,
  showCeiling: false,
  show: { dims: true, zones: true, walkable: false, labels: true, grid: true },
  hiddenKinds: {},
  advancedUnlock: false,
  leftTab: 'library',
  libCat: 'cabinets',
}

export const useStore = create((set, get) => ({
  design: initial.design,
  designs: initial.designs,
  ui: { ...DEFAULT_UI, ...initial.ui, walk: false, tool: 'select' },
  selection: [],
  wall: null, // selected wall: { pid, at } (piece id from wallPieces, and where along it it was clicked)
  hover: null,
  past: [],
  future: [],
  pending: null,
  clipboard: [],
  guides: [],
  dirty: false,
  toast: null,
  view: { preset: 'iso', nonce: 0 },
  modal: null, // 'designs' | 'compare' | 'rooms' | null
  measure: null,

  // ---------- helpers ----------
  setUI: (patch) => set((s) => ({ ui: { ...s.ui, ...(typeof patch === 'function' ? patch(s.ui) : patch) } })),
  setShow: (k, v) => set((s) => ({ ui: { ...s.ui, show: { ...s.ui.show, [k]: v } } })),
  setView: (preset) => set((s) => ({ view: { preset, nonce: s.view.nonce + 1 } })),
  setModal: (modal) => set({ modal }),
  setHover: (id) => { if (get().hover !== id) set({ hover: id }) },
  setMeasure: (measure) => set({ measure }),
  notify: (msg, level = 'info') => {
    const id = Date.now()
    set({ toast: { msg, level, id } })
    setTimeout(() => { if (get().toast?.id === id) set({ toast: null }) }, 4200)
  },

  // ---------- history ----------
  /** Remember the current design; it's pushed to the undo stack on the first real change. */
  begin: () => set((s) => ({ pending: s.pending || s.design })),
  end: () => set({ pending: null, guides: [] }),
  _apply: (design) => set((s) => {
    if (design === s.design) return {}
    return { design, past: [...s.past, s.pending || s.design].slice(-MAX_HISTORY), future: [], pending: null, dirty: true }
  }),
  /** Change without adding a new undo step (used while dragging, after begin()). */
  _live: (design) => set((s) => (s.pending
    ? { design, past: [...s.past, s.pending].slice(-MAX_HISTORY), future: [], pending: null, dirty: true }
    : { design, dirty: true })),
  undo: () => set((s) => {
    if (!s.past.length) return {}
    const prev = s.past[s.past.length - 1]
    const ids = new Set(prev.items.map((i) => i.id))
    return { design: prev, past: s.past.slice(0, -1), future: [s.design, ...s.future], selection: s.selection.filter((id) => ids.has(id)), dirty: true }
  }),
  redo: () => set((s) => {
    if (!s.future.length) return {}
    const next = s.future[0]
    const ids = new Set(next.items.map((i) => i.id))
    return { design: next, future: s.future.slice(1), past: [...s.past, s.design], selection: s.selection.filter((id) => ids.has(id)), dirty: true }
  }),

  // ---------- selection ----------
  select: (id, additive = false, single = false) => set((s) => {
    if (!id) return { selection: [], wall: null }
    const it = s.design.items.find((i) => i.id === id)
    if (!it) return {}
    const group = it.groupId && !single ? s.design.items.filter((i) => i.groupId === it.groupId).map((i) => i.id) : [id]
    if (additive) {
      const has = s.selection.includes(id)
      return { selection: has ? s.selection.filter((x) => !group.includes(x)) : [...new Set([...s.selection, ...group])] }
    }
    return { selection: group, wall: null }
  }),
  selectMany: (ids) => set({ selection: ids, wall: null }),
  clearSelection: () => set({ selection: [], wall: null }),
  selectWall: (pid, at) => set({ wall: pid ? { pid, at } : null, selection: [] }),

  // ---------- item edits ----------
  /** Patch items. live=true → no extra undo step (caller used begin()). Returns false if blocked. */
  patchItems: (ids, patch, { live = false, force = false } = {}) => {
    const s = get()
    const idset = new Set(ids)
    const next = s.design.items.map((it) => {
      if (!idset.has(it.id)) return it
      const p = typeof patch === 'function' ? patch(it) : patch
      if (!p) return it
      const { props, ...rest } = p
      return { ...it, ...rest, props: props ? { ...it.props, ...props } : it.props }
    })
    const design = { ...s.design, items: next }
    const v = VW(s), v2 = { ...v, items: next }
    if (!force && s.ui.collisionMode === 'block') {
      const moved = next.filter((it, i) => idset.has(it.id) && it !== s.design.items[i])
      const geomChanged = moved.some((m) => {
        const o = s.design.items.find((x) => x.id === m.id)
        return o.x !== m.x || o.y !== m.y || o.z !== m.z || o.w !== m.w || o.d !== m.d || o.h !== m.h || o.rot !== m.rot
      })
      if (geomChanged) {
        const others = next.filter((it) => !idset.has(it.id) && !it.hidden)
        const wasOk = canPlace(s.design.items.filter((it) => idset.has(it.id)), others, v)
        if (wasOk && !canPlace(moved, others, v2)) return false
      }
    }
    if (live) get()._live(design); else get()._apply(design)
    return true
  },
  patchProps: (ids, props) => get().patchItems(ids, { props }, { force: true }),

  // ---------- rooms ----------
  /** The room the finish / room panels edit: the chosen one if it is in view, else the first room in view. */
  activeRoomId: () => {
    const s = get()
    const ids = cleanIds(s.design.house, s.ui.viewRooms)
    return ids.includes(s.ui.activeRoom) ? s.ui.activeRoom : ids[0]
  },
  setViewRooms: (ids) => {
    const s = get()
    const use = cleanIds(s.design.house, ids)
    const v = viewOf(s.design, use)
    const inView = new Set(v.items.map((i) => i.id))
    set({ ui: { ...s.ui, viewRooms: use, activeRoom: use.includes(s.ui.activeRoom) ? s.ui.activeRoom : use[0], walk: false }, selection: s.selection.filter((id) => inView.has(id)) })
    s.setView('iso')
  },
  /** Edit a room. Moving a room carries everything inside it along. */
  setRoomProps: (roomId, patch, live = false) => {
    const s = get()
    const d = s.design
    const r = d.house.rooms.find((x) => x.id === roomId)
    if (!r) return
    const next = { ...r, ...patch }
    let items = d.items
    const dx = (next.x ?? r.x) - r.x, dy = (next.y ?? r.y) - r.y
    if (dx || dy) items = items.map((it) => (it.x >= r.x - 0.5 && it.x <= r.x + r.w + 0.5 && it.y >= r.y - 0.5 && it.y <= r.y + r.d + 0.5 ? { ...it, x: it.x + dx, y: it.y + dy } : it))
    if (patch.h != null && patch.h !== r.h) {
      items = items.map((it) => (it.mount === 'ceiling' && it.x >= next.x && it.x <= next.x + next.w && it.y >= next.y && it.y <= next.y + next.d ? { ...it, z: patch.h - it.h } : it))
    }
    const nd = { ...d, house: { ...d.house, rooms: d.house.rooms.map((x) => (x.id === roomId ? next : x)) }, items }
    if (live) s._live(nd); else s._apply(nd)
  },
  setRoom: (patch, roomId) => get().setRoomProps(roomId || get().activeRoomId(), patch),
  /**
   * Turn rooms a quarter turn (dir 1 = clockwise on the plan, -1 = counter-clockwise).
   * Doors, windows, open sides, backsplash walls and every item inside turn with them.
   * One room turns in place; several (or the whole floor) turn as a block. The block's
   * top-left corner stays put so nothing jumps off the plan.
   */
  rotateRooms: (ids, dir = 1) => {
    const s = get()
    const d = s.design
    const out = turnBlock(d.house.rooms, d.items, ids, dir)
    if (out) s._apply({ ...d, house: { ...d.house, rooms: out.rooms }, items: out.items })
  },
  addRoom: () => {
    const s = get()
    const d = s.design
    const maxX = Math.max(...d.house.rooms.map((r) => r.x + r.w))
    const id = 'room' + uid().slice(-5)
    const room = {
      id, name: `Room ${d.house.rooms.length + 1}`, type: 'other', x: maxX + 4.5, y: 0, w: 120, d: 120, h: 96,
      floor: 'maple', wallColor: 'pale-grey', ceilingColor: '#f4f4f2', trimColor: '#f6f5f1', backsplash: 'none', backsplashWalls: [], backsplashTop: 54,
      openings: [{ id: uid(), side: 'W', type: 'door', pos: 40, width: 32, sill: 0, height: 80 }],
    }
    s._apply({ ...d, house: { ...d.house, rooms: [...d.house.rooms, room] } })
    return id
  },
  removeRoom: (roomId) => {
    const s = get()
    const d = s.design
    if (d.house.rooms.length < 2) return
    const r = d.house.rooms.find((x) => x.id === roomId)
    if (!r) return
    const inside = (it) => it.x >= r.x && it.x <= r.x + r.w && it.y >= r.y && it.y <= r.y + r.d
    s._apply({ ...d, house: { ...d.house, rooms: d.house.rooms.filter((x) => x.id !== roomId) }, items: d.items.filter((it) => !inside(it)) })
    set((st) => ({ ui: { ...st.ui, viewRooms: cleanIds(st.design.house, st.ui.viewRooms) } }))
  },
  /** Send items to another room (it joins the view so you can see where they went). */
  moveItemsToRoom: (ids, roomId) => {
    const s = get()
    const d = s.design
    const room = d.house.rooms.find((r) => r.id === roomId)
    if (!room) return
    const viewIds = cleanIds(d.house, [...s.ui.viewRooms, roomId])
    let items = d.items
    const moved = []
    for (const id of ids) {
      const it = items.find((i) => i.id === id)
      if (!it || it.locked) continue
      const rest = items.filter((i) => i.id !== id)
      const v = viewOf({ ...d, items: rest }, viewIds)
      const probe = { ...it, z: it.mount === 'counter' ? 0 : it.mount === 'ceiling' ? room.h - it.h : it.z, mount: it.mount === 'counter' ? 'floor' : it.mount }
      const spot = findFreeSpot(probe, v.items, v, { x: room.x + room.w / 2, y: room.y + room.d / 2 }, roomId)
      const next = { ...it, x: spot.x, y: spot.y, rot: spot.rot ?? it.rot }
      if (it.mount === 'ceiling') next.z = room.h - it.h
      if (it.mount === 'counter') next.z = spot.z ?? surfaceBelow(next, spot.x, spot.y, rest, d)
      items = items.map((i) => (i.id === id ? next : i))
      moved.push(next)
    }
    if (!moved.length) return
    s._apply({ ...d, items })
    set((st) => ({ ui: { ...st.ui, viewRooms: viewIds } }))
    s.notify(`Moved ${moved.length === 1 ? moved[0].name : moved.length + ' objects'} to ${room.name}.`, 'ok')
  },
  setCountertop: (patch) => get()._apply({ ...get().design, countertop: { ...get().design.countertop, ...patch } }),
  setLighting: (patch, live = false) => {
    const d = { ...get().design, lighting: { ...get().design.lighting, ...patch } }
    if (live) get()._live(d); else get()._apply(d)
  },
  setLightPreset: (preset) => get()._apply({ ...get().design, lighting: { preset, ...LIGHT_PRESETS[preset] } }),
  renameDesign: (name) => set((s) => ({ design: { ...s.design, name }, dirty: true })),

  setOpening: (roomId, id, patch) => {
    const r = get().design.house.rooms.find((x) => x.id === roomId)
    if (r) get().setRoomProps(roomId, { openings: r.openings.map((o) => (o.id === id ? { ...o, ...patch } : o)) })
  },
  addOpening: (roomId, type) => {
    const r = get().design.house.rooms.find((x) => x.id === roomId)
    if (!r) return
    const o = type === 'door'
      ? { id: uid(), side: 'E', type: 'door', pos: Math.max(0, Math.min(40, r.d - 32)), width: 32, sill: 0, height: 80 }
      : type === 'opening' ? { id: uid(), side: 'E', type: 'opening', pos: 0, width: Math.min(48, r.d), sill: 0, height: 84 }
        : { id: uid(), side: 'E', type: 'window', pos: Math.max(0, Math.min(30, r.d - 36)), width: 36, sill: 40, height: 40 }
    get().setRoomProps(roomId, { openings: [...r.openings, o] })
  },
  removeOpening: (roomId, id) => {
    const r = get().design.house.rooms.find((x) => x.id === roomId)
    if (r) get().setRoomProps(roomId, { openings: r.openings.filter((o) => o.id !== id) })
  },

  // ---------- walls ----------
  /** The wall piece with this id (walls are rebuilt from the rooms, so a piece is found by its id). */
  wallPiece: (pid) => wallPieces(get().design.house).find((p) => p.id === pid) || null,
  /**
   * Take away a stretch [a, b] of a wall (the whole wall when a/b are left out): it becomes open, like the
   * kitchen's open side. Doors and windows inside that stretch go with it.
   */
  removeWall: (pid, a, b) => {
    const s = get(), p = s.wallPiece(pid)
    if (!p) return
    a = Math.max(p.a, a ?? p.a); b = Math.min(p.b, b ?? p.b)
    if (b - a < 1) return
    const host = p.rooms[0], side = p.sides[host]
    const rooms = s.design.house.rooms.map((r) => {
      if (!p.rooms.includes(r.id)) return r
      const sd = p.sides[r.id], L = sideLine(r, sd)
      let ops = (r.openings || []).filter((o) => !(o.side === sd && o.type !== 'open' && L.s0 + o.pos >= a - 0.5 && L.s0 + o.pos + o.width <= b + 0.5))
      if (r.id === host) ops = [...ops, { id: uid(), side, type: 'open', pos: a - L.s0, width: b - a, sill: 0, height: r.h }]
      return { ...r, openings: ops }
    })
    s._apply({ ...s.design, house: { ...s.design.house, rooms } })
  },
  /** Put back the wall over [a, b] of a piece (the whole piece when left out): open stretches there are cut away. */
  restoreWall: (pid, a, b) => {
    const s = get(), p = s.wallPiece(pid)
    if (!p) return
    a = Math.max(p.a, a ?? p.a); b = Math.min(p.b, b ?? p.b)
    const rooms = s.design.house.rooms.map((r) => {
      if (!p.rooms.includes(r.id)) return r
      const sd = p.sides[r.id], L = sideLine(r, sd)
      const ops = []
      for (const o of r.openings || []) {
        const oa = L.s0 + o.pos, ob = oa + o.width
        if (o.side !== sd || o.type !== 'open' || ob <= a + 0.5 || oa >= b - 0.5) { ops.push(o); continue }
        if (a - oa >= 1) ops.push({ ...o, width: a - oa })
        if (ob - b >= 1) ops.push({ ...o, id: uid(), pos: b - L.s0, width: ob - b })
      }
      return { ...r, openings: ops }
    })
    s._apply({ ...s.design, house: { ...s.design.house, rooms } })
  },
  /** Add a window, door or doorway centred where the wall was clicked (on the side of the room in view). */
  addWallOpening: (pid, type, at) => {
    const s = get(), p = s.wallPiece(pid)
    if (!p) return
    const ids = s.ui.viewRooms
    const rid = p.rooms.find((id) => ids.includes(id)) || p.rooms[0]
    const r = s.design.house.rooms.find((x) => x.id === rid), sd = p.sides[rid], L = sideLine(r, sd)
    const spec = type === 'door' ? { width: 32, sill: 0, height: 80 } : type === 'opening' ? { width: 36, sill: 0, height: 84 } : { width: 36, sill: 40, height: 40 }
    const width = Math.min(spec.width, p.b - p.a)
    const c = Math.max(p.a + width / 2, Math.min(p.b - width / 2, at ?? (p.a + p.b) / 2))
    const o = { id: uid(), side: sd, type, pos: Math.round((c - width / 2 - L.s0) * 2) / 2, ...spec, width }
    s.setRoomProps(rid, { openings: [...(r.openings || []), o] })
    return o.id
  },
  /** Paint one face of a wall (the face looking into this room); null goes back to the room's wall colour. */
  setWallFaceColor: (roomId, side, color) => {
    const r = get().design.house.rooms.find((x) => x.id === roomId)
    if (!r) return
    const sideColors = { ...(r.sideColors || {}) }
    if (color) sideColors[side] = color; else delete sideColors[side]
    get().setRoomProps(roomId, { sideColors })
  },

  addItem: (type, over = {}, near = null) => {
    const s = get()
    const v = VW(s)
    const rid = near ? roomAt(s.design.house, near.x, near.y)?.id : s.activeRoomId()
    const room = s.design.house.rooms.find((r) => r.id === rid) || v.room.rooms[0]
    const it = makeItem(type, over, room.h)
    if (over.x == null || near) {
      const spot = findFreeSpot(it, v.items, v, near, near ? null : room.id)
      it.x = spot.x; it.y = spot.y
      if (spot.z != null) it.z = spot.z
      if (spot.rot != null) it.rot = spot.rot
      if (spot.crowded) s.notify(`${it.name} was added, but there is no free spot — it overlaps something. Move it or free up space.`, 'warn')
    }
    s._apply({ ...s.design, items: [...s.design.items, it] })
    set({ selection: [it.id] })
    return it.id
  },
  /** Add a table with six chairs arranged around it. */
  addDiningSet: (tableType, chairType = 'chair-windsor') => {
    const s = get()
    const table = makeItem(tableType)
    const v = VW(s)
    const spot = findFreeSpot({ ...table, w: table.w + 26, d: table.d + 26 }, v.items, v, null, s.activeRoomId())
    table.x = spot.x; table.y = spot.y
    const proto = makeItem(chairType)
    const chairs = chairSlots(table, 6, proto, 'ends').map((p) => makeItem(chairType, p))
    s._apply({ ...s.design, items: [...s.design.items, table, ...chairs] })
    set({ selection: [table.id] })
  },
  arrangeChairs: (tableId, mode = 'ends', n = 6) => {
    const s = get()
    const table = s.design.items.find((i) => i.id === tableId)
    if (!table) return
    const all = VW(s).items.filter((i) => i.kind === 'chair' && (i.props.seats || 1) === 1 && !i.locked)
    const near = chairsAt(table, all)
    const pool = [...near, ...all.filter((c) => !near.includes(c))]
    const proto = pool[0] || makeItem('chair-windsor')
    const slots = chairSlots(table, n, proto, mode)
    const used = new Map()
    const extra = []
    slots.forEach((p, i) => { if (pool[i]) used.set(pool[i].id, p); else extra.push(makeItem(proto.type, { ...p, w: proto.w, d: proto.d, h: proto.h, props: proto.props })) })
    const items = [...s.design.items.map((it) => (used.has(it.id) ? { ...it, ...used.get(it.id) } : it)), ...extra]
    s._apply({ ...s.design, items })
  },
  applySuggestion: (kind = 'free') => {
    const s = get()
    const v = VW(s)
    const res = kind === 'banquette' ? suggestBanquette(v) : suggestDining(v)
    if (!res) { s.notify('No six-seat arrangement fits around the current cabinets and appliances. Try freeing floor space, slimmer chairs, the banquette option, or add the living room to the view.', 'warn'); return false }
    s._apply({ ...s.design, items: mergeView(s.design, v, res.items) })
    set({ selection: [res.tableId] })
    s.notify(`${res.note} ${res.errors ? `${res.errors} problem(s) remain.` : res.warns ? `${res.warns} tight spot(s) flagged in Space check.` : 'All checks pass.'}`, res.errors ? 'warn' : 'ok')
    return true
  },

  removeSelected: () => {
    const s = get()
    const sel = new Set(s.selection)
    const blocked = s.design.items.filter((i) => sel.has(i.id) && i.locked)
    const items = s.design.items.filter((i) => !sel.has(i.id) || i.locked)
    if (blocked.length) s.notify(`${blocked.map((b) => b.name).join(', ')} ${blocked.length > 1 ? 'are' : 'is'} locked and was not deleted.`, 'warn')
    if (items.length === s.design.items.length) return
    s._apply({ ...s.design, items })
    set({ selection: blocked.map((b) => b.id) })
  },
  _cloneInto: (sources, offset) => {
    const s = get()
    const gmap = new Map()
    const made = []
    let placed = [...s.design.items]
    for (const src of sources) {
      const copy = { ...structuredClone(src), id: uid(), locked: false, fixed: false, name: src.name.replace(/ copy$/, '') + ' copy' }
      if (src.groupId) { if (!gmap.has(src.groupId)) gmap.set(src.groupId, uid()); copy.groupId = gmap.get(src.groupId) }
      const v = VW(s)
      const spot = findFreeSpot(copy, placed.filter((p) => v.items.includes(p) || made.includes(p)), v, { x: src.x + offset, y: src.y + offset })
      copy.x = spot.x; copy.y = spot.y
      if (copy.mount === 'counter' && spot.z != null) copy.z = spot.z
      made.push(copy); placed.push(copy)
    }
    s._apply({ ...s.design, items: placed })
    set({ selection: made.map((m) => m.id) })
  },
  duplicateSelected: () => {
    const s = get()
    const src = s.design.items.filter((i) => s.selection.includes(i.id))
    if (src.length) s._cloneInto(src, 6)
  },
  copy: () => set((s) => ({ clipboard: structuredClone(s.design.items.filter((i) => s.selection.includes(i.id))) })),
  paste: () => { const s = get(); if (s.clipboard.length) s._cloneInto(s.clipboard, 9) },
  group: () => {
    const s = get()
    if (s.selection.length < 2) return
    const g = uid()
    s._apply({ ...s.design, items: s.design.items.map((i) => (s.selection.includes(i.id) ? { ...i, groupId: g } : i)) })
    s.notify(`Grouped ${s.selection.length} objects. Alt-click selects a single member.`)
  },
  ungroup: () => {
    const s = get()
    s._apply({ ...s.design, items: s.design.items.map((i) => (s.selection.includes(i.id) ? { ...i, groupId: null } : i)) })
  },
  rotateSelected: (delta) => {
    const s = get()
    const ids = s.selection.filter((id) => !s.design.items.find((i) => i.id === id)?.locked)
    if (!ids.length) return
    const ok = s.patchItems(ids, (it) => {
      const next = { ...it, rot: normDeg(it.rot + delta) }
      const [x, y] = clampToRoom(next, it.x, it.y, VW(s).room)
      return { rot: next.rot, x, y }
    })
    if (!ok) s.notify('Not enough room to rotate here — it would hit something.', 'warn')
  },
  nudgeSelected: (dx, dy) => {
    const s = get()
    const ids = s.selection.filter((id) => !s.design.items.find((i) => i.id === id)?.locked)
    if (!ids.length) return
    const space = VW(s).room
    s.patchItems(ids, (it) => { const [x, y] = clampToRoom(it, it.x + dx, it.y + dy, space); return { x, y } })
  },
  toggleExtend: (id) => {
    const s = get()
    const t = s.design.items.find((i) => i.id === id)
    if (!t?.props.extendable) return
    const ext = !t.props.extended
    const ok = s.patchItems([id], { w: t.w + (ext ? t.props.leaf : -t.props.leaf), props: { extended: ext } })
    if (!ok) s.notify('No room to extend the table here.', 'warn')
  },

  // ---------- dragging (shared by the 2D plan and the 3D view) ----------
  dragStart: (primaryId) => {
    const s = get()
    let ids = s.selection.includes(primaryId) ? s.selection : [primaryId]
    const items = s.design.items
    const movable = items.filter((i) => ids.includes(i.id) && !i.locked)
    if (!movable.length || !movable.some((m) => m.id === primaryId)) return null
    const riders = movable.flatMap((m) => ridersOf(m, items, s.design)).filter((r) => !ids.includes(r.id))
    const all = [...movable, ...riders]
    s.begin()
    return { primaryId, start: Object.fromEntries(all.map((i) => [i.id, { x: i.x, y: i.y, z: i.z }])), ids: all.map((i) => i.id) }
  },
  dragMove: (session, dx, dy) => {
    if (!session) return
    const s = get()
    const { design, ui } = s
    const view = VW(s)
    const idset = new Set(session.ids)
    const primary = design.items.find((i) => i.id === session.primaryId)
    if (!primary) return
    const others = design.items.filter((i) => !idset.has(i.id) && !i.hidden)
    const p0 = session.start[primary.id]
    const snapped = snapPosition(primary, p0.x + dx, p0.y + dy, others.filter((o) => view.items.includes(o)), view, ui)
    let ddx = snapped.x - p0.x, ddy = snapped.y - p0.y
    const build = (ax, ay) => design.items.filter((i) => idset.has(i.id)).map((i) => {
      const st = session.start[i.id]
      let [x, y] = clampToRoom(i, st.x + ax, st.y + ay, view.room)
      const m = { ...i, x, y }
      // dropped into a cabinet's appliance hole: turn it to face the same way as the cabinet
      if (snapped.rot != null && session.ids.length === 1) m.rot = snapped.rot
      if (i.mount === 'counter' && session.ids.length === 1) m.z = surfaceBelow(m, x, y, others, design)
      return m
    })
    // objects only change room through an open side or a doorway, never through a wall
    const cur0 = design.items.find((i) => i.id === primary.id)
    const reachable = (list) => { const m = list.find((i) => i.id === primary.id); return !m || pathClear(view.room, cur0.x, cur0.y, m.x, m.y) }
    let moved = build(ddx, ddy)
    let guides = snapped.guides
    if (!reachable(moved)) {
      const cx = cur0.x - p0.x, cy = cur0.y - p0.y
      const tryX = build(ddx, cy), tryY = build(cx, ddy)
      if (reachable(tryX) && (ui.collisionMode !== 'block' || canPlace(tryX, others, view))) moved = tryX
      else if (reachable(tryY) && (ui.collisionMode !== 'block' || canPlace(tryY, others, view))) moved = tryY
      else return
      guides = []
    }
    if (ui.collisionMode === 'block' && !canPlace(moved, others, view)) {
      // slide along one axis from where the object currently is
      const cur = design.items.find((i) => i.id === primary.id)
      const cx = cur.x - p0.x, cy = cur.y - p0.y
      const tryX = build(ddx, cy), tryY = build(cx, ddy)
      if (canPlace(tryX, others, view) && reachable(tryX)) moved = tryX
      else if (canPlace(tryY, others, view) && reachable(tryY)) moved = tryY
      else return
      guides = []
    }
    const map = new Map(moved.map((m) => [m.id, m]))
    s._live({ ...design, items: design.items.map((i) => map.get(i.id) || i) })
    set({ guides })
  },
  dragEnd: () => get().end(),

  /** Resize keeping the opposite face fixed. axis: 'w' | 'd', sign: +1/-1 = which face moves. */
  resizeTo: (id, axis, sign, size) => {
    const s = get()
    const it = s.design.items.find((i) => i.id === id)
    if (!it || it.locked) return
    const lim = limitsFor(it)[axis] || [2, 200]
    const g = s.ui.snapGrid ? s.ui.gridSize : 0
    let v = g ? Math.round(size / g) * g : size
    v = Math.min(Math.max(v, lim[0]), lim[1])
    const delta = (v - it[axis]) / 2 * sign
    const r = (it.rot * Math.PI) / 180
    const lx = axis === 'w' ? delta : 0, lz = axis === 'd' ? delta : 0
    const patch = { [axis]: v, x: it.x + lx * Math.cos(r) + lz * Math.sin(r), y: it.y - lx * Math.sin(r) + lz * Math.cos(r) }
    if (it.props.shape === 'round') { patch.w = v; patch.d = v; patch.x = it.x; patch.y = it.y }
    const cand = { ...it, ...patch }
    if (!inBounds(cand, VW(s).room)) return
    s.patchItems([id], patch, { live: true })
  },

  // ---------- saved designs ----------
  /**
   * Write the saved designs to the browser. If storage is full, drop the oldest saved
   * versions (never the designs themselves) until it fits. Returns false if it still can't.
   */
  _persistDesigns: (designs) => {
    let keep = MAX_VERSIONS
    for (;;) {
      const list = keep === MAX_VERSIONS ? designs : designs.map((d) => ({ ...d, versions: d.versions.slice(0, keep) }))
      try {
        localStorage.setItem(LS_DESIGNS, JSON.stringify(list))
        markChanged()
        if (keep !== MAX_VERSIONS) {
          set({ designs: list })
          get().notify(`Browser storage was full, so older saved versions were trimmed to ${keep} per design.`, 'warn')
        }
        return true
      } catch (e) {
        console.warn(e)
        if (keep === 0) {
          get().notify('Could not save: browser storage is full. Export the design (JSON) or delete old designs.', 'warn')
          return false
        }
        keep = Math.floor(keep / 2)
      }
    }
  },
  saveDesign: () => {
    const s = get()
    const now = Date.now()
    const existing = s.designs.find((d) => d.id === s.design.id)
    let designs
    if (existing) {
      const versions = [{ ts: existing.updatedAt, data: existing.data }, ...existing.versions].slice(0, MAX_VERSIONS)
      designs = s.designs.map((d) => (d.id === s.design.id ? { ...d, name: s.design.name, updatedAt: now, data: s.design, versions } : d))
    } else designs = [{ id: s.design.id, name: s.design.name, updatedAt: now, data: s.design, versions: [] }, ...s.designs]
    set({ designs, dirty: false })
    if (s._persistDesigns(designs)) s.notify(`Saved “${s.design.name}”.`, 'ok')
  },
  saveAs: (name) => {
    const s = get()
    const design = { ...structuredClone(s.design), id: uid(), name }
    const designs = [{ id: design.id, name, updatedAt: Date.now(), data: design, versions: [] }, ...s.designs]
    set({ design, designs, dirty: false, past: [], future: [] })
    if (s._persistDesigns(designs)) s.notify(`Saved as “${name}”.`, 'ok')
  },
  openDesign: (id) => {
    const s = get()
    const d = s.designs.find((x) => x.id === id)
    if (!d) return
    set({ design: structuredClone(d.data), selection: [], past: [], future: [], dirty: false, modal: null })
    s.notify(`Opened “${d.name}”.`)
  },
  duplicateDesign: (id) => {
    const s = get()
    const d = s.designs.find((x) => x.id === id)
    if (!d) return
    const nid = uid()
    const name = d.name + ' (copy)'
    const designs = [{ id: nid, name, updatedAt: Date.now(), data: { ...structuredClone(d.data), id: nid, name }, versions: [] }, ...s.designs]
    set({ designs }); s._persistDesigns(designs)
  },
  renameSaved: (id, name) => {
    const s = get()
    const designs = s.designs.map((d) => (d.id === id ? { ...d, name, data: { ...d.data, name } } : d))
    set({ designs, design: s.design.id === id ? { ...s.design, name } : s.design }); s._persistDesigns(designs)
  },
  deleteDesign: (id) => {
    const s = get()
    const designs = s.designs.filter((d) => d.id !== id)
    set({ designs }); s._persistDesigns(designs)
  },
  restoreVersion: (id, ts) => {
    const s = get()
    const d = s.designs.find((x) => x.id === id)
    const v = d?.versions.find((x) => x.ts === ts)
    if (!v) return
    set({ design: { ...structuredClone(v.data), id, name: d.name }, selection: [], past: [...s.past, s.design], future: [], dirty: true, modal: null })
    s.notify(`Restored the version from ${new Date(ts).toLocaleString()}. Save to keep it.`)
  },
  newDesign: (name, from = 'current') => {
    const s = get()
    const oldHouse = defaultHouse(OLD_KITCHEN)
    const base = from === 'photo' ? { ...upgradeKitchen(blankDesign(name, photoItems(oldHouse), oldHouse)), id: uid(), name } : { ...structuredClone(s.design), id: uid(), name }
    const designs = [{ id: base.id, name, updatedAt: Date.now(), data: base, versions: [] }, ...s.designs]
    set({ design: base, designs, selection: [], past: [], future: [], dirty: false, modal: null }); s._persistDesigns(designs)
  },
  importDesign: (data) => {
    const s = get()
    if (!(data?.house || data?.room) || !Array.isArray(data.items)) { s.notify('That file is not a kitchen design.', 'warn'); return }
    const design = { ...migrateDesign(data), id: uid(), name: (data.name || 'Imported design') }
    design.items = design.items.filter((i) => catalogByType[i.type])
    const designs = [{ id: design.id, name: design.name, updatedAt: Date.now(), data: design, versions: [] }, ...s.designs]
    set({ design, designs, selection: [], past: [], future: [], dirty: false, modal: null }); s._persistDesigns(designs)
    s.notify(`Imported “${design.name}”.`, 'ok')
  },
  /**
   * Called by the crash screen: step back one change and clear anything transient
   * (selection, open dialogs, drag in progress) so the app can draw again.
   */
  recover: () => set((s) => {
    const prev = s.past.length ? s.past[s.past.length - 1] : s.design
    return {
      design: prev, past: s.past.slice(0, -1), future: prev === s.design ? s.future : [s.design, ...s.future],
      selection: [], wall: null, hover: null, pending: null, guides: [], modal: null, measure: null, dirty: true,
      ui: { ...s.ui, walk: false, tool: 'select' },
    }
  }),
  resetAll: async () => {
    for (const k of [LS_DESIGNS, LS_STATE, LS_OLD_DESIGNS, LS_OLD_STATE, LS_SAVED_AT]) localStorage.removeItem(k)
    // empty the save file too, or the next start would load the old designs back from it
    await postFile({ savedAt: Date.now(), state: null, designs: [] })
    location.reload()
  },
}))

// autosave the working copy + preferences
let saveTimer = null
let warnedAutosave = false
useStore.subscribe((s, prev) => {
  if (s.design === prev.design && s.ui === prev.ui) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(LS_STATE, JSON.stringify({ design: useStore.getState().design, ui: useStore.getState().ui }))
      warnedAutosave = false
    } catch (e) {
      console.warn(e)
      if (!warnedAutosave) { warnedAutosave = true; useStore.getState().notify('Autosave failed: browser storage is full. Delete old designs or export this one.', 'warn') }
    }
    markChanged()
  }, 400)
})

// ---------- Save file on disk ----------
// Browser storage alone is not safe: a preview pane can be reset, and another port or browser has its own storage.
// So every change is also written to kitchen-designer/saved-designs.json by the dev server (see vite.config.js).
// On start, whichever copy is newer (browser or file) wins.
const LS_SAVED_AT = 'kd:v9:savedAt'
let fileReady = false
let fileTimer = null
let warnedFile = false
function postFile(data) {
  return fetch('/api/storage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); warnedFile = false })
    .catch((e) => {
      console.warn('Could not write saved-designs.json', e)
      if (!warnedFile) { warnedFile = true; useStore.getState().notify('Could not write the save file on disk; your work is only in this browser for now.', 'warn') }
    })
}
function pushToFile() {
  if (!fileReady) { clearTimeout(fileTimer); fileTimer = setTimeout(pushToFile, 500); return }
  const s = useStore.getState()
  const savedAt = Number(localStorage.getItem(LS_SAVED_AT)) || Date.now()
  postFile({ savedAt, state: { design: s.design, ui: s.ui }, designs: s.designs })
}
function markChanged() {
  try { localStorage.setItem(LS_SAVED_AT, String(Date.now())) } catch (e) { void e }
  clearTimeout(fileTimer)
  fileTimer = setTimeout(pushToFile, 800)
}
fetch('/api/storage')
  .then((r) => (r.ok ? r.json() : null))
  .then((file) => {
    const localAt = Number(localStorage.getItem(LS_SAVED_AT)) || 0
    const hasLocal = !!(localStorage.getItem(LS_STATE) || localStorage.getItem(LS_DESIGNS))
    if (file?.savedAt && file.designs?.length && (file.savedAt > localAt || !hasLocal)) {
      const designs = fixSaved(file.designs)
      const design = upgradeKitchen(file.state?.design || structuredClone(designs[0].data))
      const ui = { ...useStore.getState().ui, ...(file.state?.ui || {}) }
      fileReady = true
      useStore.setState({ designs, design, ui, past: [], future: [], selection: [], dirty: false, modal: null })
      try {
        localStorage.setItem(LS_DESIGNS, JSON.stringify(designs))
        localStorage.setItem(LS_STATE, JSON.stringify({ design, ui }))
        localStorage.setItem(LS_SAVED_AT, String(file.savedAt))
      } catch (e) { console.warn(e) }
      useStore.getState().notify('Loaded your designs from the save file (saved-designs.json).', 'ok')
      return
    }
    fileReady = true
    if (hasLocal && localAt >= (file?.savedAt || 0)) pushToFile()
  })
  .catch((e) => { console.warn('No save file available', e); fileReady = true })

export const getItem = (id) => useStore.getState().design.items.find((i) => i.id === id)
/** React hook: the design seen through the rooms in view. */
export const useView = () => useStore((s) => viewOf(s.design, s.ui.viewRooms))
export { aabb, collides }
