import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshLambertMaterial } from 'three'
import { hash } from '../engine/scene/pixels.js'
import { buildIstanbul } from './istanbul.js'

/*
 * The third diorama: Hagia Sophia in the warm Asr light, seen from its garden on the south-west
 * (the postcard view from Sultanahmet). Shown on the home page when its background is the Hagia
 * Sophia scene (sophia-asr), in place of the Al-Farooq courtyard. It is a mosque: nothing here is
 * a menu object, and nothing is played for effect.
 *
 * The building: the great lead dome on its drum with the ring of forty windows; the half-domes
 * east and west, each with its small semi-domes; the square central bay with the tall arched
 * tympanum walls north and south; the massive stepped buttresses; rose-coloured walls with rows
 * of arched windows under lead roofs; the narthex on the west; and the four Ottoman minarets, no
 * two alike (the red-brick one at the south-east, the slender one at the north-east, Sinan's two
 * tall white ones at the west). In front: the garden with palms and hedged lawns, the Ottoman
 * ablution fountain under its wide lead roof, a domed tomb, visitors walking the paths, the two
 * of us among them, and a few pigeons.
 *
 * Colours follow the 2D Hagia Sophia scene (js/engine/scene/backgrounds/sophia.js). Faces are plain.
 *
 * Axes: x to the right, y up, z toward the viewer; the floor's surface is y = -1. West is +x (the
 * narthex and the lawns), south is +z (the fountain courtyard and the tomb), so the camera looks
 * from the south-west.
 */

const C = {
  leadHi: '#b7c6d4', lead: '#8599ad', leadShade: '#627589', leadDark: '#4a5a6c',
  wall: '#e7a88e', wallLit: '#f4c2a4', wallShade: '#c58570', wallDark: '#9e6556',
  arch: '#c8604a', archDark: '#9c4636', win: '#3a2a2e', winLit: '#f6c878',
  minWhite: '#efe4d2', minWhiteShade: '#c9baa4', minBrick: '#c86a52', minBrickShade: '#9c4e3c', band: '#f3e6d0',
  gold: '#e6b85a', marble: '#f1ece4',
  palmTrunk: '#6b4a36', palmTrunkDark: '#4e3426', frond: '#2f5a3a', frondLit: '#4a7a4a', frondDark: '#1f3e2a',
  bush: '#2a4a34', bushLit: '#3d6644', grass: '#5f8a4a', grass2: '#6b9654', flower: '#d8707a', flower2: '#f0c060',
  pave: '#9aa0ac', pave2: '#aab0ba', paveLine: '#7f8694', paveWarm: '#d6b9a4', paveWarm2: '#e0c6b2',
  bench: '#6b4a36', water: '#7fb0c8',
}
const VISITOR = {
  top: ['#3a4a6a', '#a84a3a', '#e8e0d0', '#2a2a30', '#5a7a5a', '#c8a050', '#7a5a8a', '#f0f0ea', '#4a6a8a'],
  legs: ['#2a2a35', '#3a3440', '#4a4a58', '#2c3448', '#6a5a4a'],
  skin: ['#e2b793', '#c99a74', '#a8785a', '#8a5c40', '#f0cba8'],
  scarf: ['#c98a8f', '#3a4a5a', '#e8e0d4', '#8a6a6a', '#2a2a30'],
}
/** The two of us, in the Atlanta outfits of the courtyard diorama (scene.js), with plain faces. */
const US = {
  him: ['#2c2c35', '#f4f2ee', '#f4f2ee', '#1b1a20', '#e2b793', '#1d1b20'], // trousers, thobe, vest, face, cap
  her: ['#efe6d6', '#efe6d6', '#efe6d6', '#c98a8f', '#e2b793', '#c98a8f'], // coat, pink hijab, face
}

const N = 36 // the floor runs from -N to N on x and z
/** The dome's centre on the plan, and the building's main body. */
const D = { x: -12, z: -12 }
const BODY = { x0: -34, x1: 7, z0: -33, z1: 9, top: 13 }
const NARTHEX = { x0: 8, x1: 13, z0: -31, z1: 7, top: 10 }
const BAY = { x0: -22, x1: -2, z0: -22, z1: -2, top: 22 }
const FOUNTAIN = { x: 6, z: 24 }
const TOMB = { x: -24, z: 26 }

export function buildSophia(world) {
  floor(world)
  body(world)
  domes(world)
  buttresses(world)
  minarets(world)
  fountain(world)
  tomb(world)
  garden(world)
  const people = walkers()
  const istanbul = buildIstanbul() // Sultanahmet and the Bosphorus round it, behind the glass
  return {
    extras: [people.mesh],
    backdrop: istanbul.meshes,
    resize: istanbul.resize,
    update: people.update,
  }
}

// ------------------------------------------------------------------ the floor and the garden

const inBox = (x, z, b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1
/** The garden's paths: along the narthex, to its door, and across the south courtyard. */
const onPath = (x, z) => (x >= 15 && x <= 20 && z >= -34) || (z >= -14 && z <= -10 && x >= 14) || (z >= 15 && z <= 18 && x >= -34)
/** The lawns, with hedges round them. */
const LAWNS = [{ x0: 23, x1: 34, z0: -33, z1: -17 }, { x0: 23, x1: 34, z0: -7, z1: 12 }, { x0: 23, x1: 34, z0: 21, z1: 34 }, { x0: -34, x1: -16, z0: 21, z1: 34 }]

function floor(w) {
  for (let x = -N; x <= N; x++)
    for (let z = -N; z <= N; z++) {
      let c
      if (onPath(x, z)) c = hash(x, z) < 0.3 ? C.paveWarm2 : C.paveWarm
      else if (LAWNS.some((l) => inBox(x, z, l))) c = hash(x, z) < 0.3 ? C.grass2 : C.grass
      else c = x % 5 === 0 || z % 5 === 0 ? C.paveLine : hash(x, z) < 0.3 ? C.pave2 : C.pave
      w.set(x, -1, z, c, 'ground')
    }
}

function garden(w) {
  const G = 'garden'
  // A low hedge round each lawn, a gap in the middle of each long side, and flowers along it
  for (const l of LAWNS) {
    const midZ = Math.round((l.z0 + l.z1) / 2)
    for (let x = l.x0; x <= l.x1; x++)
      for (let z = l.z0; z <= l.z1; z++) {
        const edge = x === l.x0 || x === l.x1 || z === l.z0 || z === l.z1
        if (!edge || (Math.abs(z - midZ) <= 1 && (x === l.x0 || x === l.x1))) continue
        w.set(x, 0, z, hash(x, z) < 0.4 ? C.bushLit : C.bush, G)
      }
    for (let z = l.z0 + 2; z <= l.z1 - 2; z += 3) if (Math.abs(z - midZ) > 2) w.set(l.x0 + 1, 0, z, hash(z, l.x0) < 0.5 ? C.flower : C.flower2, G)
  }
  // Palms
  for (const [x, z, h] of [[29, 4, 11], [28, -26, 12], [31, 28, 10], [-26, 31, 10], [-6, 32, 11], [12, 31, 9]]) palm(w, x, z, h)
  // Benches along the paths, facing them
  for (const [x, z] of [[21, -24], [21, 2], [21, 26], [-10, 20], [-2, 20]]) w.fill(x, x + (z === 20 ? 2 : 0), 0, 0, z, z + (z === 20 ? 0 : 2), C.bench, G)
}

/** A date palm: a trunk leaning a little, and fronds drooping out on every side. */
function palm(w, x, z, h) {
  const P = 'palms'
  for (let y = 0; y < h; y++) w.set(x + (y > h * 0.6 ? 1 : 0), y, z, y % 2 ? C.palmTrunkDark : C.palmTrunk, P)
  const tx = x + 1, ty = h
  w.set(tx, ty, z, C.frondLit, P)
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]])
    for (let k = 1; k <= 4; k++) {
      const y = ty - (k >= 3 ? k - 2 : 0)
      w.set(tx + dx * k, y, z + dz * k, k === 1 ? C.frondLit : (dx + dz) > 0 ? C.frond : C.frondDark, P)
    }
}

// ------------------------------------------------------------------ the building

/** Rose walls with rows of arched windows: `along` runs round the face, `y` up it. */
function wallColor(along, y, top, lowRow = 3, highRow = 8) {
  if (y === top) return C.wallShade // the cornice
  if (y === 0) return C.wallDark
  const k = ((along % 4) + 4) % 4
  for (const r of [lowRow, highRow]) {
    if (y >= r && y <= r + 2 && k >= 1 && k <= 2) return C.win
    if (y === r + 3 && k >= 1 && k <= 2) return C.wallLit // the arch over it
  }
  return (along + y) % 7 === 0 ? C.wallShade : C.wall
}

function body(w) {
  const B = 'sophia'
  // The main body: aisles and galleries under a lead roof
  boxWithWindows(w, BODY, B)
  // The narthex across the west front, lower, with the doors in the middle
  boxWithWindows(w, NARTHEX, B, 2, 6)
  for (let z = -14; z <= -10; z++) for (let y = 0; y <= 5; y++) w.set(NARTHEX.x1, y, z, y === 5 ? C.arch : z === -12 || y >= 4 ? C.archDark : C.win, B)
  // The central bay rises above the roofs: tall arched tympanum walls on the north and south
  const { x0, x1, z0, z1, top } = BAY
  for (let y = BODY.top + 1; y <= top; y++)
    for (let x = x0; x <= x1; x++)
      for (const z of [z0, z1]) {
        const r = Math.hypot(x - D.x, y - BODY.top) // the great arch, centred on the bay
        let c = C.wall
        if (r >= 9.5 && r < 10.6) c = C.arch
        else if (r >= 10.6) c = C.wallShade // the corner piers outside the arch
        else if (y >= 15 && y <= 16 && x % 2 === 0) c = C.win // the lower row of small windows
        else if (y >= 18 && y <= 20 && (x + 1) % 3 === 0 && Math.abs(x - D.x) <= 6) c = C.win // the upper, fewer
        w.set(x, y, z, c, B)
      }
  w.fill(x0, x1, top + 1, top + 1, z0, z1, C.lead, B) // the bay's roof, under the dome
  // Square towers at the bay's corners, carrying the dome
  for (const [x, z] of [[x0, z0], [x0, z1], [x1, z0], [x1, z1]]) w.fill(x - 1, x + 1, BODY.top + 1, top + 3, z - 1, z + 1, (xx, y) => (y === top + 3 ? C.lead : C.wallShade), B)
}

function boxWithWindows(w, b, name, lowRow = 3, highRow = 8) {
  const { x0, x1, z0, z1, top } = b
  for (let y = 0; y <= top; y++)
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) {
        const face = x === x0 || x === x1 || z === z0 || z === z1
        if (!face) continue
        const along = z === z0 || z === z1 ? x : z
        w.set(x, y, z, wallColor(along, y, top, lowRow, highRow), name)
      }
  w.fill(x0, x1, top + 1, top + 1, z0, z1, (x, y, z) => ((x + z) % 6 === 0 ? C.leadShade : C.lead), name) // the lead roof
}

/**
 * A lead dome: a cap of radius `r` on `baseY`, `h` high, ribbed. `keep(x, z)` says which part of
 * it stands (all of it, or one half for a half-dome).
 */
function dome(w, cx, cz, baseY, r, h, keep = () => true, ribs = 40) {
  const B = 'sophia'
  for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
    for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
      const d = Math.hypot(x - cx, z - cz)
      if (d > r || !keep(x, z)) continue
      const top = baseY + Math.round(h * Math.sqrt(1 - (d / r) ** 2))
      const rib = Math.round(((Math.atan2(z - cz, x - cx) + Math.PI) / (2 * Math.PI)) * ribs) % 2 === 0
      for (let y = baseY; y <= top; y++) w.set(x, y, z, d < r * 0.25 ? C.leadHi : rib ? C.leadShade : (x - cx) + (z - cz) > 0 ? C.lead : C.leadShade, B)
    }
}

function domes(w) {
  const B = 'sophia'
  // The drum: the ring of forty windows with small buttresses between them
  const drumY = BAY.top + 2, r = 9.5
  for (let x = Math.floor(D.x - r); x <= Math.ceil(D.x + r); x++)
    for (let z = Math.floor(D.z - r); z <= Math.ceil(D.z + r); z++) {
      const d = Math.hypot(x - D.x, z - D.z)
      if (d > r) continue
      const k = Math.round(((Math.atan2(z - D.z, x - D.x) + Math.PI) / (2 * Math.PI)) * 40)
      for (let y = drumY; y <= drumY + 1; y++) w.set(x, y, z, d > r - 1.2 ? (k % 2 ? C.win : C.wallLit) : C.wallShade, B)
    }
  dome(w, D.x, D.z, drumY + 2, r - 0.3, 7)
  w.fill(D.x, D.x, drumY + 10, drumY + 11, D.z, D.z, C.gold, B) // the finial and crescent
  w.set(D.x, drumY + 12, D.z + 1, C.gold, B)
  w.set(D.x, drumY + 12, D.z - 1, C.gold, B)

  // The half-domes west and east, leaning on the bay, and their small semi-domes
  const hy = BODY.top + 1
  dome(w, BAY.x1, D.z, hy, 10, 8, (x) => x > BAY.x1, 24)
  dome(w, BAY.x0, D.z, hy, 10, 8, (x) => x < BAY.x0, 24)
  for (const dz of [-6, 6]) {
    dome(w, BAY.x1 + 6, D.z + dz, hy - 1, 4.5, 4, (x, z) => (x - BAY.x1 - 6) * 0.6 + Math.abs(z - D.z) - 6 > -1, 12)
    dome(w, BAY.x0 - 6, D.z + dz, hy - 1, 4.5, 4, (x, z) => (BAY.x0 - 6 - x) * 0.6 + Math.abs(z - D.z) - 6 > -1, 12)
  }
  // The apse at the east end, a little lower, with three tall windows
  for (let y = 0; y <= BODY.top - 2; y++)
    for (let z = D.z - 4; z <= D.z + 4; z++) {
      const x = BODY.x0 - 1
      const win = y >= 4 && y <= 8 && (z - D.z) % 3 === 0
      w.set(x, y, z, win ? C.win : wallColor(z, y, BODY.top - 2), B)
    }
  dome(w, BODY.x0 + 1, D.z, BODY.top - 1, 4.5, 3, (x) => x <= BODY.x0 + 1 && x >= -N, 12)
}

/** The great buttresses against the north and south walls, stepping down outward. */
function buttresses(w) {
  const B = 'sophia'
  for (const [xa, xb] of [[-25, -21], [-3, 1]])
    for (const side of [1, -1]) {
      const z0 = side > 0 ? BODY.z1 + 1 : BODY.z0 - 1
      for (let s = 0; s < 3; s++) {
        const z = z0 + side * s
        const top = 20 - s * 3
        for (let x = xa; x <= xb; x++)
          for (let y = 0; y <= top; y++) {
            const slit = x === xa + 2 && y >= 4 && y <= 7 && s === 2
            w.set(x, y, z, y === top ? C.wallShade : slit ? C.wallDark : (y + s) % 5 === 0 ? C.wallShade : C.wall, B)
          }
      }
    }
}

// ------------------------------------------------------------------ the minarets

/**
 * An Ottoman minaret: a square base, a fluted shaft, balconies at `balconies`, a lead cone with a
 * gold finial. `brick` for the red one, `slim` for the thin one.
 */
function minaret(w, x, z, top, balconies, { brick = false, slim = false } = {}) {
  const M = 'minarets'
  const body = brick ? C.minBrick : C.minWhite, shade = brick ? C.minBrickShade : C.minWhiteShade
  const baseTop = brick ? 9 : 12
  w.fill(x - 1, x + 1, 0, baseTop, z - 1, z + 1, (xx, y) => (y === baseTop ? C.band : y % 6 === 0 ? shade : body), M)
  const capY = top - 5
  for (let y = baseTop + 1; y < capY; y++) {
    const upper = brick && y > balconies[0] // the brick one's top is white stone
    const c = y % 6 === 0 ? C.band : (upper ? C.minWhite : body)
    w.set(x, y, z, c, M)
    if (!slim || y < balconies[0])
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.set(x + dx, y, z + dz, y % 6 === 0 ? C.band : (upper ? C.minWhiteShade : shade), M)
  }
  for (const by of balconies)
    for (let dx = -2; dx <= 2; dx++)
      for (let dz = -2; dz <= 2; dz++) if (Math.abs(dx) + Math.abs(dz) <= 3) w.set(x + dx, by, z + dz, C.band, M)
  // The lead cone and the finial
  for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) w.set(x + dx, capY, z + dz, C.lead, M)
  for (let y = capY + 1; y < top; y++) w.set(x, y, z, y === capY + 1 ? C.lead : C.leadShade, M)
  w.set(x, top, z, C.gold, M)
  w.set(x, top + 1, z, C.gold, M)
}

function minarets(w) {
  minaret(w, 12, 11, 40, [26, 33]) // south-west, Sinan's, nearest the garden
  minaret(w, 12, -34, 37, [24, 31]) // north-west, its twin
  minaret(w, -33, 12, 30, [23], { brick: true }) // south-east, the red-brick one
  minaret(w, -34, -34, 34, [27], { slim: true }) // north-east, the slender one
}

// ------------------------------------------------------------------ the fountain and the tomb

/** The Ottoman ablution fountain: a marble basin with taps round it, under a wide lead roof on columns. */
function fountain(w) {
  const F = 'fountain', { x: cx, z: cz } = FOUNTAIN
  for (let x = cx - 7; x <= cx + 7; x++)
    for (let z = cz - 7; z <= cz + 7; z++) {
      const d = Math.max(Math.abs(x - cx), Math.abs(z - cz)) * 0.7 + Math.min(Math.abs(x - cx), Math.abs(z - cz)) * 0.45 // an octagon
      if (d <= 3) {
        w.set(x, 0, z, C.marble, F)
        w.set(x, 1, z, d > 2.2 ? ((x + z) % 2 ? C.gold : C.marble) : C.water, F) // taps round the rim, water inside
      }
      if (d > 4.2 && d <= 4.8 && (x + z) % 3 === 0) for (let y = 0; y <= 5; y++) w.set(x, y, z, C.minWhite, F) // the columns
      // The roof: a wide eave, then stepping in to a small dome
      for (const [y, r, c] of [[6, 6.2, C.leadShade], [7, 5, C.lead], [8, 3.6, C.lead], [9, 2.2, C.leadHi]]) if (d <= r) w.set(x, y, z, c, F)
    }
  w.set(cx, 10, cz, C.gold, F)
  w.set(cx, 11, cz, C.gold, F)
}

/** A sultan's tomb (türbe): an octagon of pale stone with dark windows and a lead dome. */
function tomb(w) {
  const T = 'tomb', { x: cx, z: cz } = TOMB
  for (let x = cx - 4; x <= cx + 4; x++)
    for (let z = cz - 4; z <= cz + 4; z++) {
      const d = Math.max(Math.abs(x - cx), Math.abs(z - cz)) * 0.7 + Math.min(Math.abs(x - cx), Math.abs(z - cz)) * 0.45
      if (d > 3.6) continue
      const edge = d > 2.7
      for (let y = 0; y <= 6; y++) {
        if (!edge && y < 6) continue
        const win = edge && y >= 2 && y <= 4 && (x + z) % 2 === 0
        w.set(x, y, z, y === 6 ? C.band : win ? C.win : y === 0 ? C.minWhiteShade : C.minWhite, T)
      }
    }
  dome(w, cx, cz, 7, 3.4, 3, () => true, 8)
  w.set(cx, 11, cz, C.gold, T)
}

// ------------------------------------------------------------------ the people

/**
 * Visitors walking the garden's paths, there and back at their own pace, the two of us side by side
 * along the narthex path, and pigeons pecking by the fountain. One InstancedMesh, because they move:
 * a visitor is four small blocks (legs, two of body, head), the two of us six thinner ones with
 * the details of our outfits, a pigeon one small grey block.
 */
function walkers() {
  // Lines there and back: [x0, z0] to [x1, z1], how many walk it
  const lines = [
    [[17, 34], [17, -30], 5], [[36, -12], [15, -12], 3], [[34, 16], [-32, 16], 6], [[14, 31], [-12, 31], 2], [[-14, 18], [-14, 34], 1],
  ]
  const people = []
  for (const [li, [[x0, z0], [x1, z1], n]] of lines.entries())
    for (let i = 0; i < n; i++) {
      const h = (k) => hash(li * 17 + i, k)
      const top = VISITOR.top[Math.floor(h(1) * VISITOR.top.length)]
      const scarf = h(2) < 0.35
      const colors = [VISITOR.legs[Math.floor(h(3) * VISITOR.legs.length)], top, top, scarf ? VISITOR.scarf[Math.floor(h(4) * VISITOR.scarf.length)] : VISITOR.skin[Math.floor(h(5) * VISITOR.skin.length)]]
      const side = (h(6) - 0.5) * 1.6 // not all on one line
      people.push({ from: [x0 + (z0 === z1 ? 0 : side), z0 + (z0 === z1 ? side : 0)], to: [x1 + (z0 === z1 ? 0 : side), z1 + (z0 === z1 ? side : 0)], pace: 0.9 + h(7) * 0.4, ph: h(8) * 100, colors, size: 0.75 })
    }
  // The two of us, strolling the path along the narthex, her on his right
  const ours = { from: [18.5, 30], to: [18.5, -24], pace: 0.7, ph: 10 }
  people.push({ ...ours, colors: US.him, size: 0.5 })
  people.push({ ...ours, from: [19.5, 30], to: [19.5, -24], colors: US.her, size: 0.5 })
  // Pigeons round the fountain
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + hash(i, 3), r = 8.5 + hash(i, 4) * 2
    people.push({ pigeon: true, x: FOUNTAIN.x + Math.cos(a) * r, z: FOUNTAIN.z + Math.sin(a) * r, ph: hash(i, 5) * 6, colors: ['#5a5a66'] })
  }

  const count = people.reduce((n, p) => n + p.colors.length, 0)
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshLambertMaterial(), count)
  mesh.name = 'visitors'
  const m = new Matrix4(), s = new Matrix4(), col = new Color()
  let k = 0
  for (const p of people) for (const c of p.colors) mesh.setColorAt(k++, col.set(c))
  mesh.instanceColor.needsUpdate = true
  const place = (t) => {
    let i = 0
    for (const p of people) {
      if (p.pigeon) {
        const peck = Math.sin(t * 3 + p.ph) > 0.7 ? -0.15 : 0
        s.makeScale(0.45, 0.4, 0.6)
        mesh.setMatrixAt(i++, m.makeTranslation(p.x, -0.3 + peck, p.z).multiply(s))
        continue
      }
      const [x0, z0] = p.from, [x1, z1] = p.to
      const len = Math.hypot(x1 - x0, z1 - z0)
      const d = (t * p.pace + p.ph) % (2 * len)
      const f = (d < len ? d : 2 * len - d) / len // there and back
      const x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f
      const bob = Math.abs(Math.sin(t * 4 + p.ph)) * 0.06
      const hgt = p.size // each block's height
      s.makeScale(p.size === 0.5 ? 0.6 : 0.7, hgt, p.size === 0.5 ? 0.6 : 0.7)
      p.colors.forEach((c, j) => mesh.setMatrixAt(i++, m.makeTranslation(x, -0.5 + hgt * (j + 0.5) + bob, z).multiply(s)))
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  place(0)
  return { mesh, update: place }
}
