import { hash } from '../engine/scene/pixels.js'
import { VoxelWorld } from './voxels.js'
import { ground, makeBackdrop, mass as massOf, squircle } from './backdrop.js'

/*
 * Madinah round the Masjid an-Nabawi diorama, as a backdrop outside the glass box (backdrop.js), in
 * the light just after sunset. From the plaza outward:
 *
 * - the white marble plazas, level with the diorama's floor, with rows of the great umbrellas;
 * - the rest of the mosque: the long cream fronts of the expansions west and north of the old
 *   mosque, rows of domes on their roofs, and the tall minarets, their lights on;
 * - the hotels round the plazas, cream and sand with rows of lit windows, lower toward the front;
 * - Mount Uhud to the north, a long red-brown ridge in big blocks, and pale hills behind.
 *
 * Axes as in nabawi.js: east is +x, south is +z. Distances are pulled in a long way so it all fits
 * round the box. Colours follow the 2D Madinah scene's.
 */

const C = {
  marble: '#ebe9e5', marble2: '#e2dfda', tileLine: '#cbc8c4', granite: '#5a5560', street: '#a9a29a',
  wall: '#f0e5cf', wallShade: '#d9c8aa', parapet: '#e2d3b6', arch: '#6f5d4b', archWarm: '#ffc07a', roof: '#f2ebe0', roofLine: '#e4dacb',
  sHi: '#f2f5f9', sLit: '#d9dfe8', sShade: '#a9b2c2',
  minLit: '#f7f1e3', minShade: '#d4c8b3', minBalcony: '#e4d8c2', gold: '#e2b24a', lamp: '#ffd27a',
  umb: '#fbf7f0', umbSeam: '#e6d6c4', umbColumn: '#ece6dc',
  hotel: ['#e3d9cb', '#d2c6b5', '#c3b6a4', '#e8dccb', '#d8cbb6'], glass: '#a9a2b8', hotelWin: '#ffcf8a', hotelRoof: '#bfb2a0',
  uhud: '#cfa8a6', uhudShade: '#c29c9e', uhudRock: '#d8b4ae', hill: '#c4a8a8', hillShade: '#b49a9c',
}

const INNER = 36
/** The whole mosque on the plan: the old mosque is its south-east part, inside the box. */
const MOSQUE = { x0: -84, x1: 5, z0: -96, z1: 3, top: 9 }
/** The plazas round the mosque; the hotels begin past them. */
const PLAZA = { x0: -110, x1: 56, z0: -122, z1: 54 }
const CITY = 118
const FAR_BLOCK = 3
const inMosque = (x, z) => x >= MOSQUE.x0 && x <= MOSQUE.x1 && z >= MOSQUE.z0 && z <= MOSQUE.z1
const inBoxArea = (x, z) => Math.abs(x) <= INNER + 1 && Math.abs(z) <= INNER + 1
const onPlaza = (x, z) => x >= PLAZA.x0 && x <= PLAZA.x1 && z >= PLAZA.z0 && z <= PLAZA.z1

export function buildMadinah() {
  const w = new VoxelWorld()
  mosque(w)
  minarets(w)
  umbrellas(w)
  hotels(w)
  const root = w.build()
  const far = new VoxelWorld()
  hills(far)
  const farRoot = far.build()

  const land = ground(CITY + 4, (x, z) => {
    if (squircle(x, z, 3) > CITY + 2) return null
    if (onPlaza(x, z)) {
      const i = ((x % 12) + 12) % 12, k = ((z % 12) + 12) % 12
      if (i === 0 || k === 0) return C.tileLine
      if ((i === 6 && Math.abs(k - 6) <= 2) || (k === 6 && Math.abs(i - 6) <= 2)) return C.granite
      return hash(x, z) < 0.3 ? C.marble2 : C.marble
    }
    return x % 9 === 0 || z % 9 === 0 ? C.street : hash(x, z) < 0.3 ? C.marble2 : C.tileLine
  })
  // The mosque's flat roof, one picture too, at the height of its walls' tops
  const roof = ground(CITY + 4, (x, z) => (standing(x, z) ? (x % 6 === 0 || z % 6 === 0 ? C.roofLine : C.roof) : null), MOSQUE.top + 0.5)
  return makeBackdrop({ worlds: [[root, 1], [farRoot, FAR_BLOCK]], grounds: [land, roof] })
}

const mass = (w, x0, x1, z0, z1, top, color) => massOf(w, x0, x1, z0, z1, top, color, 'madinah')
const B = 'madinah'

// ------------------------------------------------------------------ the mosque

/** The expansions round the old mosque: cream fronts with arched windows, domes in rows on the roof. */
/** Where the mosque stands outside the box. */
const standing = (x, z) => inMosque(x, z) && !inBoxArea(x, z)

function mosque(w) {
  const { x0, x1, z0, z1, top } = MOSQUE
  // Only the walls round its edge are blocks; its roof is a flat picture (buildMadinah)
  const edge = (x, z) => standing(x, z) && !(standing(x + 1, z) && standing(x - 1, z) && standing(x, z + 1) && standing(x, z - 1))
  mass(w, x0 - 1, x1 + 1, z0 - 1, z1 + 1, (x, z) => (edge(x, z) ? top : -1), (x, y, z, t) => {
    if (y === t) return C.parapet
    const along = x === x1 || (x > x1 - 1) ? z : x
    const k = ((along % 4) + 4) % 4
    if (k >= 1 && k <= 2 && y >= 2 && y <= 5) return y === 5 ? C.arch : C.archWarm
    if (y === 7) return C.wallShade
    return C.wall
  })
  // The parapet, and the rows of domes on the roof (the big sliding domes of the expansion)
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++) {
      if (!inMosque(x, z) || inBoxArea(x, z)) continue
      if ((x === x1 || z === z1) && (x + z) % 2 === 0) w.set(x, top + 1, z, C.parapet, B)
      const i = ((x % 9) + 9) % 9, k = ((z % 9) + 9) % 9
      if (i >= 3 && i <= 5 && k >= 3 && k <= 5) w.set(x, top + 1, z, i + k > 8 ? C.sHi : i + k < 8 ? C.sShade : C.sLit, B)
      if (i === 4 && k === 4) w.set(x, top + 2, z, C.sLit, B)
    }
}

/** The tall minarets round the mosque, their balconies and tops lit. */
function minarets(w) {
  for (const [x, z, top] of [[-50, 6, 50], [-84, 6, 50], [8, -52, 48], [8, -92, 50], [-84, -96, 52], [-44, -96, 48], [-84, -50, 48]]) {
    w.fill(x - 2, x + 2, 0, 12, z - 2, z + 2, (xx, y) => (y === 12 ? C.minBalcony : y % 6 === 0 ? C.minShade : C.minLit), B)
    for (let y = 13; y <= top - 6; y++) {
      w.set(x, y, z, C.minLit, B)
      for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) w.set(x + dx, y, z + dz, y % 7 === 0 ? C.minShade : C.minLit, B)
    }
    for (const by of [26, 38, top - 6])
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (Math.abs(dx) + Math.abs(dz) <= 3) w.set(x + dx, by, z + dz, Math.abs(dx) + Math.abs(dz) === 3 ? C.lamp : C.minBalcony, B)
    for (let y = top - 5; y <= top - 1; y++) w.set(x, y, z, y === top - 4 ? C.lamp : C.minLit, B)
    w.set(x, top, z, C.gold, B)
    w.set(x, top + 1, z, C.gold, B)
  }
}

/** Rows of the great umbrellas on the plazas south and east, open. */
function umbrellas(w) {
  for (let x = -96; x <= 72; x += 12)
    for (let z = -108; z <= 72; z += 12) {
      if (inMosque(x, z) || (Math.abs(x) <= INNER + 7 && Math.abs(z) <= INNER + 7)) continue // clear of the box
      if (x < MOSQUE.x1 + 6 && z < MOSQUE.z1 + 6) continue // behind the mosque, out of sight
      if (!onPlaza(x - 6, z - 6) || !onPlaza(x + 6, z + 6) || squircle(x, z, 3) > CITY - 6) continue
      for (let y = 0; y <= 7; y++) w.set(x, y, z, C.umbColumn, B)
      for (let dx = -5; dx <= 5; dx++)
        for (let dz = -5; dz <= 5; dz++) {
          if (inMosque(x + dx, z + dz)) continue
          w.set(x + dx, Math.max(Math.abs(dx), Math.abs(dz)) >= 3 ? 9 : 8, z + dz, Math.abs(dx) === Math.abs(dz) ? C.umbSeam : C.umb, B)
        }
    }
}

// ------------------------------------------------------------------ the hotels

/** Towers round the plazas: cream and sand, rows of windows lit for the evening, lower at the front. */
function hotels(w) {
  const lot = 10
  const height = (x, z) => {
    if (onPlaza(x, z) || squircle(x, z, 3) > CITY - 2) return -1
    if (x + z > 100) return -1 // the front, faded out anyway
    const lx = Math.floor(x / lot), lz = Math.floor(z / lot)
    const i = ((x % lot) + lot) % lot, k = ((z % lot) + lot) % lot
    if (i <= 1 || k <= 1) return -1 // the streets
    if (hash(lx, lz) < 0.25) return -1 // a gap between towers
    const front = Math.max(0, (x + z) / 90)
    return Math.max(3, Math.round((10 + hash(lz, lx) * 22) * (1 - front * 0.7)))
  }
  mass(w, -CITY, CITY, -CITY, CITY, height, (x, y, z, t) => {
    const lx = Math.floor(x / lot), lz = Math.floor(z / lot)
    if (y === t) return C.hotelRoof
    const glassy = hash(lx + 7, lz) < 0.25
    if (y > 1 && y % 2 === 0 && (x + z) % 2 === 0) return hash(x + y, z) < 0.55 ? C.hotelWin : C.glass
    return glassy ? C.glass : C.hotel[Math.floor(hash(lx + 3, lz) * C.hotel.length)]
  })
}

// ------------------------------------------------------------------ Uhud and the hills

/** Mount Uhud, a long red-brown ridge to the north, and pale hills round the back, in big blocks. */
function hills(w) {
  const B3 = FAR_BLOCK, n = Math.ceil(160 / B3)
  const onUhud = (x, z) => z <= -130 && z >= -156 && x >= -100 && x <= 40
  const height = (i, k) => {
    const x = i * B3, z = k * B3
    const ridge = Math.sin(x * 0.07 + 0.5) * Math.cos(z * 0.09) + 0.6 * Math.sin((x + z) * 0.05)
    if (onUhud(x, z)) {
      const mid = 1 - Math.abs(z + 143) / 13 // highest along the ridge's middle
      return Math.max(0, Math.round((1 + mid * 5 + ridge * 1.5) / B3))
    }
    const d = Math.hypot(x, z)
    if (d < 124 || d > 156 || x + z > -90 || Math.abs(x - z) > 140) return -1
    return Math.max(0, Math.round((2 + (d - 124) * 0.08 + ridge * 2) / B3))
  }
  mass(w, -n, n, -n, n, height, (i, y, k, t) => {
    if (onUhud(i * B3, k * B3)) return y === t ? (hash(i, k) < 0.3 ? C.uhudRock : C.uhud) : C.uhudShade
    return y === t ? C.hill : C.hillShade
  })
}
