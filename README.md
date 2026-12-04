# Kitchen Designer

A 3D planner for the first floor of the house: kitchen, side entrance with stairs, living room, hallway, bathroom, Room 1, Room 2 and the master bedroom. It shows a 3D view and a floor plan side by side, with furniture you can drag around and a space check for walkways and clearances.

Built with React 19, three.js (react-three-fiber + drei), zustand and Vite.

## Run it

You need Node 24 (see `.nvmrc`).

```bash
npm install
npm run dev
```

Then open http://localhost:5177.

To make a production build: `npm run build` (output goes to `dist/`).

## Recreating the exact model

The house and its furniture are generated from the code, so a fresh install opens the same model:

- `src/house.js` → `defaultHouse()`: every room's size and position (inches; x to the right, y down the plan), plus its doors, windows and open sides. The side entrance floor sits 36" below the main floor (`floorZ`), and the stairs climb from it to the stair landing.
- `src/catalog.js` → `houseItems()`: the furniture in each room. `layoutAsPhotographed()` and `baseKitchenItems` hold the kitchen layouts.
- `src/store.js`: the three starter designs (Layout A, B and C), undo/redo, and saving. Designs are saved in the browser's localStorage under `kd:v9:*`. Changing the default house means bumping that version so browsers load the new house.

Edits you make in the app are stored in your browser, not in the repo. To keep them, export them from the app or put the numbers into `defaultHouse()` / `houseItems()`.

Sizes are drafts until the real measurements are in.

## Using the app

- **Rooms** (top bar): choose which rooms to show together, move rooms, type in sizes, and turn rooms or the whole floor.
- **Walls:** click any wall in the floor plan or in 3D. You can then remove all or part of it, put it back, add a window, door or doorway, or change its paint. To build a new wall, add a *Wall section* from *Stairs & built-ins* in the library.
- **Furniture:** drag from the library, then move, rotate and resize it. ⌘Z undoes.

## Layout of the code

| File | What it does |
| --- | --- |
| `src/house.js` | Rooms, wall pieces, openings, turning rooms, the default house |
| `src/catalog.js` | Furniture catalog and the furniture placed in each room |
| `src/store.js` | App state, designs, wall and room editing |
| `src/geometry.js` | Collisions, clearances, walkway check |
| `src/Scene3D.jsx` / `src/models.jsx` | 3D view and the 3D models |
| `src/Plan2D.jsx` | Floor plan |
| `src/panels.jsx` / `src/rooms.jsx` | Side panels and the Rooms page |
