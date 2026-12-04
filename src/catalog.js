// Object library. All dimensions in inches. w = width (local X), d = depth (local Z), h = height.
// Local +Z is the "front" of an object (doors face +Z). z = elevation of the object's underside.

const CAB_PROPS = {
  sub: 'base', style: 'shaker', color: 'white', bodyColor: 'white', sheen: 'satin',
  handle: 'bar', handleFinish: 'nickel', doors: 1, drawers: 0, hinge: 'left',
  interior: 'shelves', shelves: 1, open: false, countertop: true,
}
function C(o) {
  return {
    kind: 'cabinet', mount: 'floor', z: 0,
    limits: { w: [6, 60], d: [10, 36], h: [10, 96] },
    ...o,
    props: { ...CAB_PROPS, ...(o.props || {}) },
  }
}

/** A woven basket (kind decor, model basket). It rests on what is below it, so mount is 'counter' with z from the floor. */
function B(type, name, w, d, h, props) {
  return { type, cat: 'baskets', name, kind: 'decor', mount: 'counter', z: 0, w, d, h, limits: { w: [4, 36], d: [4, 36], h: [3, 36] }, props: { model: 'basket', shape: 'box', handles: 'front', weave: 'fine', liner: false, linerColor: '#f1ede4', lid: false, fill: 'none', ...props } }
}

export const CATEGORIES = [
  { id: 'cabinets', name: 'Cabinets' },
  { id: 'countertops', name: 'Countertops' },
  { id: 'appliances', name: 'Appliances' },
  { id: 'tables', name: 'Tables' },
  { id: 'chairs', name: 'Chairs' },
  { id: 'lighting', name: 'Lighting' },
  { id: 'storage', name: 'Storage' },
  { id: 'baskets', name: 'Baskets & bins' },
  { id: 'living', name: 'Living room' },
  { id: 'bedroom', name: 'Bedroom' },
  { id: 'bathroom', name: 'Bathroom' },
  { id: 'structure', name: 'Stairs & built-ins' },
  { id: 'accessories', name: 'Accessories' },
  { id: 'decor', name: 'Decorations' },
  { id: 'flooring', name: 'Flooring' },
  { id: 'walls', name: 'Walls & finishes' },
]

const W_BASE = [12, 15, 18, 21, 24, 30, 36]

export const CATALOG = [
  // ---------- Cabinets ----------
  C({ type: 'base-1door', cat: 'cabinets', name: 'Base cabinet, 1 door', w: 18, d: 24, h: 34.5, widths: [12, 15, 18, 21, 24], props: { doors: 1, drawers: 1 } }),
  C({ type: 'base-2door', cat: 'cabinets', name: 'Base cabinet, 2 doors', w: 30, d: 24, h: 34.5, widths: [24, 30, 33, 36], props: { doors: 2, drawers: 0 } }),
  C({ type: 'base-drawers', cat: 'cabinets', name: 'Drawer base', w: 18, d: 24, h: 34.5, widths: W_BASE, props: { doors: 0, drawers: 3, interior: 'dividers' } }),
  C({ type: 'base-corner', cat: 'cabinets', name: 'Corner base (blind)', w: 25, d: 25, h: 34.5, widths: [25, 36], props: { sub: 'blind', doors: 0, drawers: 0, interior: 'carousel' } }),
  C({ type: 'base-sink', cat: 'cabinets', name: 'Sink cabinet', w: 36, d: 24, h: 34.5, widths: [30, 33, 36], props: { sub: 'sink', doors: 2, drawers: 0, interior: 'empty', faucetFinish: 'nickel', basin: 'single' } }),
  C({ type: 'base-appliance', cat: 'cabinets', name: 'Base cabinet with microwave hole', w: 30, d: 24, h: 34.5, widths: [24, 30], props: { sub: 'appliance', doors: 0, drawers: 1, interior: 'empty' } }),
  C({ type: 'base-basket', cat: 'cabinets', name: 'Base cabinet with basket cubby', w: 30, d: 24, h: 34.5, widths: [24, 30, 36], props: { sub: 'appliance', doors: 2, drawers: 0, interior: 'empty', nicheY: 0, nicheH: 14.5 } }),
  C({ type: 'wall-microwave', cat: 'cabinets', name: 'Wall cabinet with microwave hole', mount: 'wall', z: 54, w: 30, d: 16, h: 36, widths: [24, 30], limits: { w: [21, 36], d: [13, 20], h: [24, 42] }, props: { sub: 'appliance', doors: 2, drawers: 0, countertop: false, interior: 'empty', handle: 'knob', nicheY: 0, nicheH: 16 } }),
  C({ type: 'tall-microwave', cat: 'cabinets', name: 'Tall cabinet with microwave hole', w: 30, d: 24, h: 84, widths: [24, 27, 30], limits: { w: [21, 36], d: [18, 26], h: [60, 96] }, props: { sub: 'appliance', doors: 2, drawers: 2, countertop: false, interior: 'empty', nicheY: 38, nicheH: 17 } }),
  C({ type: 'base-filler', cat: 'cabinets', name: 'Pull-out / filler', w: 9, d: 24, h: 34.5, widths: [6, 9, 12], props: { doors: 1, drawers: 0, handle: 'cup', interior: 'pullout' } }),
  C({ type: 'island', cat: 'cabinets', name: 'Kitchen island', w: 48, d: 26, h: 34.5, widths: [36, 48, 60], limits: { w: [24, 96], d: [18, 48], h: [30, 42] }, props: { sub: 'island', doors: 2, drawers: 2, overhang: 10 } }),
  C({ type: 'island-butcher', cat: 'cabinets', name: 'Island, butcher-block top', w: 60, d: 30, h: 34.5, widths: [48, 60, 72], limits: { w: [24, 120], d: [18, 48], h: [30, 42] }, props: { sub: 'island', doors: 2, drawers: 2, overhang: 12, color: 'navy', bodyColor: 'navy', topMaterial: 'butcher-block', handleFinish: 'brass' } }),
  C({ type: 'island-marble', cat: 'cabinets', name: 'Island, marble top', w: 72, d: 36, h: 34.5, widths: [60, 72, 84], limits: { w: [24, 120], d: [18, 48], h: [30, 42] }, props: { sub: 'island', doors: 2, drawers: 3, overhang: 12, color: 'sage', bodyColor: 'sage', topMaterial: 'calacatta', handleFinish: 'brass' } }),
  C({ type: 'tall-pantry', cat: 'cabinets', name: 'Tall pantry', w: 24, d: 24, h: 90, widths: [15, 18, 24, 30], props: { sub: 'tall', doors: 1, drawers: 2, countertop: false, shelves: 4, tiers: 2 } }),
  C({ type: 'tall-pantry-2', cat: 'cabinets', name: 'Tall pantry, 2 doors', w: 30, d: 24, h: 90, widths: [30, 36], props: { sub: 'tall', doors: 2, drawers: 0, countertop: false, shelves: 5, tiers: 1 } }),
  C({ type: 'wall-1door', cat: 'cabinets', name: 'Wall cabinet, 1 door', mount: 'wall', z: 54, w: 15, d: 13, h: 36, widths: [12, 15, 18, 21], props: { sub: 'wall', doors: 1, countertop: false, shelves: 2, handle: 'knob' } }),
  C({ type: 'wall-2door', cat: 'cabinets', name: 'Wall cabinet, 2 doors', mount: 'wall', z: 54, w: 30, d: 13, h: 36, widths: [24, 30, 36], props: { sub: 'wall', doors: 2, countertop: false, shelves: 2, handle: 'knob' } }),
  C({ type: 'wall-glass', cat: 'cabinets', name: 'Wall cabinet, glass doors', mount: 'wall', z: 54, w: 30, d: 13, h: 36, widths: [24, 30, 36], props: { sub: 'wall', doors: 2, countertop: false, shelves: 2, handle: 'knob', style: 'glass' } }),
  C({ type: 'wall-bridge', cat: 'cabinets', name: 'Over-fridge cabinet', mount: 'wall', z: 70, w: 33, d: 24, h: 20, widths: [30, 33, 36], props: { sub: 'wall', doors: 2, countertop: false, shelves: 0, handle: 'none' } }),
  C({ type: 'open-base', cat: 'cabinets', name: 'Open shelving base', w: 24, d: 24, h: 34.5, widths: [12, 18, 24, 30], props: { sub: 'base', doors: 0, drawers: 0, open: true, shelves: 2 } }),
  C({ type: 'open-wall', cat: 'cabinets', name: 'Open wall shelving', mount: 'wall', z: 54, w: 30, d: 12, h: 30, widths: [18, 24, 30, 36], props: { sub: 'wall', doors: 0, countertop: false, open: true, shelves: 2 } }),
  { type: 'floating-shelf', cat: 'cabinets', name: 'Floating shelf', kind: 'shelf', mount: 'wall', z: 58, w: 36, d: 9, h: 1.75, widths: [24, 36, 48], limits: { w: [12, 96], d: [5, 14], h: [1, 3] }, props: { color: 'oak' } },
  { type: 'cup-shelf', cat: 'cabinets', name: 'Cup shelf (with mugs)', kind: 'shelf', mount: 'wall', z: 52, w: 30, d: 7, h: 6, widths: [24, 30, 36], limits: { w: [12, 72], d: [5, 10], h: [5, 8] }, props: { color: 'oak', cups: 5, cupColor: '#f4f1ea' } },

  // ---------- Countertops ----------
  { type: 'counter-slab', cat: 'countertops', name: 'Countertop slab', kind: 'counter', mount: 'floor', z: 34.5, w: 48, d: 25, h: 1.5, widths: [24, 36, 48, 72], limits: { w: [6, 144], d: [6, 60], h: [0.5, 4] }, props: { material: 'inherit' } },
  { type: 'breakfast-bar', cat: 'countertops', name: 'Breakfast bar (wall-mounted)', kind: 'counter', mount: 'floor', z: 40, w: 60, d: 16, h: 1.75, widths: [48, 60, 72], limits: { w: [24, 120], d: [10, 30], h: [1, 4] }, props: { material: 'butcher-block', brackets: true } },

  // ---------- Appliances ----------
  { type: 'fridge-french', cat: 'appliances', name: 'French-door refrigerator', kind: 'fridge', mount: 'floor', z: 0, w: 33, d: 31, h: 69.5, widths: [30, 33, 36], limits: { w: [24, 40], d: [24, 36], h: [60, 75] }, props: { finish: 'stainless', layout: 'french' } },
  { type: 'fridge-top', cat: 'appliances', name: 'Top-freezer refrigerator', kind: 'fridge', mount: 'floor', z: 0, w: 30, d: 30, h: 66, widths: [28, 30], limits: { w: [24, 36], d: [24, 34], h: [58, 72] }, props: { finish: 'white', layout: 'top' } },
  { type: 'fridge-counter-depth', cat: 'appliances', name: 'Counter-depth refrigerator', kind: 'fridge', mount: 'floor', z: 0, w: 36, d: 26, h: 70, limits: { w: [24, 40], d: [24, 36], h: [60, 75] }, props: { finish: 'stainless', layout: 'sidebyside' } },
  { type: 'range-electric', cat: 'appliances', name: 'Electric range', kind: 'range', mount: 'floor', z: 0, w: 30, d: 26, h: 36, widths: [24, 30, 36], limits: { w: [20, 48], d: [24, 30], h: [34, 38] }, props: { finish: 'stainless', fuel: 'electric' } },
  { type: 'range-gas', cat: 'appliances', name: 'Gas range', kind: 'range', mount: 'floor', z: 0, w: 30, d: 26, h: 36, widths: [30, 36], limits: { w: [20, 48], d: [24, 30], h: [34, 38] }, props: { finish: 'stainless', fuel: 'gas' } },
  { type: 'dishwasher', cat: 'appliances', name: 'Dishwasher', kind: 'dishwasher', mount: 'floor', z: 0, w: 24, d: 24, h: 34.5, widths: [18, 24], limits: { w: [18, 24], d: [22, 26], h: [32, 35] }, props: { finish: 'stainless', countertop: true } },
  { type: 'hood-chimney', cat: 'appliances', name: 'Chimney range hood', kind: 'hood', mount: 'wall', z: 66, w: 30, d: 20, h: 30, widths: [30, 36], limits: { w: [24, 48], d: [16, 24], h: [12, 40] }, props: { finish: 'stainless' } },
  { type: 'microwave', cat: 'appliances', name: 'Countertop microwave', kind: 'microwave', mount: 'counter', z: 36, w: 21, d: 15, h: 12, limits: { w: [16, 30], d: [12, 20], h: [10, 18] }, props: { finish: 'black' } },
  { type: 'toaster', cat: 'appliances', name: 'Toaster', kind: 'small', mount: 'counter', z: 36, w: 11, d: 7, h: 8, props: { model: 'toaster', finish: 'stainless' } },
  { type: 'kettle', cat: 'appliances', name: 'Electric kettle', kind: 'small', mount: 'counter', z: 36, w: 7, d: 7, h: 9.5, props: { model: 'kettle', finish: 'stainless' } },
  { type: 'coffee', cat: 'appliances', name: 'Coffee maker', kind: 'small', mount: 'counter', z: 36, w: 9, d: 11, h: 13, props: { model: 'coffee', finish: 'black' } },
  { type: 'espresso', cat: 'appliances', name: 'Espresso machine', kind: 'small', mount: 'counter', z: 36, w: 13, d: 15, h: 16, props: { model: 'espresso', finish: 'stainless' } },
  { type: 'blender', cat: 'appliances', name: 'Blender', kind: 'small', mount: 'counter', z: 36, w: 7, d: 8, h: 16, props: { model: 'blender', finish: 'black' } },
  { type: 'mixer', cat: 'appliances', name: 'Stand mixer', kind: 'small', mount: 'counter', z: 36, w: 9, d: 14, h: 14, props: { model: 'mixer', finish: 'cream' } },
  { type: 'air-fryer', cat: 'appliances', name: 'Air fryer', kind: 'small', mount: 'counter', z: 36, w: 11, d: 13, h: 13, props: { model: 'airfryer', finish: 'black' } },
  { type: 'toaster-oven', cat: 'appliances', name: 'Toaster oven', kind: 'small', mount: 'counter', z: 36, w: 18, d: 13, h: 10, props: { model: 'toasteroven', finish: 'stainless' } },
  { type: 'rice-cooker', cat: 'appliances', name: 'Rice cooker', kind: 'small', mount: 'counter', z: 36, w: 10, d: 11, h: 9, props: { model: 'ricecooker', finish: 'white' } },
  { type: 'wine-fridge', cat: 'appliances', name: 'Under-counter wine fridge', kind: 'decor', mount: 'floor', z: 0, w: 15, d: 23, h: 34, limits: { w: [12, 24], d: [20, 26], h: [32, 35] }, props: { model: 'winefridge', finish: 'stainless' } },
  { type: 'fridge-retro', cat: 'appliances', name: 'Retro fridge', kind: 'fridge', mount: 'floor', z: 0, w: 24, d: 28, h: 60, limits: { w: [20, 36], d: [24, 34], h: [50, 72] }, props: { finish: 'pastel-blue', layout: 'top' } },
  { type: 'range-retro', cat: 'appliances', name: 'Range (coloured)', kind: 'range', mount: 'floor', z: 0, w: 30, d: 26, h: 36, widths: [24, 30, 36], limits: { w: [20, 48], d: [24, 30], h: [34, 38] }, props: { finish: 'sage', fuel: 'gas' } },

  // ---------- Tables ----------
  { type: 'table-rect', cat: 'tables', name: 'Rectangular table', kind: 'table', mount: 'floor', z: 0, w: 60, d: 36, h: 30, sizes: [[48, 30], [60, 36], [66, 34], [72, 36]], limits: { w: [24, 96], d: [20, 48], h: [26, 42] }, props: { shape: 'rect', top: 'honey', base: 'white', legs: 'turned', seats: 6 } },
  { type: 'table-round', cat: 'tables', name: 'Round table', kind: 'table', mount: 'floor', z: 0, w: 48, d: 48, h: 30, sizes: [[42, 42], [48, 48], [54, 54]], limits: { w: [24, 72], d: [24, 72], h: [26, 42] }, props: { shape: 'round', top: 'oak', base: 'black', legs: 'pedestal', seats: 6 } },
  { type: 'table-square', cat: 'tables', name: 'Square table', kind: 'table', mount: 'floor', z: 0, w: 42, d: 42, h: 30, sizes: [[36, 36], [42, 42], [48, 48]], limits: { w: [24, 72], d: [24, 72], h: [26, 42] }, props: { shape: 'rect', top: 'walnut', base: 'black', legs: 'square', seats: 4 } },
  { type: 'table-extend', cat: 'tables', name: 'Extendable table', kind: 'table', mount: 'floor', z: 0, w: 48, d: 34, h: 30, limits: { w: [36, 96], d: [24, 44], h: [26, 42] }, props: { shape: 'rect', top: 'oak', base: 'white', legs: 'square', extendable: true, leaf: 18, extended: false, seats: 6 } },
  { type: 'table-dropleaf', cat: 'tables', name: 'Narrow wall table', kind: 'table', mount: 'floor', z: 0, w: 66, d: 28, h: 30, limits: { w: [36, 96], d: [18, 40], h: [26, 42] }, props: { shape: 'rect', top: 'ash', base: 'black', legs: 'trestle', seats: 6 } },
  { type: 'table-bistro', cat: 'tables', name: 'Round bistro table (2)', kind: 'table', mount: 'floor', z: 0, w: 30, d: 30, h: 30, limits: { w: [20, 42], d: [20, 42], h: [26, 42] }, props: { shape: 'round', top: 'marble', base: 'black', legs: 'pedestal', seats: 2 } },
  { type: 'table-tulip', cat: 'tables', name: 'Round marble pedestal table', kind: 'table', mount: 'floor', z: 0, w: 42, d: 42, h: 30, sizes: [[36, 36], [42, 42], [48, 48]], limits: { w: [24, 72], d: [24, 72], h: [26, 42] }, props: { shape: 'round', top: 'marble', base: 'white', legs: 'pedestal', seats: 4 } },
  { type: 'table-farmhouse', cat: 'tables', name: 'Farmhouse table', kind: 'table', mount: 'floor', z: 0, w: 84, d: 38, h: 30, limits: { w: [48, 120], d: [28, 48], h: [26, 42] }, props: { shape: 'rect', top: 'smoked-oak', base: 'black', legs: 'turned', seats: 8 } },
  { type: 'table-trestle', cat: 'tables', name: 'Trestle table, walnut', kind: 'table', mount: 'floor', z: 0, w: 72, d: 36, h: 30, limits: { w: [48, 120], d: [28, 48], h: [26, 42] }, props: { shape: 'rect', top: 'walnut', base: 'walnut', legs: 'trestle', seats: 6 } },
  { type: 'table-glass', cat: 'tables', name: 'Glass dining table', kind: 'table', mount: 'floor', z: 0, w: 60, d: 36, h: 30, limits: { w: [36, 96], d: [24, 48], h: [26, 42] }, props: { shape: 'rect', top: 'glass', base: 'black', legs: 'square', seats: 6 } },
  { type: 'table-terrazzo', cat: 'tables', name: 'Terrazzo round table', kind: 'table', mount: 'floor', z: 0, w: 40, d: 40, h: 30, limits: { w: [24, 60], d: [24, 60], h: [26, 42] }, props: { shape: 'round', top: 'terrazzo', base: 'white', legs: 'pedestal', seats: 4 } },
  { type: 'table-counter', cat: 'tables', name: 'Counter-height table', kind: 'table', mount: 'floor', z: 0, w: 54, d: 30, h: 36, limits: { w: [30, 84], d: [20, 42], h: [34, 42] }, props: { shape: 'rect', top: 'walnut', base: 'black', legs: 'square', seats: 6 } },

  // ---------- Chairs ----------
  { type: 'chair-windsor', cat: 'chairs', name: 'Windsor chair', kind: 'chair', mount: 'floor', z: 0, w: 18, d: 18, h: 36, limits: { w: [14, 24], d: [14, 24], h: [28, 44] }, props: { style: 'windsor', frame: 'white', seat: 'honey' } },
  { type: 'chair-modern', cat: 'chairs', name: 'Modern side chair', kind: 'chair', mount: 'floor', z: 0, w: 17, d: 18, h: 32, limits: { w: [14, 24], d: [14, 24], h: [28, 44] }, props: { style: 'modern', frame: 'oak', seat: 'oak' } },
  { type: 'chair-upholstered', cat: 'chairs', name: 'Upholstered chair', kind: 'chair', mount: 'floor', z: 0, w: 19, d: 21, h: 34, limits: { w: [16, 26], d: [16, 26], h: [28, 44] }, props: { style: 'upholstered', frame: 'walnut', fabric: 'linen' } },
  { type: 'chair-slim', cat: 'chairs', name: 'Slim space-saver chair', kind: 'chair', mount: 'floor', z: 0, w: 16, d: 16, h: 32, limits: { w: [14, 24], d: [14, 24], h: [28, 44] }, props: { style: 'modern', frame: 'black', seat: 'black' } },
  { type: 'stool', cat: 'chairs', name: 'Backless stool', kind: 'chair', mount: 'floor', z: 0, w: 14, d: 14, h: 18, limits: { w: [12, 20], d: [12, 20], h: [16, 32] }, props: { style: 'stool', frame: 'black', seat: 'oak' } },
  { type: 'bar-stool', cat: 'chairs', name: 'Counter stool', kind: 'chair', mount: 'floor', z: 0, w: 15, d: 15, h: 25, limits: { w: [12, 20], d: [12, 20], h: [20, 32] }, props: { style: 'stool', frame: 'black', seat: 'walnut' } },
  { type: 'chair-cane', cat: 'chairs', name: 'Cane-back chair', kind: 'chair', mount: 'floor', z: 0, w: 18, d: 19, h: 33, limits: { w: [14, 24], d: [14, 24], h: [28, 44] }, props: { style: 'cane', frame: 'oak', seat: 'oak' } },
  { type: 'chair-tulip', cat: 'chairs', name: 'Pedestal (tulip) chair', kind: 'chair', mount: 'floor', z: 0, w: 19, d: 20, h: 32, limits: { w: [14, 24], d: [14, 24], h: [28, 44] }, props: { style: 'tulip', frame: 'white', seat: 'white', fabric: 'boucle' } },
  { type: 'chair-velvet', cat: 'chairs', name: 'Velvet dining chair', kind: 'chair', mount: 'floor', z: 0, w: 19, d: 21, h: 34, limits: { w: [16, 26], d: [16, 26], h: [28, 44] }, props: { style: 'upholstered', frame: 'black', fabric: 'velvet-green' } },
  { type: 'chair-painted', cat: 'chairs', name: 'Painted Windsor chair', kind: 'chair', mount: 'floor', z: 0, w: 18, d: 18, h: 36, limits: { w: [14, 24], d: [14, 24], h: [28, 44] }, props: { style: 'windsor', frame: 'sage', seat: 'white-oak' } },
  { type: 'stool-back', cat: 'chairs', name: 'Counter stool with back', kind: 'chair', mount: 'floor', z: 0, w: 16, d: 16, h: 36, limits: { w: [12, 22], d: [12, 22], h: [30, 44] }, props: { style: 'barback', frame: 'black', seat: 'walnut' } },
  { type: 'bench', cat: 'chairs', name: 'Dining bench (seats 3)', kind: 'chair', mount: 'floor', z: 0, w: 56, d: 14, h: 18, limits: { w: [30, 84], d: [11, 20], h: [16, 20] }, props: { style: 'bench', frame: 'white', seat: 'honey', seats: 3 } },
  { type: 'banquette', cat: 'chairs', name: 'Banquette (seats 3)', kind: 'chair', mount: 'floor', z: 0, w: 60, d: 20, h: 34, limits: { w: [36, 120], d: [16, 26], h: [30, 40] }, props: { style: 'banquette', frame: 'white', fabric: 'grey', seats: 3 } },

  // ---------- Lighting ----------
  { type: 'pendant-drum', cat: 'lighting', name: 'Drum pendant', kind: 'light', mount: 'ceiling', w: 20, d: 20, h: 24, limits: { w: [10, 36], d: [10, 36], h: [8, 48] }, props: { model: 'drum', finish: 'black', on: true, power: 1, temp: 3000 } },
  { type: 'pendant-glass', cat: 'lighting', name: 'Glass jar pendant', kind: 'light', mount: 'ceiling', w: 6, d: 6, h: 26, limits: { w: [4, 14], d: [4, 14], h: [8, 48] }, props: { model: 'glass', finish: 'black', on: true, power: 0.6, temp: 2400 } },
  { type: 'pendant-dome', cat: 'lighting', name: 'Dome pendant', kind: 'light', mount: 'ceiling', w: 14, d: 14, h: 30, limits: { w: [8, 30], d: [8, 30], h: [8, 48] }, props: { model: 'dome', finish: 'brass', on: true, power: 0.9, temp: 2700 } },
  { type: 'recessed', cat: 'lighting', name: 'Recessed downlight', kind: 'light', mount: 'ceiling', w: 6, d: 6, h: 0.75, limits: { w: [3, 8], d: [3, 8], h: [0.5, 2] }, props: { model: 'recessed', finish: 'white', on: true, power: 0.6, temp: 3000 } },
  { type: 'flush', cat: 'lighting', name: 'Flush ceiling light', kind: 'light', mount: 'ceiling', w: 14, d: 14, h: 4, limits: { w: [8, 24], d: [8, 24], h: [2, 8] }, props: { model: 'flush', finish: 'nickel', on: true, power: 1, temp: 3000 } },
  { type: 'linear', cat: 'lighting', name: 'Linear pendant', kind: 'light', mount: 'ceiling', w: 42, d: 4, h: 22, limits: { w: [24, 72], d: [2, 8], h: [8, 48] }, props: { model: 'linear', finish: 'black', on: true, power: 1.1, temp: 3000 } },

  // ---------- Storage ----------
  { type: 'shelving-unit', cat: 'storage', name: 'Freestanding shelving', kind: 'storage', mount: 'floor', z: 0, w: 30, d: 14, h: 72, limits: { w: [16, 60], d: [10, 24], h: [30, 90] }, props: { model: 'shelving', color: 'oak', frame: 'black', shelves: 4 } },
  { type: 'buffet', cat: 'storage', name: 'Sideboard / buffet', kind: 'storage', mount: 'floor', z: 0, w: 48, d: 18, h: 34, limits: { w: [24, 84], d: [12, 24], h: [28, 42] }, props: { model: 'buffet', color: 'charcoal', top: 'walnut' } },
  { type: 'slat-divider', cat: 'storage', name: 'Slatted room divider', kind: 'storage', mount: 'floor', z: 0, w: 36, d: 3, h: 96, limits: { w: [12, 96], d: [2, 6], h: [36, 108] }, props: { model: 'slats', color: 'walnut' } },
  { type: 'cart', cat: 'storage', name: 'Rolling kitchen cart', kind: 'storage', mount: 'floor', z: 0, w: 28, d: 18, h: 35, limits: { w: [18, 48], d: [14, 26], h: [30, 38] }, props: { model: 'cart', color: 'white', top: 'honey' } },
  { type: 'bar-cart', cat: 'storage', name: 'Bar cart (brass)', kind: 'storage', mount: 'floor', z: 0, w: 30, d: 16, h: 33, limits: { w: [18, 40], d: [12, 22], h: [28, 38] }, props: { model: 'cart', color: '#b8934a', top: 'glass' } },
  { type: 'hutch', cat: 'storage', name: 'Kitchen hutch / dresser', kind: 'storage', mount: 'floor', z: 0, w: 42, d: 18, h: 34, limits: { w: [24, 72], d: [14, 24], h: [28, 42] }, props: { model: 'buffet', color: 'sage', top: 'white-oak' } },
  { type: 'wall-rail', cat: 'storage', name: 'Wall rail with hooks', kind: 'decor', mount: 'wall', z: 50, w: 30, d: 3, h: 4, limits: { w: [12, 60], d: [2, 5], h: [3, 8] }, props: { model: 'rail', finish: 'black' } },

  // ---------- Baskets & bins ----------
  // Baskets rest on whatever is under them (floor, shelf, counter) and slide into the cubbies of a cube storage shelf.
  B('basket-cube', 'Woven cube basket 13" (fits cube shelves)', 13, 15, 13, { color: '#c79a5b', handles: 'front' }),
  B('basket-hyacinth', 'Water hyacinth cube basket 12"', 12, 12, 12, { color: '#a88655', weave: 'chunky', handles: 'sides' }),
  B('basket-paper', 'Paper rope cube basket 10.5"', 10.5, 10.5, 10.5, { color: '#d8c39a', handles: 'front' }),
  B('basket-liner', 'Wicker basket with white liner', 13, 13, 11, { color: '#b98a52', handles: 'sides', liner: true }),
  B('basket-dark', 'Dark rattan basket', 12, 12, 12, { color: '#4a3324', handles: 'front', fill: 'blanket', fillColor: '#e9e4d8' }),
  B('basket-grey', 'Grey-wash wicker basket', 13, 13, 11, { color: '#9a958c', handles: 'front' }),
  B('basket-white', 'White wicker basket', 12, 12, 10, { color: '#e6dfcf', handles: 'sides' }),
  B('basket-pink', 'Pink woven basket', 10, 10, 10, { color: '#d9a38f', handles: 'front' }),
  B('basket-toys', 'Toy basket (with toys)', 14, 14, 12, { color: '#c79a5b', handles: 'sides', liner: true, fill: 'toys' }),
  B('basket-shelf', 'Rectangular shelf basket', 15, 10, 8, { color: '#b98a52', handles: 'sides' }),
  B('basket-lidded', 'Lidded storage basket', 14, 10, 9, { color: '#a88655', weave: 'chunky', handles: 'sides', lid: true }),
  B('basket-round', 'Round blanket basket', 16, 16, 14, { color: '#a88655', weave: 'chunky', shape: 'round', fill: 'blanket', fillColor: '#c9b8a0' }),
  B('basket-hamper', 'Laundry hamper with lid', 16, 16, 24, { color: '#c79a5b', shape: 'round', handles: 'none', lid: true }),
  B('basket-mini', 'Small counter basket', 8, 6, 5, { color: '#c79a5b', handles: 'none' }),
  { type: 'cubes-2x2', cat: 'baskets', name: 'Cube storage shelf 2 × 2', kind: 'storage', mount: 'floor', z: 0, w: 30, d: 15, h: 30, limits: { w: [20, 80], d: [11, 18], h: [20, 80] }, props: { model: 'cubes', cols: 2, rows: 2, color: 'white' } },
  { type: 'cubes-4x2', cat: 'baskets', name: 'Cube storage shelf 4 × 2 (low)', kind: 'storage', mount: 'floor', z: 0, w: 58, d: 15, h: 30, limits: { w: [20, 80], d: [11, 18], h: [20, 80] }, props: { model: 'cubes', cols: 4, rows: 2, color: 'oak' } },
  { type: 'cubes-2x4', cat: 'baskets', name: 'Cube storage shelf 2 × 4 (tall)', kind: 'storage', mount: 'floor', z: 0, w: 30, d: 15, h: 58, limits: { w: [20, 80], d: [11, 18], h: [20, 80] }, props: { model: 'cubes', cols: 2, rows: 4, color: 'white' } },
  { type: 'cubes-3x3', cat: 'baskets', name: 'Cube storage shelf 3 × 3', kind: 'storage', mount: 'floor', z: 0, w: 44, d: 15, h: 44, limits: { w: [20, 80], d: [11, 18], h: [20, 80] }, props: { model: 'cubes', cols: 3, rows: 3, color: 'white' } },
  { type: 'cubes-4x4', cat: 'baskets', name: 'Cube storage shelf 4 × 4', kind: 'storage', mount: 'floor', z: 0, w: 58, d: 15, h: 58, limits: { w: [20, 80], d: [11, 18], h: [20, 80] }, props: { model: 'cubes', cols: 4, rows: 4, color: 'walnut' } },

  // ---------- Living room ----------
  { type: 'sofa', cat: 'living', name: 'Sofa (3 seats)', kind: 'sofa', mount: 'floor', z: 0, w: 84, d: 36, h: 32, limits: { w: [48, 120], d: [28, 44], h: [26, 38] }, props: { fabric: 'black', legs: 'black', seats: 3, arms: true } },
  { type: 'loveseat', cat: 'living', name: 'Loveseat', kind: 'sofa', mount: 'floor', z: 0, w: 60, d: 34, h: 32, limits: { w: [44, 84], d: [28, 44], h: [26, 38] }, props: { fabric: 'grey', legs: 'walnut', seats: 2, arms: true } },
  { type: 'sectional', cat: 'living', name: 'Sectional sofa', kind: 'sofa', mount: 'floor', z: 0, w: 100, d: 66, h: 32, limits: { w: [72, 140], d: [50, 100], h: [26, 38] }, props: { fabric: 'grey', legs: 'black', seats: 4, arms: true, chaise: true } },
  { type: 'armchair', cat: 'living', name: 'Armchair', kind: 'sofa', mount: 'floor', z: 0, w: 32, d: 33, h: 34, limits: { w: [24, 42], d: [26, 40], h: [28, 42] }, props: { fabric: 'grey', legs: 'walnut', seats: 1, arms: true } },
  { type: 'coffee-table', cat: 'living', name: 'Coffee table', kind: 'furniture', mount: 'floor', z: 0, w: 44, d: 24, h: 17, limits: { w: [20, 72], d: [16, 44], h: [12, 22] }, props: { model: 'coffee', top: 'walnut', frame: 'black' } },
  { type: 'ottoman', cat: 'living', name: 'Storage ottoman', kind: 'furniture', mount: 'floor', z: 0, w: 30, d: 20, h: 17, limits: { w: [14, 48], d: [14, 36], h: [12, 22] }, props: { model: 'ottoman', color: '#b09a78' } },
  { type: 'side-table', cat: 'living', name: 'Side table', kind: 'furniture', mount: 'floor', z: 0, w: 18, d: 18, h: 22, limits: { w: [12, 30], d: [12, 30], h: [16, 30] }, props: { model: 'side', top: 'glass', frame: 'black' } },
  { type: 'desk', cat: 'living', name: 'Desk', kind: 'furniture', mount: 'floor', z: 0, w: 42, d: 20, h: 30, limits: { w: [24, 72], d: [16, 32], h: [26, 32] }, props: { model: 'desk', top: 'black', frame: 'black' } },
  { type: 'media-console', cat: 'living', name: 'TV / media console', kind: 'storage', mount: 'floor', z: 0, w: 60, d: 16, h: 20, limits: { w: [30, 96], d: [12, 22], h: [14, 30] }, props: { model: 'buffet', color: 'black', top: 'black' } },
  { type: 'tv', cat: 'living', name: 'Wall-mounted TV (65")', kind: 'tv', mount: 'wall', z: 40, w: 57, d: 2.5, h: 33, limits: { w: [24, 90], d: [1, 4], h: [14, 52] }, props: { panel: true } },
  { type: 'bookcase', cat: 'living', name: 'Bookcase', kind: 'storage', mount: 'floor', z: 0, w: 32, d: 12, h: 72, limits: { w: [16, 72], d: [9, 18], h: [30, 96] }, props: { model: 'shelving', color: 'walnut', frame: 'black', shelves: 5 } },
  { type: 'sofa-velvet', cat: 'living', name: 'Velvet sofa', kind: 'sofa', mount: 'floor', z: 0, w: 80, d: 36, h: 31, limits: { w: [48, 120], d: [28, 44], h: [26, 38] }, props: { fabric: 'velvet-green', legs: 'walnut', seats: 3, arms: true } },
  { type: 'sofa-boucle', cat: 'living', name: 'Bouclé sofa (no arms)', kind: 'sofa', mount: 'floor', z: 0, w: 76, d: 38, h: 30, limits: { w: [48, 120], d: [28, 44], h: [26, 38] }, props: { fabric: 'boucle', legs: 'white-oak', seats: 3, arms: false } },
  { type: 'armchair-leather', cat: 'living', name: 'Leather armchair', kind: 'sofa', mount: 'floor', z: 0, w: 31, d: 33, h: 32, limits: { w: [24, 42], d: [26, 40], h: [28, 42] }, props: { fabric: 'cognac', legs: 'black', seats: 1, arms: true } },
  { type: 'coffee-round', cat: 'living', name: 'Round coffee table', kind: 'furniture', mount: 'floor', z: 0, w: 36, d: 36, h: 16, limits: { w: [20, 54], d: [20, 54], h: [12, 22] }, props: { model: 'coffee-round', top: 'travertine', frame: 'travertine' } },
  { type: 'console', cat: 'living', name: 'Console table', kind: 'furniture', mount: 'floor', z: 0, w: 48, d: 14, h: 30, limits: { w: [24, 72], d: [10, 20], h: [26, 36] }, props: { model: 'console', top: 'white-oak', frame: 'black' } },
  { type: 'pouf', cat: 'living', name: 'Round pouf', kind: 'furniture', mount: 'floor', z: 0, w: 20, d: 20, h: 16, limits: { w: [14, 30], d: [14, 30], h: [12, 20] }, props: { model: 'pouf', color: '#c9993b' } },
  { type: 'fireplace', cat: 'living', name: 'Fireplace', kind: 'decor', mount: 'floor', z: 0, w: 54, d: 14, h: 44, limits: { w: [36, 84], d: [8, 24], h: [30, 60] }, props: { model: 'fireplace', color: 'white', on: true } },
  { type: 'curtains', cat: 'living', name: 'Curtains (pair)', kind: 'decor', mount: 'wall', z: 6, w: 60, d: 4, h: 86, limits: { w: [24, 144], d: [2, 6], h: [40, 96] }, props: { model: 'curtain', color: '#d8cfbf', finish: 'brass' } },
  { type: 'wall-bookshelf', cat: 'living', name: 'Wall shelf with books', kind: 'decor', mount: 'wall', z: 54, w: 36, d: 9, h: 11, limits: { w: [12, 72], d: [6, 12], h: [9, 14] }, props: { model: 'bookshelf', color: 'walnut' } },
  { type: 'plant-tall', cat: 'living', name: 'Tall plant (fig tree)', kind: 'decor', mount: 'floor', z: 0, w: 24, d: 24, h: 72, limits: { w: [12, 40], d: [12, 40], h: [36, 96] }, props: { model: 'plant', color: '#e9e4d8' } },
  { type: 'floor-lamp', cat: 'living', name: 'Floor lamp', kind: 'decor', mount: 'floor', z: 0, w: 14, d: 14, h: 62, limits: { w: [10, 24], d: [10, 24], h: [40, 80] }, props: { model: 'floorlamp', color: '#efe8da', finish: 'black' } },

  // ---------- Bedroom ----------
  { type: 'bed-queen', cat: 'bedroom', name: 'Queen bed', kind: 'bed', mount: 'floor', z: 0, w: 64, d: 84, h: 40, sizes: [[42, 79], [57, 79], [64, 84], [80, 84]], limits: { w: [40, 90], d: [76, 92], h: [20, 60] }, props: { fabric: 'linen', frame: 'walnut', bedding: '#e9e6df' } },
  { type: 'bed-double', cat: 'bedroom', name: 'Double bed', kind: 'bed', mount: 'floor', z: 0, w: 58, d: 79, h: 38, limits: { w: [40, 90], d: [76, 92], h: [20, 60] }, props: { fabric: 'grey', frame: 'oak', bedding: '#dfe3e6' } },
  { type: 'bed-single', cat: 'bedroom', name: 'Single bed', kind: 'bed', mount: 'floor', z: 0, w: 42, d: 79, h: 36, limits: { w: [36, 60], d: [74, 90], h: [20, 60] }, props: { fabric: 'navy', frame: 'white', bedding: '#e7e3da' } },
  { type: 'nightstand', cat: 'bedroom', name: 'Nightstand', kind: 'storage', mount: 'floor', z: 0, w: 20, d: 16, h: 24, limits: { w: [14, 30], d: [12, 22], h: [18, 30] }, props: { model: 'buffet', color: 'walnut', top: 'walnut' } },
  { type: 'dresser', cat: 'bedroom', name: 'Dresser', kind: 'storage', mount: 'floor', z: 0, w: 48, d: 18, h: 32, limits: { w: [24, 72], d: [14, 24], h: [28, 52] }, props: { model: 'dresser', color: 'white', top: 'oak' } },
  { type: 'wardrobe', cat: 'bedroom', name: 'Wardrobe', kind: 'storage', mount: 'floor', z: 0, w: 40, d: 24, h: 78, limits: { w: [24, 96], d: [18, 28], h: [60, 96] }, props: { model: 'wardrobe', color: 'white', top: 'white' } },

  // ---------- Bathroom ----------
  { type: 'toilet', cat: 'bathroom', name: 'Toilet', kind: 'bath', mount: 'floor', z: 0, w: 19, d: 28, h: 30, limits: { w: [15, 22], d: [24, 32], h: [26, 34] }, props: { model: 'toilet' } },
  { type: 'vanity', cat: 'bathroom', name: 'Vanity with sink', kind: 'bath', mount: 'floor', z: 0, w: 30, d: 21, h: 34, widths: [24, 30, 36, 48], limits: { w: [18, 72], d: [16, 24], h: [30, 36] }, props: { model: 'vanity', color: 'white', top: 'marble-carrara' } },
  { type: 'bathtub', cat: 'bathroom', name: 'Bathtub', kind: 'bath', mount: 'floor', z: 0, w: 60, d: 30, h: 20, limits: { w: [48, 96], d: [28, 36], h: [16, 24] }, props: { model: 'tub' } },
  { type: 'shower', cat: 'bathroom', name: 'Shower stall', kind: 'bath', mount: 'floor', z: 0, w: 36, d: 36, h: 78, limits: { w: [30, 60], d: [30, 48], h: [72, 84] }, props: { model: 'shower' } },

  // ---------- Stairs & built-ins ----------
  { type: 'wall-section', cat: 'structure', name: 'Wall section', kind: 'partition', mount: 'floor', z: 0, w: 48, d: 4.5, h: 96, limits: { w: [6, 300], d: [2, 12], h: [12, 120] }, props: { color: 'pale-grey' } },
  { type: 'stairs', cat: 'structure', name: 'Staircase', kind: 'stairs', mount: 'floor', z: 0, w: 36, d: 110, h: 96, limits: { w: [30, 48], d: [60, 160], h: [60, 120] }, props: { steps: 13, color: 'oak', rail: 'black', dir: 'up' } },
  { type: 'tall-cabinet', cat: 'structure', name: 'Tall storage cabinet', kind: 'cabinet', mount: 'floor', z: 0, w: 30, d: 16, h: 76, limits: { w: [12, 60], d: [10, 26], h: [30, 96] }, props: { ...CAB_PROPS, sub: 'tall', doors: 2, drawers: 0, countertop: false, shelves: 4, tiers: 1, color: 'black', bodyColor: 'black', style: 'slab', handle: 'none' } },
  { type: 'closet', cat: 'structure', name: 'Closet (built-in)', kind: 'cabinet', mount: 'floor', z: 0, w: 48, d: 24, h: 84, limits: { w: [24, 120], d: [18, 30], h: [60, 96] }, props: { ...CAB_PROPS, sub: 'tall', doors: 2, drawers: 0, countertop: false, shelves: 1, tiers: 1, color: 'white', style: 'slab', handle: 'knob' } },

  // ---------- Accessories ----------
  { type: 'knife-block', cat: 'accessories', name: 'Knife block', kind: 'decor', mount: 'counter', z: 36, w: 5, d: 8, h: 10, props: { model: 'knifeblock', color: 'oak' } },
  { type: 'cutting-board', cat: 'accessories', name: 'Cutting board', kind: 'decor', mount: 'counter', z: 36, w: 16, d: 11, h: 1, props: { model: 'board', color: 'walnut' } },
  { type: 'paper-towel', cat: 'accessories', name: 'Paper towel holder', kind: 'decor', mount: 'counter', z: 36, w: 6, d: 6, h: 13, props: { model: 'towel' } },
  { type: 'paper-towel-wall', cat: 'accessories', name: 'Paper towel holder (wall / under cabinet)', kind: 'decor', mount: 'wall', z: 50, w: 13, d: 6, h: 6, props: { model: 'towel-wall', finish: 'nickel' } },
  { type: 'dish-rack', cat: 'accessories', name: 'Dish rack', kind: 'decor', mount: 'counter', z: 36, w: 17, d: 13, h: 5, props: { model: 'rack', finish: 'nickel' } },
  { type: 'utensil-crock', cat: 'accessories', name: 'Utensil crock', kind: 'decor', mount: 'counter', z: 36, w: 5, d: 5, h: 11, props: { model: 'crock', color: '#e9e4d8' } },
  { type: 'fruit-bowl', cat: 'accessories', name: 'Fruit bowl', kind: 'decor', mount: 'counter', z: 30, w: 12, d: 12, h: 5, props: { model: 'bowl', color: '#c9573c' } },
  { type: 'canisters', cat: 'accessories', name: 'Canister set (3)', kind: 'decor', mount: 'counter', z: 36, w: 14, d: 5, h: 9, props: { model: 'canisters', color: '#f4f1ea', finish: 'brass' } },
  { type: 'bread-box', cat: 'accessories', name: 'Bread box', kind: 'decor', mount: 'counter', z: 36, w: 15, d: 9, h: 7, props: { model: 'breadbox', color: 'oak' } },
  { type: 'spice-rack', cat: 'accessories', name: 'Wall spice rack', kind: 'decor', mount: 'wall', z: 50, w: 16, d: 4, h: 12, props: { model: 'spicerack', color: 'oak' } },
  { type: 'plate-rack', cat: 'accessories', name: 'Wall plate rack', kind: 'decor', mount: 'wall', z: 54, w: 24, d: 7, h: 18, props: { model: 'platerack', color: 'white-oak', plate: '#f4f1ea' } },
  { type: 'knife-strip', cat: 'accessories', name: 'Magnetic knife strip', kind: 'decor', mount: 'wall', z: 48, w: 16, d: 2, h: 8, props: { model: 'knifestrip', color: 'walnut' } },
  { type: 'cookbooks', cat: 'accessories', name: 'Cookbooks', kind: 'decor', mount: 'counter', z: 36, w: 9, d: 8, h: 11, props: { model: 'books', color: 'oak' } },
  { type: 'soap-dispenser', cat: 'accessories', name: 'Soap & sponge set', kind: 'decor', mount: 'counter', z: 36, w: 6, d: 4, h: 7, props: { model: 'soap', color: '#e9e4d8' } },
  { type: 'trash', cat: 'accessories', name: 'Step trash can', kind: 'decor', mount: 'floor', z: 0, w: 13, d: 16, h: 26, props: { model: 'trash', finish: 'stainless' } },

  // ---------- Decorations ----------
  { type: 'plant-floor', cat: 'decor', name: 'Floor plant', kind: 'decor', mount: 'floor', z: 0, w: 16, d: 16, h: 48, limits: { w: [8, 30], d: [8, 30], h: [18, 84] }, props: { model: 'plant', color: '#b5694a' } },
  { type: 'plant-small', cat: 'decor', name: 'Potted herb', kind: 'decor', mount: 'counter', z: 36, w: 6, d: 6, h: 10, props: { model: 'plant', color: '#e9e4d8' } },
  { type: 'vase', cat: 'decor', name: 'Vase with stems', kind: 'decor', mount: 'counter', z: 30, w: 5, d: 5, h: 16, props: { model: 'vase', color: '#3f6a7c' } },
  { type: 'rug', cat: 'decor', name: 'Area rug', kind: 'rug', mount: 'floor', z: 0, w: 84, d: 60, h: 0.4, limits: { w: [24, 144], d: [18, 120], h: [0.2, 1] }, props: { color: '#b9a98c', accent: '#6d5b47' } },
  { type: 'runner', cat: 'decor', name: 'Runner rug', kind: 'rug', mount: 'floor', z: 0, w: 72, d: 26, h: 0.4, limits: { w: [24, 144], d: [18, 120], h: [0.2, 1] }, props: { color: '#8c5a48', accent: '#e8dcc6' } },
  { type: 'wall-art', cat: 'decor', name: 'Framed art', kind: 'decor', mount: 'wall', z: 50, w: 24, d: 1.5, h: 30, limits: { w: [8, 60], d: [1, 3], h: [8, 60] }, props: { model: 'frame', color: '#1f1f20', art: '#c98f5a' } },
  { type: 'wall-clock', cat: 'decor', name: 'Wall clock', kind: 'decor', mount: 'wall', z: 66, w: 14, d: 2, h: 14, limits: { w: [8, 30], d: [1, 4], h: [8, 30] }, props: { model: 'clock', color: '#1f1f20' } },
  { type: 'mirror', cat: 'decor', name: 'Round mirror', kind: 'decor', mount: 'wall', z: 50, w: 28, d: 1.5, h: 28, limits: { w: [12, 48], d: [1, 3], h: [12, 48] }, props: { model: 'mirror', color: '#b8934a' } },
]

export const catalogByType = Object.fromEntries(CATALOG.map((c) => [c.type, c]))

let _n = 0
export const uid = () => `i${Date.now().toString(36)}${(_n++).toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`

/** Build a placed item from a catalog entry. */
export function makeItem(type, over = {}, roomH = 96) {
  const c = catalogByType[type]
  if (!c) throw new Error('Unknown catalog type ' + type)
  const { props: overProps, ...rest } = over
  const h = rest.h ?? c.h
  const it = {
    id: uid(), type, kind: c.kind, mount: c.mount, name: c.name,
    x: 72, y: 60, z: c.mount === 'ceiling' ? roomH - h : c.z ?? 0,
    w: c.w, d: c.d, h: c.h, rot: 0,
    locked: false, fixed: false, hidden: false, groupId: null,
    props: { ...(c.props || {}), ...(overProps || {}) },
    ...rest,
  }
  if (c.mount === 'ceiling' && rest.z == null) it.z = roomH - it.h
  return it
}

export const limitsFor = (it) => catalogByType[it.type]?.limits || { w: [2, 144], d: [2, 120], h: [0.5, 96] }

// ---------- The kitchen as photographed ----------
// Plan coordinates: x runs along the window wall (0 = left corner, 144 = right corner),
// y runs away from the window wall (0 = window wall, 120 = open side to the living room).
// rot 0 → front faces +y (into the room). rot 90 → front faces +x.
export function defaultRoom() {
  return {
    w: 144, d: 120, h: 96, wallT: 4.5,
    walls: { N: 'solid', E: 'solid', S: 'open', W: 'solid' },
    floor: 'vinyl-grey', wallColor: 'pale-grey', ceilingColor: '#f4f4f2', trimColor: '#f6f5f1',
    backsplash: 'subway-white', backsplashWalls: ['N', 'W'], backsplashTop: 54,
    openings: [
      { id: 'win1', wall: 'N', type: 'window', pos: 30, width: 62, sill: 42, height: 44 },
    ],
  }
}

export function baseKitchenItems() {
  const I = (type, o) => makeItem(type, o)
  return [
    // --- Window wall (north), left to right ---
    I('base-corner', { name: 'Corner cabinet', x: 12.5, y: 12.5, rot: 0 }),
    I('base-sink', { name: 'Kitchen sink', x: 43, y: 12, rot: 0, w: 36, locked: true, fixed: true }),
    I('dishwasher', { name: 'Dishwasher', x: 73, y: 12, rot: 0, locked: true, fixed: true }),
    I('base-filler', { name: 'Pull-out cabinet', x: 89.5, y: 12, w: 9, rot: 0 }),
    I('range-electric', { name: 'Range', x: 109, y: 13, rot: 0 }),
    I('base-1door', { name: 'Base cabinet (right of range)', x: 134, y: 12, w: 20, rot: 0, props: { hinge: 'right' } }),
    I('hood-chimney', { name: 'Range hood', x: 109, y: 10, rot: 0 }),
    // --- Left wall (west), from the corner toward the hallway ---
    I('base-1door', { name: 'Base cabinet (left wall)', x: 12, y: 36, w: 22, rot: 90, props: { drawers: 0, hinge: 'right' } }),
    I('base-drawers', { name: 'Drawer base', x: 12, y: 56, w: 18, rot: 90, props: { drawers: 2 } }),
    I('fridge-french', { name: 'Refrigerator', x: 15.5, y: 81.5, rot: 90 }),
    I('tall-pantry', { name: 'Tall pantry', x: 12, y: 108, w: 20, h: 94, rot: 90, props: { hinge: 'right' } }),
    I('wall-bridge', { name: 'Over-fridge cabinet', x: 12, y: 81.5, z: 74, h: 20, rot: 90 }),
    I('wall-2door', { name: 'Wall cabinet A', x: 6.5, y: 20, w: 34, z: 54, h: 40, rot: 90, props: { style: 'beadboard' } }),
    I('wall-2door', { name: 'Wall cabinet B', x: 6.5, y: 51, w: 28, z: 54, h: 40, rot: 90, props: { style: 'beadboard' } }),
    // --- On the counters ---
    I('microwave', { name: 'Microwave', x: 10, y: 52, rot: 90 }),
    I('toaster', { x: 9, y: 34, rot: 90 }),
    I('knife-block', { x: 89.5, y: 8, rot: 0 }),
    I('blender', { x: 130, y: 7, rot: 0 }),
    // --- Lighting ---
    I('pendant-drum', { name: 'Drum pendant', x: 84, y: 66 }),
    I('pendant-glass', { name: 'Sink pendant', x: 43, y: 12 }),
  ]
}

/** Shift items drawn in a room's own coordinates into house coordinates. */
export const offsetItems = (items, o) => items.map((it) => ({ ...it, x: it.x + o.x, y: it.y + o.y }))

/** Furniture in the rest of the first floor, from the house photos (house coordinates). */
export function houseItems(house) {
  const R = Object.fromEntries(house.rooms.map((r) => [r.id, r]))
  const out = []
  const at = (rid, type, o) => { const r = R[rid]; if (!r) return; out.push(makeItem(type, { ...o, x: r.x + o.x, y: r.y + o.y }, r.h)) }
  // side entrance — door at grade at the top right; a short flight climbs west and its top step meets the kitchen floor
  const E = R.entry
  if (E) {
    const drop = -(E.floorZ || 0) || 36
    at('entry', 'stairs', { name: 'Side stairs (5 steps)', x: 27, y: E.d / 2, rot: 90, z: E.floorZ || 0, w: 36, d: 54, h: drop, props: { steps: 5 }, locked: true, fixed: true })
    at('entry', 'flush', { name: 'Entrance light', x: E.w / 2, y: E.d / 2 })
  }
  // top of the hallway, just left of the top step: coffee bar flush against the wall, slatted divider beside it
  const H = R.hall
  if (H) {
    at('hall', 'buffet', { name: 'Coffee bar', x: H.w / 2, y: 9, w: 32, d: 18, rot: 0, props: { color: 'charcoal', top: 'oak' } })
    at('hall', 'pendant-dome', { name: 'Coffee bar pendant', x: H.w / 2, y: 9 })
    at('hall', 'flush', { name: 'Hall light 1', x: H.w / 2, y: 150 })
    at('hall', 'flush', { name: 'Hall light 2', x: H.w / 2, y: 250 })
  }
  // living room — TV on the wall under the entrance (facing into the room), sofa against the hallway wall,
  // armchair by the window above the front door; the hallway opening is straight across from the front door
  const L = R.living
  if (L) {
    at('living', 'slat-divider', { name: 'Slat divider', x: 1.5, y: 16, w: 30, rot: 90 })
    at('living', 'media-console', { name: 'Media console', x: 75, y: 8, w: 60, rot: 0 })
    at('living', 'tv', { name: 'TV', x: 75, y: 1.25, rot: 0 })
    at('living', 'sofa', { name: 'Black leather sofa', x: 18, y: 150, w: 84, rot: 90 })
    at('living', 'side-table', { name: 'Glass side table', x: 14, y: 98 })
    at('living', 'rug', { name: 'Living room rug', x: 80, y: 150, w: 60, d: 80, props: { color: '#c9c2b4', accent: '#8b8475' } })
    at('living', 'ottoman', { name: 'Wicker ottoman', x: 72, y: 150, w: 20, d: 20 })
    at('living', 'armchair', { name: 'Grey armchair', x: L.w - 24, y: 160, rot: 240 })
    at('living', 'floor-lamp', { name: 'Floor lamp', x: L.w - 12, y: 100 })
    at('living', 'flush', { name: 'Living room light', x: L.w / 2, y: L.d / 2 })
  }
  // bathroom — tub under the window, vanity and toilet along the hallway side
  const B = R.bath
  if (B) {
    at('bath', 'bathtub', { name: 'Bathtub', x: 15, y: B.d / 2, rot: 90, w: Math.min(96, B.d), d: 30 }) // wall to wall
    at('bath', 'vanity', { name: 'Vanity', x: 60, y: 10.5, rot: 0 })
    at('bath', 'mirror', { name: 'Bathroom mirror', x: 60, y: 0.75, rot: 0, z: 46 })
    at('bath', 'toilet', { name: 'Toilet', x: 60, y: B.d - 14, rot: 180 })
    at('bath', 'flush', { name: 'Bathroom light', x: B.w / 2, y: B.d / 2 })
  }
  // Room 1 — queen bed against the outside wall
  const B1 = R.bed1
  if (B1) {
    at('bed1', 'bed-queen', { name: 'Room 1 bed', x: 42, y: 56, rot: 90 })
    at('bed1', 'nightstand', { name: 'Room 1 nightstand', x: 8, y: 13, rot: 90 })
    at('bed1', 'dresser', { name: 'Room 1 dresser', x: 90, y: 9, rot: 0 })
    at('bed1', 'flush', { name: 'Room 1 light', x: B1.w / 2, y: B1.d / 2 })
  }
  // Room 2 — at the end of the hallway, charcoal walls
  const B2 = R.bed2
  if (B2) {
    at('bed2', 'bed-double', { name: 'Room 2 bed', x: 40, y: 43, rot: 90 })
    at('bed2', 'dresser', { name: 'Room 2 dresser', x: 110, y: B2.d - 9, rot: 180 })
    at('bed2', 'flush', { name: 'Room 2 light', x: B2.w / 2, y: B2.d / 2 })
  }
  // master bedroom — door from the hallway, bed against the east wall
  const M = R.master
  if (M) {
    at('master', 'bed-queen', { name: 'Master bed', x: M.w - 42, y: 80, rot: 270 })
    at('master', 'nightstand', { name: 'Master nightstand 1', x: M.w - 8, y: 37, rot: 270 })
    at('master', 'nightstand', { name: 'Master nightstand 2', x: M.w - 8, y: 123, rot: 270 })
    at('master', 'dresser', { name: 'Master dresser', x: 70, y: M.d - 9, rot: 180 })
    at('master', 'flush', { name: 'Master light', x: M.w / 2, y: M.d / 2 })
  }
  return out
}

const windsor = (x, y, rot) => makeItem('chair-windsor', { x, y, rot })

/** Layout A: the kitchen exactly as it appears in the photos (table pushed against the right wall). */
export function layoutAsPhotographed() {
  return [
    ...baseKitchenItems(),
    makeItem('table-rect', { name: 'Dining table', x: 125, y: 76, w: 60, d: 36, rot: 90 }),
    windsor(103, 62, 90), windsor(103, 90, 90), windsor(125, 42, 0), windsor(125, 110, 180),
  ]
}
