import { hash } from '../engine/scene/pixels.js'
import { buildMadinah } from './madinah.js'
import { birds, crowd, walkersOn } from './people.js'

/*
 * The fifth diorama: Masjid an-Nabawi at Maghrib, just after sunset, seen from the plaza on the
 * south-east. Shown on the home page when its background is the Madinah Maghrib scene
 * (madinah-maghrib), in place of the Al-Farooq courtyard. It is a mosque: nothing here is a menu
 * object, and nothing is played for effect.
 *
 * The Green Dome over the Prophet's chamber ﷺ, on its green drum, with its finial and crescent;
 * the silver dome beside it; the old roof with its rows of small grey domes; the cream walls of the
 * south and east fronts with their arched windows lit from inside and the gates; the main minaret
 * at the south-east corner and the Bab al-Salam minaret on the south wall, their lights on. In
 * front: the white marble plaza with the great umbrellas, some still open and some folded for the
 * evening, lamp posts coming on, worshippers walking to Maghrib, the two of us among them in our
 * Saudi clothes, and pigeons.
 *
 * Colours follow the 2D Madinah scene (js/engine/scene/backgrounds/madinah.js). Faces are plain.
 *
 * Axes: x to the right, y up, z toward the viewer; the floor's surface is y = -1. East is +x, south
 * is +z (the qibla), so the camera looks from the south-east.
 */

const C = {
  wall: '#f0e5cf', wallLit: '#f8efdc', wallShade: '#d9c8aa', parapet: '#e2d3b6', arch: '#6f5d4b', archWarm: '#ffc07a', archGlow: '#ffd89a',
  brick: '#c9977a', door: '#8a6d58', brass: '#e2b24a',
  // The Green Dome
  dHi: '#86dca3', dLit: '#45b872', dMid: '#2f9e57', dShade: '#207a44', dDeep: '#155a32',
  // The silver dome and the roof domes
  sHi: '#f2f5f9', sLit: '#d9dfe8', sShade: '#a9b2c2', roof: '#e8dcc4', roofLine: '#d6c8ae',
  minLit: '#f7f1e3', minShade: '#d4c8b3', minBalcony: '#e4d8c2', gold: '#e2b24a', lamp: '#ffd27a',
  marble: '#ebe9e5', marble2: '#e2dfda', tileLine: '#cbc8c4', granite: '#5a5560', inlay: '#b5473c',
  umb: '#fffdf8', umbSeam: '#dccab4', umbRim: '#f0e2cc', umbBelly: '#a88e7a', shade: '#cdc6c0', shade2: '#c4bdb8', umbColumn: '#ece6dc', umbColumnShade: '#c8bfb2',
  post: '#86665a', postLit: '#d2a896',
}
/** Worshippers at Maghrib: white thobes and red or white shemaghs, black abayas, travellers' colours. */
const WORSHIPPER = {
  top: ['#f7f5ef', '#f2efe8', '#f7f5ef', '#141217', '#2a2730', '#e6e2d8', '#3a3f4f', '#5a4a3a', '#141217'],
  legs: ['#f7f5ef', '#e6e2d8', '#141217', '#2a2a35', '#3a3440'],
  skin: ['#e2b793', '#c99a74', '#a8785a', '#8a5c40', '#f0cba8'],
  scarf: ['#c8323a', '#f2ede4', '#141217', '#f2ede4', '#c8323a', '#2a2730'],
  scarfs: 0.7,
}
/** The two of us in the Saudi clothes of the 2D Madinah couple (vien-saudi, wife-saudi), faces plain. */
const US_SAUDI = {
  him: ['#f7f5ef', '#f7f5ef', '#f7f5ef', '#f2ede4', '#e2b793', '#c8323a'], // thobe, the shemagh over the shoulders, face, shemagh
  her: ['#141217', '#141217', '#2a2730', '#141217', '#e2b793', '#141217'], // abaya, black hijab, face
}

const N = 36 // the floor runs from -N to N on x and z
/** The old mosque, the Green Dome over its south-east part, the silver dome beside it. */
const OLD = { x0: -36, x1: 5, z0: -36, z1: 3, top: 9 }
const GREEN = { x: -4, z: -5 }
const SILVER = { x: -17, z: -5 }
const MAIN_MINARET = { x: 8, z: -12 }
const SALAM_MINARET = { x: -26, z: 6 }
/** The great umbrellas on the plaza: open, or folded up for the evening. */
const UMBRELLAS = [
  [16, 15, true], [28, 15, true], [16, 27, true], [28, 27, false], [28, 1, false], [20, -14, false], [30, -26, true],
  [4, 20, false], [-10, 24, true], [-24, 24, false],
]

export function buildNabawi(world) {
  floor(world)
  oldMosque(world)
  greenDome(world)
  silverDome(world)
  roofDomes(world)
  minaret(world, MAIN_MINARET.x, MAIN_MINARET.z, 42, [22, 30, 36], 'mainMinaret')
  minaret(world, SALAM_MINARET.x, SALAM_MINARET.z, 34, [20, 28], 'salamMinaret')
  for (const [x, z, open] of UMBRELLAS) umbrella(world, x, z, open)
  lamps(world)
  const people = walkers()
  const madinah = buildMadinah() // the rest of the mosque, the plazas, the city and Uhud, behind the glass
  return {
    extras: [people.mesh],
    backdrop: madinah.meshes,
    resize: madinah.resize,
    update: people.update,
  }
}

const inBox = (x, z, b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1

// ------------------------------------------------------------------ the plaza

/** White marble in big squares, each with a border and a granite star-and-band pattern at its middle. */
function floor(w) {
  for (let x = -N; x <= N; x++)
    for (let z = -N; z <= N; z++) {
      const i = ((x % 12) + 12) % 12, k = ((z % 12) + 12) % 12
      const under = UMBRELLAS.some(([ux, uz, open]) => open && Math.abs(x - ux) <= 5 && Math.abs(z - uz) <= 5) // in an umbrella's shade
      let c = under ? (hash(x, z) < 0.3 ? C.shade2 : C.shade) : hash(x, z) < 0.3 ? C.marble2 : C.marble
      if (i === 0 || k === 0) c = C.tileLine
      else if ((i === 6 && Math.abs(k - 6) <= 2) || (k === 6 && Math.abs(i - 6) <= 2)) c = C.granite
      else if (Math.abs(i - 6) === 1 && Math.abs(k - 6) === 1) c = C.inlay
      w.set(x, -1, z, c, 'ground')
    }
}

/** Lamp posts on the plaza, a lantern on each, lit at Maghrib. */
function lamps(w) {
  const L = 'lamps'
  for (const [x, z] of [[22, 8], [10, 22], [22, 21], [34, 21], [22, 33], [34, 8], [12, -4], [-16, 14], [-32, 14]]) {
    for (let y = 0; y <= 4; y++) w.set(x, y, z, y === 0 ? C.post : C.postLit, L)
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) w.set(x + dx, 5, z + dz, C.lamp, L, true)
    w.set(x, 5, z, C.post, L)
    w.set(x, 6, z, C.gold, L)
  }
}

/**
 * One of the plaza's great umbrellas: a tall column and, open, a wide square canopy that dips toward
 * the column, with seams along its diagonals; folded, its petals hang closed round the column top.
 */
function umbrella(w, cx, cz, open) {
  const U = 'umbrellas', top = 8
  for (let y = 0; y <= top; y++) w.set(cx, y, cz, y % 4 === 0 ? C.umbColumnShade : C.umbColumn, U)
  if (open) {
    const r = 5
    for (let dx = -r; dx <= r; dx++)
      for (let dz = -r; dz <= r; dz++) {
        const d = Math.max(Math.abs(dx), Math.abs(dz))
        const y = top + (d >= 3 ? 1 : 0) // the canopy rises toward its edge
        const seam = Math.abs(dx) === Math.abs(dz) || dx === 0 || dz === 0
        w.set(cx + dx, y, cz + dz, d === r ? C.umbRim : seam ? C.umbSeam : C.umb, U)
        if (d === 3 || d === r) w.set(cx + dx, y - 1, cz + dz, C.umbBelly, U) // its underside, in shadow
      }
  } else {
    // Folded: the petals gathered in a long bundle round the column's top
    for (let y = top - 4; y <= top + 1; y++)
      for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) w.set(cx + dx, y, cz + dz, y === top + 1 ? C.umbSeam : (y + dx + dz) % 2 ? C.umb : C.umbSeam, U)
    w.set(cx, top + 2, cz, C.umbBelly, U)
  }
}

// ------------------------------------------------------------------ the mosque

/**
 * The cream walls of the old mosque's south and east fronts: a tall row of arched windows lit warm
 * from inside, a smaller row above, bands, and a crenellated parapet.
 */
function wallColor(along, y, top) {
  if (y === top) return { c: C.wallShade }
  if (y === 0) return { c: C.parapet }
  const k = ((along % 4) + 4) % 4
  if (k >= 1 && k <= 2) {
    if (y >= 2 && y <= 4) return { c: y === 4 ? C.archWarm : C.archGlow, glow: true } // the tall windows
    if (y === 5) return { c: C.arch } // the arch's dark rim
    if (y === 7) return { c: C.archWarm, glow: true } // the small upper windows
  }
  if (y === 6) return { c: C.wallShade } // a band between the rows
  return { c: (along + y) % 9 === 0 ? C.wallLit : C.wall }
}

function oldMosque(w) {
  const M = 'mosque', { x0, x1, z0, z1, top } = OLD
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++) {
      const front = x === x1 || z === z1
      if (front)
        for (let y = 0; y <= top; y++) {
          const { c, glow } = wallColor(z === z1 ? x : z, y, top)
          w.set(x, y, z, c, M, glow)
        }
      // The roof, and the parapet's crenellations along the fronts
      w.set(x, top, z, (x % 4 === 0 || z % 4 === 0) ? C.roofLine : C.roof, M)
      if (front && (x + z) % 2 === 0) w.set(x, top + 1, z, C.parapet, M)
    }
  // The gates: Bab al-Salam on the south front, Bab Jibril on the east, big arches with brass doors
  gate(w, 'z', z1, -22)
  gate(w, 'x', x1, -18)
}

/** A gate in the `axis` front at `at`, centred on `c` along it: a tall pointed arch round brass-studded doors. */
function gate(w, axis, at, c) {
  const M = 'mosque'
  const put = (a, y, col, glow = false) => (axis === 'z' ? w.set(a, y, at + 1, col, M, glow) : w.set(at + 1, y, a, col, M, glow))
  for (let a = c - 3; a <= c + 3; a++)
    for (let y = 0; y <= OLD.top; y++) {
      const off = Math.abs(a - c)
      let col
      if (off === 3 || y === OLD.top) col = C.wallShade // the frame
      else if (y <= 5 - Math.max(0, off - 1)) col = off === 0 ? C.brass : (y + a) % 3 === 0 ? C.brass : C.door
      else if (y <= 7 - Math.max(0, off - 1)) col = C.brick // the pointed arch
      else col = C.wallLit
      put(a, y, col)
    }
  put(c, OLD.top + 1, C.parapet)
  put(c, OLD.top + 2, C.gold)
}

/** A dome of radius r on baseY, h high, `pointed` > 1 drawing its top up to a point. */
function dome(w, cx, cz, baseY, r, h, color, name, pointed = 1) {
  let peak = baseY
  for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
    for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
      const d = Math.hypot(x - cx, z - cz)
      if (d > r) continue
      const top = baseY + Math.round(h * Math.pow(1 - (d / r) ** 2, 0.5 * pointed))
      peak = Math.max(peak, top)
      for (let y = Math.max(baseY, top - 2); y <= top; y++) w.set(x, y, z, color(x - cx, y, z - cz, d), name)
    }
  return peak
}

/**
 * The Green Dome: a green octagonal base over the roof, a drum with small windows, and the ribbed
 * dome drawn up a little to its point, the finial and crescent on top.
 */
function greenDome(w) {
  const G = 'greenDome', { x: cx, z: cz } = GREEN
  const oct = (dx, dz) => Math.max(Math.abs(dx), Math.abs(dz), (Math.abs(dx) + Math.abs(dz)) / Math.SQRT2)
  const base = OLD.top + 1
  // The octagonal base, stepping in once, all green
  for (let x = cx - 7; x <= cx + 7; x++)
    for (let z = cz - 7; z <= cz + 7; z++) {
      const d = oct(x - cx, z - cz)
      if (d > 6.5) continue
      for (let y = base; y <= base + 2; y++) {
        if (y === base + 2 && d > 5.5) continue
        const edge = d > (y === base + 2 ? 4.5 : 5.5)
        if (!edge && y < base + 2) continue
        w.set(x, y, z, y === base + 1 && edge && d <= 5.5 ? C.dShade : (x + z) % 3 === 0 ? C.dMid : C.dLit, G)
      }
    }
  // The drum, with a ring of small dark windows
  const r = 5, drum0 = base + 3
  for (let x = cx - 5; x <= cx + 5; x++)
    for (let z = cz - 5; z <= cz + 5; z++) {
      const d = Math.hypot(x - cx, z - cz)
      if (d > r) continue
      const k = Math.round(((Math.atan2(z - cz, x - cx) + Math.PI) / (2 * Math.PI)) * 24)
      for (let y = drum0; y <= drum0 + 1; y++) w.set(x, y, z, y === drum0 && k % 2 === 0 ? C.dDeep : C.dMid, G)
    }
  // The dome
  const peak = dome(w, cx, cz, drum0 + 2, 5.3, 8, (dx, y, dz, d) => {
    const rib = Math.round(((Math.atan2(dz, dx) + Math.PI) / (2 * Math.PI)) * 24) % 3 === 0
    const lit = dz - dx * 0.5 // the south side catches the last of the light
    return d < 1 ? C.dHi : rib ? C.dShade : lit > 3 ? C.dHi : lit > -1 ? C.dLit : C.dMid
  }, G, 1.25)
  // The finial: a short green stem, gold balls, the crescent
  w.set(cx, peak + 1, cz, C.dMid, G)
  for (let y = peak + 2; y <= peak + 4; y++) w.set(cx, y, cz, C.gold, G)
  for (const dx of [-1, 1]) {
    w.set(cx + dx, peak + 5, cz, C.gold, G)
    w.set(cx + dx, peak + 6, cz, C.gold, G)
  }
}

/** The silver dome west of the Green Dome, on a low square drum. */
function silverDome(w) {
  const S = 'silverDome', { x: cx, z: cz } = SILVER, base = OLD.top + 1
  w.fill(cx - 4, cx + 4, base, base + 1, cz - 4, cz + 4, (x, y, z) => (Math.abs(x - cx) === 4 || Math.abs(z - cz) === 4 ? (y === base + 1 ? C.wallShade : C.wall) : null), S)
  const peak = dome(w, cx, cz, base + 2, 3.8, 4, (dx, y, dz, d) => (d < 1 ? C.sHi : dz - dx * 0.5 > 1.5 ? C.sHi : dz - dx * 0.5 > -1.5 ? C.sLit : C.sShade), S)
  w.set(cx, peak + 1, cz, C.gold, S)
  w.set(cx, peak + 2, cz, C.gold, S)
}

/** The old roof's rows of small grey domes, one over every bay, clear of the big domes. */
function roofDomes(w) {
  const R = 'roofDomes', y = OLD.top + 1
  for (let x = OLD.x0 + 2; x <= OLD.x1 - 2; x += 4)
    for (let z = OLD.z0 + 2; z <= OLD.z1 - 2; z += 4) {
      if (Math.hypot(x - GREEN.x, z - GREEN.z) < 8.5 || Math.hypot(x - SILVER.x, z - SILVER.z) < 6.5) continue
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) w.set(x + dx, y, z + dz, dx + dz > 0 ? C.sHi : dx + dz < 0 ? C.sShade : C.sLit, R)
      w.set(x, y + 1, z, C.sLit, R)
    }
}

/**
 * A minaret of the mosque: a square base, a tall octagonal shaft with a balcony at each of
 * `balconies`, a slender top with a small bulb, its lights on, and the gold crescent.
 */
function minaret(w, x, z, top, balconies, name) {
  const M = name
  const baseTop = 10
  w.fill(x - 2, x + 2, 0, baseTop, z - 2, z + 2, (xx, y, zz) => {
    if (y === baseTop) return C.minBalcony
    const win = y >= 4 && y <= 6 && (xx === x || zz === z)
    return win ? C.arch : y % 5 === 0 ? C.minShade : C.minLit
  }, M)
  const shaftTop = top - 6
  for (let y = baseTop + 1; y <= shaftTop; y++)
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        if (Math.abs(dx) + Math.abs(dz) === 2 && y > baseTop + 2) continue // the octagonal shaft
        w.set(x + dx, y, z + dz, (y + dx) % 6 === 0 ? C.minShade : C.minLit, M)
      }
  for (const by of balconies)
    for (let dx = -2; dx <= 2; dx++)
      for (let dz = -2; dz <= 2; dz++) {
        if (Math.abs(dx) + Math.abs(dz) > 3) continue
        w.set(x + dx, by, z + dz, C.minBalcony, M)
        if (Math.abs(dx) + Math.abs(dz) === 3 && (dx + dz) % 2) w.set(x + dx, by + 1, z + dz, C.lamp, M, true) // the balcony's lights
      }
  for (let y = shaftTop + 1; y <= top - 2; y++) w.set(x, y, z, y === shaftTop + 2 ? C.lamp : C.minLit, M, y === shaftTop + 2)
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.set(x + dx, shaftTop + 1, z + dz, C.minBalcony, M)
  w.set(x, top - 1, z, C.gold, M)
  w.set(x, top, z, C.gold, M)
  w.set(x + 1, top + 1, z, C.gold, M)
  w.set(x - 1, top + 1, z, C.gold, M)
}

// ------------------------------------------------------------------ the people

/** Worshippers crossing the plaza to the gates for Maghrib, the two of us among them, and pigeons. */
function walkers() {
  const salam = OLD.z1 + 3, jibril = OLD.x1 + 3
  // Lines there and back: [x0, z0] to [x1, z1], how many walk it
  const lines = [
    [[-22, 35], [-22, salam], 4], [[30, 35], [-18, salam], 5], [[35, 10], [-26, salam], 3], [[-34, 33], [-20, salam], 2],
    [[35, -18], [jibril, -18], 4], [[34, -32], [jibril, -16], 2], [[14, 34], [14, -30], 2], [[2, 34], [2, 8], 2],
  ]
  const ours = { pace: 0.7, ph: 20 }
  return crowd([
    ...walkersOn(lines, WORSHIPPER, 9),
    // The two of us walking to Bab al-Salam, her on his right
    { from: [24, 33], to: [-17, salam], ...ours, colors: US_SAUDI.him, size: 0.5 },
    { from: [23, 34], to: [-18, salam + 1], ...ours, colors: US_SAUDI.her, size: 0.5 },
    ...birds(10, 22, 10, 3),
    ...birds(7, -6, 14, 2.5),
  ])
}
