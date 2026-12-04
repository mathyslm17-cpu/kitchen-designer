import * as THREE from 'three'

// ---------- Palettes ----------
export const CABINET_FINISHES = [
  { id: 'white', name: 'Arctic white', color: '#f3f2ee' },
  { id: 'cream', name: 'Cream', color: '#ebe3d2' },
  { id: 'greige', name: 'Greige', color: '#c9c2b6' },
  { id: 'sage', name: 'Sage green', color: '#9aa893' },
  { id: 'forest', name: 'Forest green', color: '#3e5446' },
  { id: 'navy', name: 'Navy', color: '#2c3a55' },
  { id: 'sky', name: 'Dusty blue', color: '#8fa5b8' },
  { id: 'terracotta', name: 'Terracotta', color: '#b9694b' },
  { id: 'charcoal', name: 'Charcoal', color: '#3f4347' },
  { id: 'black', name: 'Matte black', color: '#1f2021' },
  { id: 'oak', name: 'Natural oak', color: '#c9a06c', wood: ['#d2ab78', '#a97f4d'] },
  { id: 'walnut', name: 'Walnut', color: '#6b4630', wood: ['#7a5238', '#4a2f1f'] },
  { id: 'birch', name: 'Birch', color: '#e3cda6', wood: ['#e8d5b0', '#c9ac7c'] },
  { id: 'mint', name: 'Mint', color: '#b9d3c2' },
  { id: 'olive', name: 'Olive', color: '#6f7352' },
  { id: 'teal', name: 'Deep teal', color: '#2f5d62' },
  { id: 'butter', name: 'Butter yellow', color: '#ecd9a0' },
  { id: 'blush', name: 'Blush pink', color: '#e3c1b8' },
  { id: 'taupe', name: 'Mushroom taupe', color: '#a39486' },
  { id: 'burgundy', name: 'Burgundy', color: '#6b2b33' },
  { id: 'lilac', name: 'Soft lilac', color: '#c3b6cf' },
  { id: 'white-oak', name: 'White oak', color: '#d8c3a0', wood: ['#dfcba8', '#b9a27c'] },
  { id: 'smoked-oak', name: 'Smoked oak', color: '#7b6450', wood: ['#86705b', '#5a4637'] },
  { id: 'cherry', name: 'Cherry', color: '#8e4b32', wood: ['#9a5638', '#6b3523'] },
  { id: 'maple', name: 'Maple', color: '#e2c08e', wood: ['#e8c998', '#c9a26c'] },
]

export const COUNTERTOPS = [
  { id: 'laminate-charcoal', name: 'Charcoal laminate', type: 'Laminate', color: '#45423f', tex: 'concrete', a: '#4a4744', b: '#3b3836' },
  { id: 'laminate-white', name: 'White laminate', type: 'Laminate', color: '#eeece6', tex: null },
  { id: 'quartz-white', name: 'White quartz', type: 'Quartz', color: '#f2f0ea', tex: 'granite', a: '#f4f2ec', b: '#dcd8cf' },
  { id: 'quartz-grey', name: 'Grey quartz', type: 'Quartz', color: '#9c9a96', tex: 'granite', a: '#a3a19d', b: '#84827e' },
  { id: 'marble-carrara', name: 'Carrara marble', type: 'Marble', color: '#eeeeec', tex: 'marble', a: '#f3f3f1', b: '#8d9299' },
  { id: 'marble-nero', name: 'Nero marble', type: 'Marble', color: '#232325', tex: 'marble', a: '#1f1f21', b: '#d8d8d8' },
  { id: 'granite-black', name: 'Black granite', type: 'Granite', color: '#26272a', tex: 'granite', a: '#232427', b: '#5a5d63' },
  { id: 'granite-speckled', name: 'Speckled granite', type: 'Granite', color: '#b3a492', tex: 'granite', a: '#bcae9c', b: '#5d5146' },
  { id: 'butcher-block', name: 'Butcher block', type: 'Wood', color: '#d49a4c', tex: 'wood', a: '#dba456', b: '#b57a33' },
  { id: 'wood-walnut', name: 'Walnut top', type: 'Wood', color: '#6b4630', tex: 'wood', a: '#7a5238', b: '#4a2f1f' },
  { id: 'concrete', name: 'Polished concrete', type: 'Concrete', color: '#a5a39e', tex: 'concrete', a: '#aeaca7', b: '#8f8d88' },
  { id: 'calacatta', name: 'Calacatta gold marble', type: 'Marble', color: '#f1eee8', tex: 'marble', a: '#f5f2ec', b: '#b59a64' },
  { id: 'marble-green', name: 'Verde marble', type: 'Marble', color: '#2f4a3e', tex: 'marble', a: '#2f4a3e', b: '#cfe0d4' },
  { id: 'soapstone', name: 'Soapstone', type: 'Stone', color: '#4b5052', tex: 'marble', a: '#4b5052', b: '#8f979a' },
  { id: 'travertine', name: 'Travertine', type: 'Stone', color: '#d9c7a8', tex: 'concrete', a: '#dccbad', b: '#b9a383' },
  { id: 'terrazzo', name: 'Terrazzo', type: 'Terrazzo', color: '#e7e2d9', tex: 'terrazzo', a: '#ebe6dd', b: '#8d9299' },
  { id: 'terrazzo-pink', name: 'Pink terrazzo', type: 'Terrazzo', color: '#e8cfc4', tex: 'terrazzo', a: '#ecd5ca', b: '#b9694b' },
  { id: 'stainless', name: 'Stainless steel', type: 'Metal', color: '#b9bcbf', tex: null },
  { id: 'quartz-black', name: 'Black quartz', type: 'Quartz', color: '#2a2b2e', tex: 'granite', a: '#2a2b2e', b: '#55585d' },
]
export const COUNTER_EDGES = [
  { id: 'square', name: 'Square' },
  { id: 'bullnose', name: 'Bullnose' },
  { id: 'beveled', name: 'Beveled' },
]
export const COUNTER_SURFACE = [
  { id: 'polished', name: 'Polished', rough: 0.12 },
  { id: 'honed', name: 'Honed', rough: 0.45 },
  { id: 'matte', name: 'Matte', rough: 0.8 },
]

export const FLOORS = [
  { id: 'vinyl-grey', name: 'Grey vinyl plank', color: '#7d7b78', tex: 'planks', a: '#8b8986', b: '#62605e', plankW: 7, tile: 48 },
  { id: 'oak', name: 'Oak hardwood', color: '#b98b56', tex: 'planks', a: '#c69a63', b: '#9c7140', plankW: 4, tile: 48 },
  { id: 'maple', name: 'Maple strip hardwood', color: '#c98d4e', tex: 'planks', a: '#d39a58', b: '#a6703a', plankW: 2.25, tile: 48 },
  { id: 'walnut', name: 'Walnut hardwood', color: '#5f3f2b', tex: 'planks', a: '#6e4a33', b: '#472d1d', plankW: 5, tile: 48 },
  { id: 'whitewash', name: 'Whitewashed pine', color: '#d8cfc0', tex: 'planks', a: '#e1d9cb', b: '#bfb4a2', plankW: 6, tile: 48 },
  { id: 'checker', name: 'Checkerboard tile', color: '#bdbdbd', tex: 'checker', a: '#f1efe9', b: '#2b2b2d', tile: 24 },
  { id: 'slate', name: 'Slate tile', color: '#55595d', tex: 'tile', a: '#5a5e62', b: '#3b3e41', tile: 24 },
  { id: 'terracotta', name: 'Terracotta tile', color: '#b8683f', tex: 'tile', a: '#c0703f', b: '#8f5a3c', tile: 16 },
  { id: 'concrete', name: 'Concrete', color: '#9d9b96', tex: 'concrete', a: '#a6a49f', b: '#8a8883', tile: 96 },
  { id: 'chevron-oak', name: 'Chevron oak', color: '#c29a68', tex: 'chevron', a: '#cba272', b: '#9c7647', tile: 36 },
  { id: 'chevron-walnut', name: 'Chevron walnut', color: '#6a4934', tex: 'chevron', a: '#74513a', b: '#4a3121', tile: 36 },
  { id: 'white-oak', name: 'Wide white oak', color: '#d6c2a1', tex: 'planks', a: '#dccaa9', b: '#b6a07d', plankW: 8, tile: 48 },
  { id: 'terrazzo', name: 'Terrazzo', color: '#e3ded4', tex: 'terrazzo', a: '#e7e2d8', b: '#8d9299', tile: 36 },
  { id: 'marble-tile', name: 'Marble tile', color: '#ecebe7', tex: 'marble', a: '#efeeea', b: '#9a9ea4', tile: 24 },
  { id: 'checker-green', name: 'Green & cream checker', color: '#9fae95', tex: 'checker', a: '#efe9da', b: '#4f6b55', tile: 24 },
  { id: 'carpet', name: 'Soft carpet', color: '#c8bfb2', tex: 'concrete', a: '#ccc3b6', b: '#b3a99b', tile: 24 },
]

export const WALL_COLORS = [
  { id: 'soft-white', name: 'Soft white', color: '#edebe6' },
  { id: 'pale-grey', name: 'Pale grey', color: '#d9dadb' },
  { id: 'warm-beige', name: 'Warm beige', color: '#e2d6c3' },
  { id: 'sage', name: 'Sage', color: '#bcc7b6' },
  { id: 'sky', name: 'Sky blue', color: '#c4d4de' },
  { id: 'blush', name: 'Blush', color: '#e6cfc6' },
  { id: 'mustard', name: 'Mustard', color: '#d6b25e' },
  { id: 'charcoal', name: 'Charcoal', color: '#4a4d50' },
  { id: 'navy', name: 'Deep navy', color: '#2f3d55' },
  { id: 'warm-white', name: 'Warm white', color: '#f2ede2' },
  { id: 'greige', name: 'Greige', color: '#cfc7ba' },
  { id: 'terracotta', name: 'Terracotta', color: '#c98a6b' },
  { id: 'olive', name: 'Olive', color: '#a3a27c' },
  { id: 'forest', name: 'Forest green', color: '#4a5e4f' },
  { id: 'mint', name: 'Mint', color: '#cfe2d6' },
  { id: 'lavender', name: 'Lavender', color: '#d3cbe0' },
  { id: 'peach', name: 'Peach', color: '#f0d2bd' },
  { id: 'plum', name: 'Plum', color: '#5b3b4c' },
]

export const BACKSPLASHES = [
  { id: 'none', name: 'None (paint)', color: null },
  { id: 'subway-white', name: 'White subway tile', color: '#f1f0ec', tex: 'subway', a: '#f4f3ef', b: '#b9b7b1' },
  { id: 'subway-green', name: 'Green zellige', color: '#5f7d68', tex: 'subway', a: '#668670', b: '#33483b' },
  { id: 'subway-navy', name: 'Navy subway tile', color: '#33425e', tex: 'subway', a: '#384868', b: '#c9ccd3' },
  { id: 'square-white', name: 'White square tile', color: '#f0efea', tex: 'tile', a: '#f3f2ed', b: '#b9b7b1' },
  { id: 'marble-slab', name: 'Marble slab', color: '#eeeeec', tex: 'marble', a: '#f3f3f1', b: '#8d9299' },
  { id: 'concrete', name: 'Microcement', color: '#a5a39e', tex: 'concrete', a: '#aeaca7', b: '#8f8d88' },
  { id: 'subway-black', name: 'Black subway tile', color: '#232426', tex: 'subway', a: '#26272a', b: '#9a9c9f' },
  { id: 'zellige-pink', name: 'Pink zellige', color: '#d9a99a', tex: 'subway', a: '#dcae9f', b: '#f1e6df' },
  { id: 'zellige-cream', name: 'Cream zellige', color: '#ece3cf', tex: 'subway', a: '#efe6d2', b: '#c9bda4' },
  { id: 'chevron-white', name: 'White chevron tile', color: '#f0efea', tex: 'chevron', a: '#f3f2ed', b: '#c7c4bd' },
  { id: 'terracotta', name: 'Terracotta tile', color: '#c0703f', tex: 'tile', a: '#c4774a', b: '#efe6d8' },
  { id: 'terrazzo', name: 'Terrazzo', color: '#e7e2d9', tex: 'terrazzo', a: '#ebe6dd', b: '#8d9299' },
  { id: 'checker', name: 'Checker tile', color: '#bdbdbd', tex: 'checker', a: '#f1efe9', b: '#2b2b2d' },
]

export const APPLIANCE_FINISHES = [
  { id: 'stainless', name: 'Stainless steel', color: '#b9bcbf', metal: 0.9, rough: 0.32 },
  { id: 'black-stainless', name: 'Black stainless', color: '#3a3b3d', metal: 0.85, rough: 0.35 },
  { id: 'white', name: 'White', color: '#f1f1ef', metal: 0.0, rough: 0.35 },
  { id: 'black', name: 'Black', color: '#1c1c1d', metal: 0.1, rough: 0.3 },
  { id: 'cream', name: 'Retro cream', color: '#eadfc6', metal: 0.0, rough: 0.3 },
  { id: 'sage', name: 'Sage green', color: '#9aab93', metal: 0.05, rough: 0.3 },
  { id: 'navy', name: 'Navy', color: '#2c3a55', metal: 0.1, rough: 0.3 },
  { id: 'red', name: 'Retro red', color: '#b23a32', metal: 0.05, rough: 0.28 },
  { id: 'pastel-blue', name: 'Pastel blue', color: '#a9c4d6', metal: 0.05, rough: 0.3 },
  { id: 'copper', name: 'Copper', color: '#b46a47', metal: 0.9, rough: 0.28 },
]

export const METALS = [
  { id: 'nickel', name: 'Brushed nickel', color: '#aeb0b2', metal: 0.9, rough: 0.35 },
  { id: 'black', name: 'Matte black', color: '#1d1d1e', metal: 0.5, rough: 0.55 },
  { id: 'brass', name: 'Brass', color: '#b8934a', metal: 0.95, rough: 0.3 },
  { id: 'chrome', name: 'Chrome', color: '#dfe2e4', metal: 1.0, rough: 0.08 },
  { id: 'copper', name: 'Copper', color: '#b46a47', metal: 0.95, rough: 0.28 },
  { id: 'gold', name: 'Polished gold', color: '#d4af5a', metal: 1.0, rough: 0.15 },
  { id: 'gunmetal', name: 'Gunmetal', color: '#53575c', metal: 0.85, rough: 0.35 },
]

export const WOODS = [
  { id: 'honey', name: 'Honey butcher block', color: '#d49a4c', wood: ['#dba456', '#b57a33'] },
  { id: 'oak', name: 'Natural oak', color: '#c9a06c', wood: ['#d2ab78', '#a97f4d'] },
  { id: 'walnut', name: 'Walnut', color: '#6b4630', wood: ['#7a5238', '#4a2f1f'] },
  { id: 'ash', name: 'Pale ash', color: '#e3d5bb', wood: ['#e8dcc4', '#cbb994'] },
  { id: 'white', name: 'Painted white', color: '#f3f2ee' },
  { id: 'black', name: 'Painted black', color: '#222223' },
  { id: 'white-oak', name: 'White oak', color: '#d8c3a0', wood: ['#dfcba8', '#b9a27c'] },
  { id: 'cherry', name: 'Cherry', color: '#8e4b32', wood: ['#9a5638', '#6b3523'] },
  { id: 'smoked-oak', name: 'Smoked oak', color: '#7b6450', wood: ['#86705b', '#5a4637'] },
  { id: 'sage', name: 'Painted sage', color: '#9aa893' },
  { id: 'navy', name: 'Painted navy', color: '#2c3a55' },
  { id: 'red', name: 'Painted red', color: '#a8392f' },
  { id: 'mustard', name: 'Painted mustard', color: '#d1a447' },
  { id: 'blush', name: 'Painted blush', color: '#e3c1b8' },
  { id: 'marble', name: 'Marble', color: '#eeeeec', tex: 'marble', a: '#f3f3f1', b: '#8d9299' },
  { id: 'travertine', name: 'Travertine', color: '#d9c7a8', tex: 'concrete', a: '#dccbad', b: '#b9a383' },
  { id: 'terrazzo', name: 'Terrazzo', color: '#e7e2d9', tex: 'terrazzo', a: '#ebe6dd', b: '#8d9299' },
  { id: 'glass', name: 'Smoked glass', color: '#6f7b80', glass: true },
]

export const FABRICS = [
  { id: 'linen', name: 'Linen', color: '#d8cfbf' },
  { id: 'grey', name: 'Grey wool', color: '#8a8d90' },
  { id: 'olive', name: 'Olive', color: '#6f7352' },
  { id: 'rust', name: 'Rust', color: '#a65b3c' },
  { id: 'navy', name: 'Navy', color: '#2f3d55' },
  { id: 'black', name: 'Black leather', color: '#232324' },
  { id: 'tan', name: 'Tan leather', color: '#a8794f' },
  { id: 'cognac', name: 'Cognac leather', color: '#8a4f2a' },
  { id: 'boucle', name: 'Cream bouclé', color: '#ece6da' },
  { id: 'velvet-green', name: 'Emerald velvet', color: '#2e5a45' },
  { id: 'velvet-blue', name: 'Blue velvet', color: '#34507a' },
  { id: 'mustard', name: 'Mustard', color: '#c9993b' },
  { id: 'blush', name: 'Blush', color: '#dcb3a8' },
  { id: 'terracotta', name: 'Terracotta', color: '#b5654a' },
  { id: 'charcoal', name: 'Charcoal', color: '#45484c' },
  { id: 'sage', name: 'Sage', color: '#9aa893' },
]

export const SHEENS = [
  { id: 'matte', name: 'Matte', rough: 0.85 },
  { id: 'satin', name: 'Satin', rough: 0.5 },
  { id: 'gloss', name: 'High gloss', rough: 0.12 },
]

export const byId = (list, id) => list.find((x) => x.id === id) || list[0]

// ---------- Procedural textures ----------
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }
const mix = (c1, c2, t) => {
  const a = new THREE.Color(c1), b = new THREE.Color(c2)
  return '#' + a.lerp(b, t).getHexString()
}

function grain(ctx, r, x, y, w, h, a, b, vertical = false) {
  ctx.fillStyle = mix(a, b, r() * 0.35)
  ctx.fillRect(x, y, w, h)
  const n = Math.floor((vertical ? w : h) * 0.9)
  for (let i = 0; i < n; i++) {
    ctx.strokeStyle = mix(a, b, 0.3 + r() * 0.7)
    ctx.globalAlpha = 0.08 + r() * 0.22
    ctx.lineWidth = 0.5 + r() * 1.4
    ctx.beginPath()
    if (vertical) {
      const px = x + r() * w
      ctx.moveTo(px, y); ctx.bezierCurveTo(px + (r() - 0.5) * 6, y + h * 0.33, px + (r() - 0.5) * 6, y + h * 0.66, px + (r() - 0.5) * 4, y + h)
    } else {
      const py = y + r() * h
      ctx.moveTo(x, py); ctx.bezierCurveTo(x + w * 0.33, py + (r() - 0.5) * 6, x + w * 0.66, py + (r() - 0.5) * 6, x + w, py + (r() - 0.5) * 4)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

const painters = {
  wood(ctx, S, r, a, b) {
    // butcher-block style staves
    const rows = 8
    const rh = S / rows
    for (let i = 0; i < rows; i++) {
      let x = -r() * S * 0.4
      while (x < S) {
        const w = S * (0.35 + r() * 0.4)
        grain(ctx, r, x, i * rh, w, rh, a, b)
        ctx.fillStyle = 'rgba(0,0,0,0.10)'; ctx.fillRect(x + w - 1, i * rh, 1, rh)
        x += w
      }
      ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(0, i * rh, S, 1)
    }
  },
  woodgrain(ctx, S, r, a, b) { grain(ctx, r, 0, 0, S, S, a, b, true) },
  planks(ctx, S, r, a, b, { plankW = 6, tile = 48 }) {
    const rows = Math.round(tile / plankW)
    const rh = S / rows
    for (let i = 0; i < rows; i++) {
      let x = -r() * S * 0.6
      while (x < S) {
        const w = S * (0.55 + r() * 0.35)
        grain(ctx, r, x, i * rh, w, rh, a, b)
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x + w - 1.5, i * rh, 1.5, rh)
        x += w
      }
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(0, i * rh, S, 1.5)
    }
  },
  marble(ctx, S, r, a, b) {
    ctx.fillStyle = a; ctx.fillRect(0, 0, S, S)
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = mix(a, b, 0.25); ctx.globalAlpha = 0.05
      ctx.beginPath(); ctx.arc(r() * S, r() * S, 20 + r() * 90, 0, Math.PI * 2); ctx.fill()
    }
    for (let i = 0; i < 14; i++) {
      ctx.strokeStyle = b; ctx.globalAlpha = 0.1 + r() * 0.3; ctx.lineWidth = 0.6 + r() * 2.2
      let x = r() * S, y = r() * S
      ctx.beginPath(); ctx.moveTo(x, y)
      for (let k = 0; k < 6; k++) { x += (r() - 0.3) * S * 0.25; y += (r() - 0.5) * S * 0.2; ctx.lineTo(x, y) }
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  },
  granite(ctx, S, r, a, b) {
    ctx.fillStyle = a; ctx.fillRect(0, 0, S, S)
    for (let i = 0; i < 5000; i++) {
      ctx.fillStyle = r() > 0.5 ? b : mix(a, b, r())
      ctx.globalAlpha = 0.15 + r() * 0.45
      const s = 0.6 + r() * 2.2
      ctx.fillRect(r() * S, r() * S, s, s)
    }
    ctx.globalAlpha = 1
  },
  concrete(ctx, S, r, a, b) {
    ctx.fillStyle = a; ctx.fillRect(0, 0, S, S)
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = r() > 0.5 ? b : a; ctx.globalAlpha = 0.05 + r() * 0.08
      ctx.beginPath(); ctx.arc(r() * S, r() * S, 10 + r() * 70, 0, Math.PI * 2); ctx.fill()
    }
    for (let i = 0; i < 1500; i++) { ctx.fillStyle = b; ctx.globalAlpha = 0.12; ctx.fillRect(r() * S, r() * S, 1, 1) }
    ctx.globalAlpha = 1
  },
  tile(ctx, S, r, a, b) {
    const n = 2, c = S / n
    ctx.fillStyle = b; ctx.fillRect(0, 0, S, S)
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      ctx.fillStyle = mix(a, b, r() * 0.18); ctx.fillRect(i * c + 2, j * c + 2, c - 4, c - 4)
    }
  },
  checker(ctx, S, r, a, b) {
    const c = S / 2
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? a : b; ctx.fillRect(i * c, j * c, c, c) }
    ctx.strokeStyle = 'rgba(120,120,120,0.5)'; ctx.lineWidth = 2
    ctx.strokeRect(0, 0, c, c); ctx.strokeRect(c, 0, c, c); ctx.strokeRect(0, c, c, c); ctx.strokeRect(c, c, c, c)
  },
  subway(ctx, S, r, a, b) {
    // 4 rows of 2 tiles (6x3in tiles → 12in x 12in tile)
    const rows = 4, rh = S / rows, tw = S / 2
    ctx.fillStyle = b; ctx.fillRect(0, 0, S, S)
    for (let i = 0; i < rows; i++) {
      const off = i % 2 ? -tw / 2 : 0
      for (let j = 0; j < 3; j++) {
        ctx.fillStyle = mix(a, b, r() * 0.08)
        ctx.fillRect(off + j * tw + 1.5, i * rh + 1.5, tw - 3, rh - 3)
      }
    }
  },
  chevron(ctx, S, r, a, b) {
    // Columns of slanted planks; even columns lean up, odd lean down, so they meet in a V. Tiles seamlessly.
    const cols = 4, cw = S / cols, ph = S / 16, off = cw * 0.5
    ctx.fillStyle = mix(a, b, 0.6); ctx.fillRect(0, 0, S, S)
    for (let c = 0; c < cols; c++) {
      const x0 = c * cw, up = c % 2 === 0
      for (let k = -4; k < 20; k++) {
        const y = k * ph
        ctx.fillStyle = mix(a, b, r() * 0.45)
        ctx.beginPath()
        if (up) { ctx.moveTo(x0, y + off); ctx.lineTo(x0 + cw, y); ctx.lineTo(x0 + cw, y + ph); ctx.lineTo(x0, y + off + ph) }
        else { ctx.moveTo(x0, y); ctx.lineTo(x0 + cw, y + off); ctx.lineTo(x0 + cw, y + off + ph); ctx.lineTo(x0, y + ph) }
        ctx.closePath(); ctx.fill()
        ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1.2; ctx.stroke()
      }
    }
  },
  terrazzo(ctx, S, r, a, b) {
    ctx.fillStyle = a; ctx.fillRect(0, 0, S, S)
    const chips = [b, mix(a, b, 0.5), '#c9573c', '#3f6a7c', '#e3c27a', '#f7f5f0']
    for (let i = 0; i < 260; i++) {
      const cx = r() * S, cy = r() * S, rad = 2 + r() * (i < 40 ? 11 : 5)
      ctx.fillStyle = chips[Math.floor(r() * chips.length)]
      const pts = Array.from({ length: 5 }, (_, k) => { const t = (k / 5) * Math.PI * 2 + r() * 0.8; const rr = rad * (0.6 + r() * 0.5); return [Math.cos(t) * rr, Math.sin(t) * rr] })
      // draw at the wrapped positions too, so chips on an edge continue on the other side
      for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
        if (cx + dx < -20 || cx + dx > S + 20 || cy + dy < -20 || cy + dy > S + 20) continue
        ctx.beginPath(); pts.forEach(([px, py], k) => (k ? ctx.lineTo : ctx.moveTo).call(ctx, cx + dx + px, cy + dy + py)); ctx.closePath(); ctx.fill()
      }
    }
  },
  weave(ctx, S, r, a, b) {
    // Basket weave: strands go over/under in a checker pattern, each strand rounded with light in the middle.
    const n = 16, c = S / n
    ctx.fillStyle = b; ctx.fillRect(0, 0, S, S)
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const horiz = (i + j) % 2 === 0
      const x = i * c, y = j * c
      const base = mix(a, b, r() * 0.25)
      const g = horiz ? ctx.createLinearGradient(0, y, 0, y + c) : ctx.createLinearGradient(x, 0, x + c, 0)
      g.addColorStop(0, mix(base, b, 0.55)); g.addColorStop(0.5, mix(base, '#ffffff', 0.12)); g.addColorStop(1, mix(base, b, 0.6))
      ctx.fillStyle = g
      ctx.fillRect(x + (horiz ? 0 : 1), y + (horiz ? 1 : 0), c - (horiz ? 0 : 2), c - (horiz ? 2 : 0))
      // fibres along the strand
      ctx.strokeStyle = mix(base, b, 0.5); ctx.globalAlpha = 0.35; ctx.lineWidth = 0.7
      for (let k = 0; k < 3; k++) {
        ctx.beginPath()
        if (horiz) { const yy = y + c * (0.25 + k * 0.25); ctx.moveTo(x, yy); ctx.lineTo(x + c, yy + (r() - 0.5)) }
        else { const xx = x + c * (0.25 + k * 0.25); ctx.moveTo(xx, y); ctx.lineTo(xx + (r() - 0.5), y + c) }
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }
  },
  rug(ctx, S, r, a, b) {
    ctx.fillStyle = a; ctx.fillRect(0, 0, S, S)
    ctx.strokeStyle = b; ctx.lineWidth = 10; ctx.strokeRect(18, 18, S - 36, S - 36)
    ctx.lineWidth = 3; ctx.strokeRect(36, 36, S - 72, S - 72)
    for (let i = 0; i < 2500; i++) { ctx.fillStyle = b; ctx.globalAlpha = 0.07; ctx.fillRect(r() * S, r() * S, 2, 2) }
    ctx.globalAlpha = 1
  },
}

const baseTex = new Map()
const repTex = new Map()

/** Returns a cached repeating texture. kind is a painter name; a/b are the two tones. */
export function getTexture(kind, a, b, repX = 1, repY = 1, opts = {}) {
  if (!painters[kind] || typeof document === 'undefined') return null
  const key = `${kind}|${a}|${b}|${JSON.stringify(opts)}`
  let base = baseTex.get(key)
  if (!base) {
    const S = 512
    const c = document.createElement('canvas'); c.width = c.height = S
    painters[kind](c.getContext('2d'), S, rng(hash(key)), a, b, opts)
    base = new THREE.CanvasTexture(c)
    base.colorSpace = THREE.SRGBColorSpace
    base.wrapS = base.wrapT = THREE.RepeatWrapping
    base.anisotropy = 8
    baseTex.set(key, base)
  }
  const rx = Math.max(0.05, Math.round(repX * 20) / 20), ry = Math.max(0.05, Math.round(repY * 20) / 20)
  const rkey = `${key}|${rx}|${ry}`
  let t = repTex.get(rkey)
  if (!t) {
    t = base.clone(); t.repeat.set(rx, ry); t.needsUpdate = true
    repTex.set(rkey, t)
  }
  return t
}

// ---------- Shared material cache ----------
const matCache = new Map()
/**
 * spec: { color, rough, metal, tex:{kind,a,b,rx,ry,opts}, emissive, emissiveIntensity, opacity, side, basic }
 */
export function M(spec) {
  const key = JSON.stringify(spec)
  let m = matCache.get(key)
  if (m) return m
  const { color = '#ffffff', rough = 0.6, metal = 0, tex, emissive, emissiveIntensity = 1, opacity, side, basic, env = 1 } = spec
  const map = tex && !basic ? getTexture(tex.kind, tex.a, tex.b, tex.rx, tex.ry, tex.opts) : null
  m = new THREE.MeshStandardMaterial({
    color: map ? '#ffffff' : color,
    map,
    roughness: basic ? 0.9 : rough,
    metalness: basic ? Math.min(metal, 0.2) : metal,
    envMapIntensity: env,
  })
  if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = emissiveIntensity }
  if (opacity != null && opacity < 1) { m.transparent = true; m.opacity = opacity; m.depthWrite = false }
  if (side === 'double') m.side = THREE.DoubleSide
  matCache.set(key, m)
  return m
}

/** Material spec for a "finish" entry (paint colour or wood) with a sheen. */
export function finishSpec(fin, { rough = 0.6, w = 24, h = 30, basic = false, custom } = {}) {
  if (custom) return { color: custom, rough, basic }
  if (fin.glass) return { color: fin.color, rough: 0.05, metal: 0.1, opacity: 0.45, basic }
  if (fin.wood) return { color: fin.color, rough: Math.max(rough, 0.35), basic, tex: { kind: 'woodgrain', a: fin.wood[0], b: fin.wood[1], rx: Math.max(0.3, w / 30), ry: Math.max(0.3, h / 30) } }
  if (fin.tex) return { color: fin.color, rough: Math.min(rough, 0.3), basic, tex: { kind: fin.tex, a: fin.a, b: fin.b, rx: Math.max(0.3, w / 40), ry: Math.max(0.3, h / 40) } }
  return { color: fin.color, rough, basic }
}

export function kelvin(k) {
  // approximate colour temperature → hex
  const t = k / 100
  let r, g, b
  if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04 }
  else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.12 * Math.pow(t - 60, -0.0755); b = 255 }
  const c = (v) => Math.max(0, Math.min(255, Math.round(v)))
  return `#${[r, g, b].map((v) => c(v).toString(16).padStart(2, '0')).join('')}`
}
