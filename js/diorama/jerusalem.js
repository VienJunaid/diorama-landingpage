import { hash } from '../engine/scene/pixels.js'
import { VoxelWorld } from './voxels.js'
import { ground, makeBackdrop, mass as massOf, squircle } from './backdrop.js'

/*
 * Jerusalem round the Al-Aqsa diorama, as a backdrop outside the glass box (backdrop.js), in the
 * blue light before sunrise. From the courtyard outward:
 *
 * - the rest of the compound: its paving and patches of earth with olive trees and cypresses, level
 *   with the diorama's floor;
 * - the compound's walls: the arcades (riwaq) along the west wall with small domes on their roof,
 *   the plain crenellated south and east walls, the Golden Gate's two domes on the east wall, and
 *   the minarets at the corners, their lanterns lit;
 * - the Old City's stone houses round the west and north, flat roofs with small domes, a few larger
 *   domes and minarets, lower toward the front;
 * - east, across the valley with its olive groves, the Mount of Olives rising in big pale blocks;
 * - far behind, the hills round the city, pale with distance.
 *
 * Axes as in aqsa.js: north is +x, east is +z. Distances are pulled in a long way so it all fits
 * round the box. Colours follow the 2D Al-Aqsa dawn scene's.
 */

const C = {
  pave: '#d9cab0', pave2: '#e2d4bb', paveLine: '#c2b192', earth: '#a99272', earth2: '#b39d7c',
  street: '#b8a88e', valley: '#bcae90', valley2: '#c6b89a', valleyTree: '#8a9468',
  stone: '#e8d6b8', stoneLit: '#f3e4c8', stoneShade: '#cdb594', stoneDark: '#a88f70', open: '#4a3a36', win: '#4a3a3a',
  house: ['#eadcc2', '#e2d0b2', '#f0e4cc', '#dccaaa', '#e8d8bc', '#d8c6a6'],
  roof: '#d6c6a8', roofShade: '#c2b090', domeWhite: '#f2ece0', domeShade: '#d8d0c0',
  lead: '#b9c1cf', leadHi: '#e6eaf2', leadMid: '#8b94a8', gold: '#ffd44a', lamp: '#ffd88a',
  olive: '#7d8a5a', oliveLit: '#98a46c', cypress: '#2c4a34', cypressLit: '#3c5e40', trunk: '#5a4636',
  hill: '#c4b2c2', hillShade: '#b6a4b8', hillFar: '#cdbfcd', hillFarShade: '#c0b2c4',
  mount: '#a8a48e', mountShade: '#96927e', mountTree: '#7d8a6a', mountHouse: '#ddd0bc',
}

/** The compound's walls: south and west, north and east. */
const WALL = { x0: -40, x1: 66, z0: -44, z1: 52 }
const CITY = 104 // the city and the ground end here
const FAR_BLOCK = 3 // the hills' blocks, in voxels
const GOLDEN = { x: 18, z: WALL.z1 } // the Golden Gate on the east wall
const inCompound = (x, z) => x > WALL.x0 && x < WALL.x1 && z > WALL.z0 && z < WALL.z1
const INNER = 36

export function buildJerusalem() {
  const w = new VoxelWorld()
  compound(w)
  walls(w)
  city(w)
  const root = w.build()
  const far = new VoxelWorld()
  hills(far)
  const farRoot = far.build()

  const land = ground(CITY + 4, (x, z) => {
    if (squircle(x, z, 2.5) > CITY + 2) return null
    if (inCompound(x, z)) {
      if (grove(x, z)) return hash(x, z) < 0.35 ? C.earth2 : C.earth
      return x % 6 === 0 || z % 6 === 0 ? C.paveLine : hash(x, z) < 0.3 ? C.pave2 : C.pave
    }
    if (z > WALL.z1 + 2) return hash(x, z) < 0.12 ? C.valleyTree : hash(x >> 1, z) < 0.35 ? C.valley2 : C.valley // the valley to the east, olive trees dotted over it
    return hash(x, z) < 0.3 ? C.pave2 : C.street
  })
  return makeBackdrop({ worlds: [[root, 1], [farRoot, FAR_BLOCK]], grounds: [land] })
}

const mass = (w, x0, x1, z0, z1, top, color) => massOf(w, x0, x1, z0, z1, top, color, 'jerusalem')
const J = 'jerusalem'

// ------------------------------------------------------------------ the compound

/** Patches of earth with olive trees, in the compound outside the box. */
const grove = (x, z) => !(Math.abs(x) <= INNER + 1 && Math.abs(z) <= INNER + 1) && hash(x >> 3, z >> 3) < 0.45

function compound(w) {
  for (let i = 0; i < 70; i++) {
    const x = WALL.x0 + 3 + Math.floor(hash(i, 1) * (WALL.x1 - WALL.x0 - 6)), z = WALL.z0 + 6 + Math.floor(hash(i, 2) * (WALL.z1 - WALL.z0 - 9))
    if (Math.abs(x) <= INNER + 2 && Math.abs(z) <= INNER + 2) continue
    if (!grove(x, z)) continue
    if (hash(i, 3) < 0.3) cypress(w, x, z, 7 + Math.floor(hash(i, 4) * 4))
    else olive(w, x, z)
  }
}

function olive(w, x, z) {
  w.fill(x, x, 0, 1, z, z, C.trunk, J)
  w.fill(x - 1, x + 1, 2, 3, z - 1, z + 1, (xx, y, zz) => (y === 2 && Math.abs(xx - x) + Math.abs(zz - z) === 2 ? null : y === 3 || xx + zz > x + z ? C.oliveLit : C.olive), J)
}

function cypress(w, x, z, h) {
  for (let y = 0; y < h; y++) {
    w.set(x, y, z, y % 3 === 0 ? C.cypressLit : C.cypress, J)
    if (y > 1 && y < h - 2) {
      w.set(x + 1, y, z, C.cypress, J)
      w.set(x, y, z + 1, C.cypressLit, J)
    }
  }
}

// ------------------------------------------------------------------ the walls, gates and minarets

function walls(w) {
  const { x0, x1, z0, z1 } = WALL
  const top = 6
  // The plain walls, south, north and east, in courses, crenellated
  const course = (x, y, z) => (y === top ? C.stoneShade : (x + z + y) % 5 === 0 ? C.stoneShade : y < 2 ? C.stoneDark : C.stone)
  for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) for (let y = 0; y <= top + 1; y++) if (y <= top || z % 2) w.set(x, y, z, course(x, y, z), J)
  for (let x = x0; x <= x1; x++) for (let y = 0; y <= top + 1; y++) if (y <= top || x % 2) w.set(x, y, z1, course(x, y, z1), J)
  // The west wall's arcades, facing into the compound, with a small dome over every fourth bay
  for (let x = x0 + 1; x < x1; x++)
    for (let z = z0; z <= z0 + 3; z++)
      for (let y = 0; y <= top; y++) {
        const front = z === z0 + 3, k = ((x % 3) + 3) % 3
        if (!front && z !== z0 && y < top) continue
        let c = z === z0 ? course(x, y, z) : y === top ? C.stoneShade : C.stone
        if (front && y < top) c = k === 0 ? C.stoneLit : y <= 3 ? C.open : y === 4 ? C.stoneLit : C.stone
        w.set(x, y, z, c, J)
      }
  for (let x = x0 + 4; x < x1 - 2; x += 12)
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) w.set(x + dx, top + 1, z0 + 2 + dz, dx + dz > 0 ? C.domeWhite : C.domeShade, J)
  // The Golden Gate: a gatehouse on the east wall under two domes, its arches walled up
  const { x: gx, z: gz } = GOLDEN
  w.fill(gx - 6, gx + 6, 0, top + 2, gz, gz + 3, (x, y, z) => {
    if (y === top + 2) return C.stoneShade
    const arch = z === gz + 3 && y >= 2 && y <= 5 && Math.abs(Math.abs(x - gx) - 3) <= 1
    return arch ? (y === 5 ? C.stoneLit : C.stoneShade) : (x + y) % 4 === 0 ? C.stoneShade : C.stone
  }, J)
  for (const cx of [gx - 3, gx + 3]) domeAt(w, cx, gz + 1.5, top + 3, 2.6, 2, C.lead, C.leadMid)
  // Minarets at the north corners, their lanterns lit
  minaret(w, x1 - 2, z0 + 2, 32) // al-Ghawanima, north-west
  minaret(w, x1 - 2, z1 - 2, 28) // Bab al-Asbat, north-east
}

function domeAt(w, cx, cz, base, r, h, lit, shade) {
  for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
    for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
      const d = Math.hypot(x - cx, z - cz)
      if (d > r) continue
      const top = base + Math.round(h * Math.sqrt(1 - (d / r) ** 2))
      for (let y = Math.max(base, top - 1); y <= top; y++) w.set(x, y, z, (x - cx) + (z - cz) > 0 ? lit : shade, J)
    }
}

function minaret(w, x, z, top) {
  w.fill(x - 1, x + 1, 0, top - 9, z - 1, z + 1, (xx, y) => (y % 5 === 0 ? C.stoneShade : y % 5 === 3 && xx === x ? C.win : C.stone), J)
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) w.set(x + dx, top - 8, z + dz, C.stoneLit, J)
  for (let y = top - 7; y <= top - 3; y++) w.set(x, y, z, C.stone, J)
  w.set(x + 1, top - 4, z, C.lamp, J, true)
  w.set(x, top - 4, z + 1, C.lamp, J, true)
  w.set(x, top - 2, z, C.lead, J)
  for (let y = top - 1; y <= top; y++) w.set(x, y, z, C.gold, J)
}

// ------------------------------------------------------------------ the Old City

/**
 * Stone houses in lots, two to five storeys with flat roofs and small domes on some, lanes between,
 * round the compound's west, north and south. Lower toward the front so the diorama stays in view.
 */
function city(w) {
  const lot = 6
  const height = (x, z) => {
    const d = squircle(x, z, 2.5)
    if (d > CITY - 2 || x <= -CITY || (x >= WALL.x0 - 2 && x <= WALL.x1 + 2 && z >= WALL.z0 - 2 && z <= WALL.z1 + 2)) return -1
    if (z > WALL.z1 + 2) return -1 // the valley to the east
    const lx = Math.floor(x / lot), lz = Math.floor(z / lot)
    if (((x % lot) + lot) % lot === 0 || ((z % lot) + lot) % lot === 0) return -1 // the lanes
    if (hash(lx, lz) < 0.1) return -1 // a courtyard
    const front = Math.max(0, (x + z) / 80) // lower toward the front
    const south = x < WALL.x0 ? 0.6 : 1 // lower down the slope to the south
    return Math.max(1, Math.round((3 + hash(lz, lx) * 5) * (1 - front * 0.6) * south))
  }
  mass(w, -CITY, CITY, -CITY, CITY, height, (x, y, z, t) => {
    const lx = Math.floor(x / lot), lz = Math.floor(z / lot)
    if (y === t) return (x + z) % 5 === 0 ? C.roofShade : C.roof
    if (y > 0 && y % 3 === 1 && (x + z) % 3 === 0) return C.win
    return C.house[Math.floor(hash(lx + 3, lz) * C.house.length)]
  })
  // Small white domes on some roofs
  for (let lx = -17; lx <= 17; lx++)
    for (let lz = -17; lz <= 17; lz++) {
      if (hash(lx + 11, lz + 7) > 0.12) continue
      const x = lx * lot + 3, z = lz * lot + 3, t = height(x, z)
      if (t < 2) continue
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (height(x + dx, z + dz) === t) w.set(x + dx, t + 1, z + dz, dx + dz > 0 ? C.domeWhite : C.domeShade, J)
      w.set(x, t + 2, z, C.domeWhite, J)
    }
  // A few larger grey domes and minarets above the roofs, west and north
  for (const [x, z, r] of [[-12, -78, 5], [30, -70, 4], [84, -20, 4]]) {
    w.fill(x - r, x + r, 0, 8, z - r, z + r, (xx, y, zz) => ((xx + zz + y) % 6 === 0 ? C.stoneShade : C.stone), J)
    domeAt(w, x, z, 9, r, r - 1, C.lead, C.leadMid)
  }
  for (const [x, z, h] of [[2, -64, 24], [46, -84, 22], [-30, -60, 20], [80, 8, 18]]) minaret(w, x, z, h)
}

// ------------------------------------------------------------------ the hills

/**
 * Big pale blocks: the Mount of Olives rising east across the valley, with olive trees and a few
 * houses on its slope, and the hills round the city behind, paler with distance.
 */
const onMount = (x, z) => z >= 70 && z <= 118 && x >= -50 && x <= 80

function hills(w) {
  const B = FAR_BLOCK, n = Math.ceil(150 / B)
  const height = (i, k) => {
    const x = i * B, z = k * B
    const ridge = Math.sin(x * 0.05 + 0.7) * Math.cos(z * 0.06) + 0.5 * Math.sin((x - z) * 0.04)
    if (onMount(x, z)) {
      // The Mount of Olives: rising from the valley to a long ridge
      const rise = Math.min(1, (z - 70) / 40)
      return Math.max(0, Math.round((1 + rise * 6 + ridge * 1.5) / B))
    }
    const d = Math.hypot(x, z)
    if (d < 116 || d > 146 || x + z > -80 || Math.abs(x - z) > 130) return -1
    return Math.max(0, Math.round((2 + (d - 116) * 0.08 + ridge * 2) / B))
  }
  mass(w, -n, n, -n, n, height, (i, y, k, t) => {
    const x = i * B, z = k * B
    if (onMount(x, z)) {
      if (y === t) return hash(i, k) < 0.18 ? C.mountHouse : hash(k, i) < 0.4 ? C.mountTree : C.mount
      return C.mountShade
    }
    if (y === t) return Math.hypot(x, z) > 132 ? C.hillFar : C.hill
    return Math.hypot(x, z) > 132 ? C.hillFarShade : C.hillShade
  })
}
