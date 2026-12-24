import { hash } from '../engine/scene/pixels.js'
import { VoxelWorld } from './voxels.js'
import { ground, makeBackdrop, mass as massOf, squircle } from './backdrop.js'

/*
 * Istanbul round the Hagia Sophia diorama, as a backdrop outside the glass box (backdrop.js), in
 * the Asr light. From the garden outward:
 *
 * - Sultanahmet's paving and its park, level with the diorama's floor;
 * - the Blue Mosque across the park to the south (front left), its domes cascading down from the
 *   great one, and its six minarets;
 * - the walls and towers of Topkapı Palace behind (north-east), with the Tower of Justice and its
 *   pointed lead roof, among dark cypresses;
 * - the old city's houses with their terracotta roofs round the rest, past a street round the
 *   square, lower toward the front;
 * - the Bosphorus beyond, and the far shore in big pale blocks, with the Galata Tower across the
 *   water to the north.
 *
 * Distances are pulled in a long way so it all fits round the box. Colours follow the 2D scene's.
 */

const C = {
  pave: '#a7a9b2', pave2: '#b4b5bc', paveLine: '#8f929c', road: '#8a8c96', grass: '#6b9050', grass2: '#7a9c5a', path: '#d2b8a2',
  stone: '#d9d0c2', stoneShade: '#bfb4a4', stoneDark: '#9a907e', win: '#3a3036',
  leadHi: '#b7c6d4', lead: '#8599ad', leadShade: '#627589', gold: '#e6b85a',
  minWhite: '#efe6d6', minShade: '#cfc4b0', band: '#f6ecdc',
  roof: '#b8604a', roof2: '#a4523e', roofShade: '#8e4636',
  house: ['#efd9bc', '#e8c9a8', '#f1e3cc', '#e4b89c', '#d9c4a8', '#f0d0b8'],
  trunk: '#5a4030', cypress: '#2c4a34', cypressLit: '#3c5e40', tree: '#3d6644', treeLit: '#527a4e',
  palace: '#e4d6c0', palaceShade: '#c8b8a0',
  water: '#6f98b4', water2: '#7ea6c0', waterLit: '#f6d3a6',
  shore: '#b9a9b4', shoreShade: '#a898a6', shoreFar: '#c3bccb', shoreHouse: '#d8c8c0',
}

const INNER = 36 // the diorama's floor runs to here
const CITY = 104 // the land ends here; the water begins
const WATER = 142
const FAR_BLOCK = 3 // the far shore's blocks, in voxels
const BLUE = { x: -50, z: 50 } // the Blue Mosque's centre
const TOPKAPI = { x: -70, z: -60 }

/** Where the city keeps clear: the Blue Mosque and its court, the park, the front. */
const inPark = (x, z) => z > 38 && z < 52 && x > -36 && x < 8
const keepClear = (x, z) => (Math.abs(x - BLUE.x) <= 14 && Math.abs(z - BLUE.z) <= 14) || (x > BLUE.x + 10 && x <= BLUE.x + 30 && Math.abs(z - BLUE.z) <= 14) || inPark(x, z)

export function buildIstanbul() {
  const w = new VoxelWorld()
  blueMosque(w)
  topkapi(w)
  city(w)
  const root = w.build()
  const far = new VoxelWorld()
  farShore(far)
  const farRoot = far.build()

  const land = ground(CITY + 4, (x, z) => {
    const d = squircle(x, z, 2.5)
    if (d > CITY + 2) return null
    if (Math.abs(x) <= INNER && Math.abs(z) <= INNER) return C.pave
    if (inPark(x, z)) return (x + z) % 9 === 0 ? C.path : hash(x, z) < 0.3 ? C.grass2 : C.grass // the park
    if (Math.max(Math.abs(x), Math.abs(z)) <= INNER + 7) return C.road // the street round the square
    return x % 6 === 0 || z % 6 === 0 ? C.paveLine : hash(x, z) < 0.3 ? C.pave2 : C.pave
  })
  const sea = ground(WATER, (x, z) => {
    const d = squircle(x, z, 2.5)
    if (d <= CITY + 1 || Math.hypot(x, z) > WATER) return null
    // Ripples, and a path of light toward the low sun in the west
    const glint = x > 40 && Math.abs(z + x * 0.1) < 30 && hash(x >> 1, z) < 0.18
    return glint ? C.waterLit : hash(x >> 2, z) < 0.35 ? C.water2 : C.water
  }, -0.8)
  return makeBackdrop({ worlds: [[root, 1], [farRoot, FAR_BLOCK]], grounds: [land, sea] })
}

const mass = (w, x0, x1, z0, z1, top, color) => massOf(w, x0, x1, z0, z1, top, color, 'istanbul')

// ------------------------------------------------------------------ the Blue Mosque

/** A lead dome of radius r on baseY, h high. */
function dome(w, cx, cz, baseY, r, h) {
  for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
    for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
      const d = Math.hypot(x - cx, z - cz)
      if (d > r) continue
      const top = baseY + Math.round(h * Math.sqrt(1 - (d / r) ** 2))
      for (let y = Math.max(baseY, top - 1); y <= top; y++) w.set(x, y, z, d < r * 0.3 ? C.leadHi : (x - cx) + (z - cz) > 0 ? C.lead : C.leadShade, 'istanbul')
    }
}

function minaret(w, x, z, top, balconies) {
  const I = 'istanbul'
  w.fill(x - 1, x + 1, 0, 6, z - 1, z + 1, C.minShade, I)
  for (let y = 7; y < top - 4; y++) w.set(x, y, z, y % 5 === 0 ? C.minShade : C.minWhite, I)
  for (const by of balconies) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.set(x + dx, by, z + dz, C.band, I)
  for (let y = top - 4; y < top; y++) w.set(x, y, z, C.lead, I) // the tall pencil cone
  w.set(x, top, z, C.gold, I)
}

/**
 * The Blue Mosque: a square prayer hall of grey stone under the great dome, four half-domes and
 * the small domes at the corners stepping down; its arcaded court to the west; six minarets, four
 * at the hall's corners and two at the court's far corners.
 */
function blueMosque(w) {
  const I = 'istanbul', { x: cx, z: cz } = BLUE, h = 10 // the hall's half-width
  for (let x = cx - h; x <= cx + h; x++)
    for (let z = cz - h; z <= cz + h; z++) {
      const edge = Math.abs(x - cx) === h || Math.abs(z - cz) === h
      for (let y = edge ? 0 : 9; y <= 9; y++) {
        const win = edge && (y === 3 || y === 6) && (x + z) % 3 === 0
        w.set(x, y, z, y === 9 ? C.stoneShade : win ? C.win : (x + z + y) % 6 === 0 ? C.stoneShade : C.stone, I)
      }
    }
  // Small domes at the corners, half-domes on the four sides, the great dome on its drum
  for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) dome(w, cx + dx, cz + dz, 10, 3, 2)
  for (const [dx, dz] of [[-6, 0], [6, 0], [0, -6], [0, 6]]) dome(w, cx + dx, cz + dz, 10, 4.5, 4)
  for (let x = cx - 6; x <= cx + 6; x++)
    for (let z = cz - 6; z <= cz + 6; z++) {
      const d = Math.hypot(x - cx, z - cz)
      if (d <= 6) for (let y = 12; y <= 14; y++) w.set(x, y, z, d > 5 ? ((Math.round(Math.atan2(z - cz, x - cx) * 5) % 2) ? C.win : C.stone) : C.stoneShade, I)
    }
  dome(w, cx, cz, 15, 6, 5)
  w.fill(cx, cx, 21, 22, cz, cz, C.gold, I)
  // The court to the west (+x): an arcade round an open yard with a small fountain dome
  const x0 = cx + h + 1, x1 = cx + h + 16
  for (let x = x0; x <= x1; x++)
    for (let z = cz - h; z <= cz + h; z++) {
      const edge = x === x1 || Math.abs(z - cz) === h
      if (!edge) continue
      for (let y = 0; y <= 4; y++) w.set(x, y, z, y === 4 ? C.stoneShade : y <= 2 && (x + z) % 2 ? C.win : C.stone, I)
      if ((x + z) % 3 === 0) dome(w, x, z, 5, 1.2, 1)
    }
  dome(w, (x0 + x1) / 2, cz, 0, 2.5, 3)
  // The six minarets
  for (const [x, z] of [[cx - h, cz - h], [cx + h, cz - h], [cx - h, cz + h], [cx + h, cz + h]]) minaret(w, x, z, 34, [20, 27, 31])
  for (const z of [cz - h, cz + h]) minaret(w, x1, z, 28, [18, 24])
}

// ------------------------------------------------------------------ Topkapı

/** The palace's outer wall with square towers, the Tower of Justice, and cypresses. */
function topkapi(w) {
  const I = 'istanbul', { x: tx, z: tz } = TOPKAPI
  // A long wall running round the back, with a tower every so often
  for (let i = 0; i <= 80; i++) {
    const a = (200 + i * 0.9) * (Math.PI / 180), r = 82
    const x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r)
    const tower = i % 10 === 0
    const top = tower ? 9 : 6
    for (let y = 0; y <= top; y++) w.set(x, y, z, y === top ? C.palaceShade : C.palace, I)
    if (tower) w.fill(x - 1, x + 1, 0, top, z - 1, z + 1, (xx, y) => (y === top ? C.roof : y >= top - 2 && (xx + y) % 2 ? C.win : C.palace), I)
    if (i % 2 === 0) w.set(x, top + 1, z, C.palace, I) // the battlements
  }
  // The palace's low buildings with lead roofs, behind the wall
  mass(w, tx - 12, tx + 10, tz - 10, tz + 10, (x, z) => ((x - tx) % 7 === 0 || (z - tz) % 6 === 0 ? -1 : 5 + ((x >> 2) + (z >> 2)) % 2), (x, y, z, t) => (y === t ? C.lead : y === 2 && x % 2 ? C.win : C.palace))
  // The Tower of Justice: a tall square tower with windows near the top and a pointed lead roof
  const jx = tx + 4, jz = tz + 12
  w.fill(jx - 2, jx + 2, 0, 20, jz - 2, jz + 2, (x, y, z) => (y >= 15 && y <= 17 && (x + z) % 2 === 0 ? C.win : y === 18 ? C.palaceShade : C.palace), I)
  for (let k = 0; k <= 4; k++) w.fill(jx - 2 + Math.ceil(k / 2), jx + 2 - Math.ceil(k / 2), 21 + k, 21 + k, jz - 2 + Math.ceil(k / 2), jz + 2 - Math.ceil(k / 2), C.lead, I)
  w.set(jx, 26, jz, C.gold, I)
  // Cypresses, tall and dark, round the palace
  for (let i = 0; i < 26; i++) {
    const x = tx - 24 + Math.floor(hash(i, 1) * 50), z = tz - 22 + Math.floor(hash(i, 2) * 44)
    if (squircle(x, z, 2.5) > CITY - 3) continue
    cypress(w, x, z, 7 + Math.floor(hash(i, 3) * 5))
  }
}

function cypress(w, x, z, h) {
  for (let y = 0; y < h; y++) {
    const c = y % 3 === 0 ? C.cypressLit : C.cypress
    w.set(x, y, z, c, 'istanbul')
    if (y > 1 && y < h - 2) {
      w.set(x + 1, y, z, C.cypress, 'istanbul')
      w.set(x, y, z + 1, C.cypressLit, 'istanbul')
    }
  }
}

// ------------------------------------------------------------------ the old city

/**
 * Houses in lots, two to four storeys of pale plaster with dark windows and terracotta roofs,
 * streets between, the odd plane tree. Low at the front so the diorama stays in view.
 */
function city(w) {
  const lot = 7
  const height = (x, z) => {
    const d = squircle(x, z, 2.5)
    if (Math.max(Math.abs(x), Math.abs(z)) <= INNER + 7 || d > CITY - 2 || keepClear(x, z)) return -1
    if (squircle(x - TOPKAPI.x, z - TOPKAPI.z, 2) < 30) return -1
    const lx = Math.floor(x / lot), lz = Math.floor(z / lot)
    if (((x % lot) + lot) % lot === 0 || ((z % lot) + lot) % lot === 0) return -1 // the streets
    if (hash(lx, lz) < 0.12) return -1 // a yard or a square
    const front = Math.max(0, (x + z) / 70) // lower toward the front
    return Math.max(2, Math.round((3 + hash(lz, lx) * 6) * (1 - front * 0.6)))
  }
  mass(w, -CITY, CITY, -CITY, CITY, height, (x, y, z, t) => {
    const lx = Math.floor(x / lot), lz = Math.floor(z / lot)
    if (y === t) return (x + z) % 4 === 0 ? C.roofShade : hash(lx, lz + 5) < 0.5 ? C.roof : C.roof2 // the tiles
    if (y > 0 && y % 3 === 1 && (x + z) % 2 === 0) return C.win
    return C.house[Math.floor(hash(lx + 3, lz) * C.house.length)]
  })
  // Plane trees in the yards and along the park
  for (let i = 0; i < 40; i++) {
    const a = hash(i, 9) * Math.PI * 2, r = INNER + 8 + hash(i, 10) * 50
    const x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r)
    if (keepClear(x, z) && !inPark(x, z)) continue
    w.fill(x, x, 0, 2, z, z, C.trunk, 'istanbul')
    w.fill(x - 1, x + 1, 3, 4, z - 1, z + 1, (xx, y, zz) => (y === 4 || xx + zz > x + z ? C.treeLit : C.tree), 'istanbul')
  }
}

// ------------------------------------------------------------------ the far shore

/** The far shore round the back, pale with distance, in big blocks; the Galata Tower to the north. */
function farShore(w) {
  const B = FAR_BLOCK, r0 = 124, r1 = 140
  const height = (i, k) => {
    const x = i * B, z = k * B, d = Math.hypot(x, z)
    if (d < r0 || d > r1 || x + z > -40) return -1
    const ridge = Math.sin(x * 0.05 + 0.7) * Math.cos(z * 0.06) + 0.5 * Math.sin((x - z) * 0.04)
    return Math.max(0, Math.round((1.5 + ridge * 1.5) / B))
  }
  const n = Math.ceil(r1 / B)
  mass(w, -n, n, -n, n, height, (i, y, k, t) => {
    if (y === t) return hash(i, k) < 0.25 ? C.shoreHouse : Math.hypot(i, k) * B > 132 ? C.shoreFar : C.shore
    return C.shoreShade
  })
  // The Galata Tower: a round stone tower with a pointed cap, on the north shore
  const gx = Math.round(14 / B), gz = Math.round(-130 / B)
  for (let y = 0; y <= 8; y++) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) w.set(gx + dx, y, gz + dz, y === 6 ? C.win : C.stone, 'istanbul')
  for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) w.set(gx + dx, 9, gz + dz, C.lead, 'istanbul')
  w.set(gx, 10, gz, C.leadShade, 'istanbul')
}
