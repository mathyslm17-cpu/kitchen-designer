# Kitchen Designer: rules for editing

## Zustand selectors must return stable values

`useStore((s) => ...)` re-renders whenever the selector's result is a *different value* (compared with `Object.is`).
A selector that builds a new array or object on every call (`.filter`, `.map`, `[...]`, `{...}`) makes React loop forever:
"Maximum update depth exceeded".

- Pick existing state: `useStore((s) => s.design)`, `useStore((s) => s.ui.units)`.
- If you must derive an array/object, wrap it: `useStore(useShallow((s) => s.design.items.map((i) => i.id)))`
  (`import { useShallow } from 'zustand/react/shallow'`), or derive it with `useMemo` from selected state.
- Store getters that return derived data (like `viewOf`) must cache their result.

## Kitchen size

The kitchen is measured at 9.3' x 10.16' (decimal feet): fridge/pantry wall (south, x) 111.6", sink/window wall
(west, y) 121.92". `defaultHouse()` uses this size. The kitchen layout in `catalog.js` is still drawn for the very
first size (sink wall 12'), so new designs are built on `defaultHouse(OLD_KITCHEN)` and converted with
`upgradeKitchen()` in `store.js`, which also converts saved designs once (`kitchenFix`, now 4). Untouched starter
layouts in the saved list (no versions) are rebuilt instead of converted.
The bathroom is measured at 8.7' x 5' (104.4" wide along x, 60" deep along y), set by `bw`/`bd` in `defaultHouse`.
The living room is measured at 123" wide (x) by 216" along its window wall (east, y), set by `lw`/`ld`. The entrance
strip and master bedroom share its east wall (they follow `lw`); the master bedroom takes the depth left below it.
`oldLiving: true` rebuilds the house as it was before (used to convert fix 1–4 designs; fix 4 → 5 uses `FIX4_SIZE`).
If a size changes again: change `defaultHouse`, add the previous size to `PAST_SIZES` (or a `FIX*_SIZE`), bump `KITCHEN_FIX`.
Starter layouts are only rebuilt from scratch for designs older than fix 4; never rebuild designs the user may have edited.

## Microwave holes in cabinets

A cabinet with `props.sub === 'appliance'` has an open hole (`nicheRange()` in `geometry.js`; `nicheY`/`nicheH` set
where and how tall). A microwave or small appliance inside that hole is not a collision (`inNiche`), rests on the
hole's floor (`surfaceBelow`), snaps flush to the front while dragging (`snapPosition` returns `rot`) and moves
with the cabinet (`ridersOf`). Storage baskets (`isBasket`) use the same holes; `nicheSlot()` lines them up side
by side (microwaves stay centred). `frontLayout()` in `models.jsx` uses the same `nicheRange()`, so keep them in one place.

## Storage and crash recovery

- Browser storage is NOT durable here: the Claude preview pane's storage is wiped when it restarts, and each port has
  its own storage. So every change is also written to `saved-designs.json` (previous copy: `saved-designs.previous.json`)
  through the dev-server endpoint `/api/storage` in `vite.config.js`. On start, the newer of browser/file wins
  (`kd:v9:savedAt`). Never delete these files; they are the user's real saves.
- The preview runs on port 5178 (`.claude/launch.json`, strict). Don't change the port.

- Browser storage keys are `kd:v9:*` (`LS_STATE`, `LS_DESIGNS`, `LS_CRASH` in `src/store.js`). If you bump the version, update them there only; `main.jsx` imports them.
- `_persistDesigns` returns false when storage is full; don't announce "Saved" unless it returned true.
- `main.jsx` error boundary calls `store.recover()` (undo one step + clear selection/dialogs). Keep `recover` safe to call at any time.
