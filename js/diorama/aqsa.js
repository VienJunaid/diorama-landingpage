import { hash } from '../engine/scene/pixels.js'
import { buildJerusalem } from './jerusalem.js'
import { birds, crowd, us, walkersOn } from './people.js'

/*
 * The fourth diorama: Al-Aqsa at Fajr, in the blue light before sunrise. Shown on the home page when
 * its background is the Al-Aqsa Fajr scene (aqsa-fajr), in place of the Al-Farooq courtyard. It is
 * a mosque: nothing here is a menu object, and nothing is played for effect.
 *
 * In front, the Qibli mosque: its grey lead dome near the qibla wall, the long gabled roofs of the
 * nave and aisles, and its porch of seven arches facing the courtyard, the middle one the widest,
 * lanterns still lit in them and its windows warm from inside. Behind, the Dome of the Rock on its
 * raised platform: the octagon of marble and blue tile, the drum, the gold dome and its finial, with
 * the arcades (qanatir) at the top of the platform's stairs and the small Dome of the Chain beside
 * it. Round them: the round al-Kas ablution fountain between the two, olive trees and cypresses, old
 * lamp posts, two Mamluk minarets, worshippers walking to Fajr, the two of us among them, and a few
 * doves by the fountain.
 *
 * Colours follow the 2D Al-Aqsa art (the dome-of-the-rock and al-aqsa sprites). Faces are plain.
 *
 * Axes: x to the right, y up, z toward the viewer; the floor's surface is y = -1. North is +x (the
 * Qibli's porch faces it), east is +z, so the camera looks from the north-east. The Dome of the Rock
 * stands north-west of the Qibli here, a little further west than in life, so both are seen whole.
 */

const C = {
  // Jerusalem stone
  stone: '#e8d6b8', stoneLit: '#f3e4c8', stoneShade: '#cdb594', stoneDark: '#a88f70', course: '#d8c3a2',
  pave: '#d9cab0', pave2: '#e2d4bb', paveLine: '#c2b192', earth: '#a99272', earth2: '#b39d7c',
  // The Qibli's lead roofs and dome (the al-aqsa sprite)
  leadHi: '#e6eaf2', lead: '#b9c1cf', leadMid: '#8b94a8', leadDark: '#5d6479',
  win: '#3a2a30', warm: '#ffcf6e', warmDim: '#f0a850', porch: '#4a3a36', wood: '#5a3a22',
  // The Dome of the Rock (the dome-of-the-rock sprite)
  goldHi: '#ffe67a', gold: '#ffd44a', goldMid: '#e9a92a', goldShade: '#b8741a',
  tile: '#2a6fb8', tileLit: '#4b9be0', tileDark: '#1d4f8a', tileDeep: '#12305c', tileBand: '#8fd3ef',
  marble: '#f3ecdc', marbleShade: '#cdb9a4',
  // Trees, lamps and water
  olive: '#7d8a5a', oliveLit: '#98a46c', oliveDark: '#5e6a48', oliveTrunk: '#5a4636', oliveTrunkDark: '#43342a',
  cypress: '#2c4a34', cypressLit: '#3c5e40', cypressDark: '#1f3628',
  post: '#2a2a30', lamp: '#ffd88a', water: '#7fa0c0', waterLit: '#a8c0d8',
}
/** Worshippers at Fajr: thobes and jackets, abayas and hijabs, caps. */
const WORSHIPPER = {
  top: ['#f2efe8', '#e6e2d8', '#2a2a32', '#3a3f4f', '#5a4a3a', '#7a8088', '#1f2430', '#d8d2c4', '#4a3a4a'],
  legs: ['#2a2a35', '#3a3440', '#4a4a58', '#2c3448', '#e6e2d8'],
  skin: ['#e2b793', '#c99a74', '#a8785a', '#8a5c40', '#f0cba8'],
  scarf: ['#f4f2ee', '#2a2a30', '#3a4a5a', '#e8e0d4', '#8a6a7a', '#f4f2ee'],
  scarfs: 0.6,
}

const N = 36 // the floor runs from -N to N on x and z
/** The Qibli mosque: hall, nave, porch, and its dome near the south (qibla) wall. */
const QIBLI = { x0: -34, x1: -4, z0: 12, z1: 32, nave0: 19, nave1: 25 }
const QDOME = { x: -27, z: 22 }
/** The Dome of the Rock's platform, and the octagon's centre and apothem. */
const PLAT = { x0: -6, x1: 30, z0: -32, z1: 6, top: 1 }
const DOME = { x: 12, z: -13, a: 10 }
const CHAIN = { x: 19, z: 1 }
const KAS = { x: 9, z: 22 }

export function buildAqsa(world) {
  floor(world)
  platform(world)
  domeOfTheRock(world)
  domeOfTheChain(world)
  qibli(world)
  kas(world)
  minaret(world, -31, 6, 30, 'fakhriyya') // the south-west corner, west of the Qibli
  minaret(world, 22, -34, 33, 'silsila') // by the west wall
  trees(world)
  lamps(world)
  const people = walkers()
  const jerusalem = buildJerusalem() // the rest of the compound and the Old City round it, behind the glass
  return {
    extras: [people.mesh],
    backdrop: jerusalem.meshes,
    resize: jerusalem.resize,
    update: people.update,
  }
}

const inBox = (x, z, b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1
/** Regular octagon distance: inside an octagon of apothem a where this is <= a. */
const oct = (dx, dz) => Math.max(Math.abs(dx), Math.abs(dz), (Math.abs(dx) + Math.abs(dz)) / Math.SQRT2)

// ------------------------------------------------------------------ the floor and the trees

/** Patches of earth round the olive trees. */
const GROVES = [{ x0: 20, x1: 34, z0: 27, z1: 34 }, { x0: 26, x1: 34, z0: 10, z1: 18 }, { x0: -30, x1: -12, z0: -34, z1: -24 }, { x0: -24, x1: -10, z0: -6, z1: 4 }]

function floor(w) {
  for (let x = -N; x <= N; x++)
    for (let z = -N; z <= N; z++) {
      let c
      if (GROVES.some((g) => inBox(x, z, g))) c = hash(x, z) < 0.35 ? C.earth2 : C.earth
      else c = x % 6 === 0 || z % 6 === 0 ? C.paveLine : hash(x, z) < 0.3 ? C.pave2 : C.pave
      w.set(x, -1, z, c, 'ground')
    }
}

function trees(w) {
  for (const [x, z] of [[24, 30], [31, 32], [29, 13], [33, 25], [-26, -29], [-16, -31], [-20, -2], [-13, 1], [-34, -12], [32, 2]]) olive(w, x, z)
  for (const [x, z, h] of [[-8, 8], [-8, -34], [32, -20], [33, -4], [-34, 34], [-20, 9], [-2, 34]].map(([x, z], i) => [x, z, 9 + (i % 3) * 2])) cypress(w, x, z, h)
}

/** An olive tree: a short twisted trunk and a wide, uneven silver-green crown. */
function olive(w, x, z) {
  const O = 'trees'
  for (let y = 0; y <= 2; y++) w.set(x + (y === 2 && hash(x, z) < 0.5 ? 1 : 0), y, z, y % 2 ? C.oliveTrunkDark : C.oliveTrunk, O)
  for (let dx = -3; dx <= 3; dx++)
    for (let dz = -3; dz <= 3; dz++)
      for (let y = 3; y <= 5; y++) {
        const d = Math.hypot(dx, dz) + Math.abs(y - 4) * 0.9 + hash(x + dx, z + dz + y) * 1.2
        if (d > 3.4) continue
        w.set(x + dx, y, z + dz, y === 5 || dx + dz > 2 ? C.oliveLit : hash(dx, dz + y) < 0.4 ? C.oliveDark : C.olive, O)
      }
}

/** A cypress: tall and narrow, a column of dark green tapering to a point. */
function cypress(w, x, z, h) {
  const T = 'trees'
  w.set(x, 0, z, C.oliveTrunk, T)
  for (let y = 1; y <= h; y++) {
    const r = y < h - 3 ? 1 : y < h ? 0.5 : 0
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        if (Math.abs(dx) + Math.abs(dz) > r * 2 || (r < 1 && (dx || dz))) continue
        w.set(x + dx, y, z + dz, dx + dz > 0 ? C.cypressLit : hash(y, dx + dz) < 0.3 ? C.cypressDark : C.cypress, T)
      }
  }
}

/** Old iron lamp posts along the ways to the Qibli, their lanterns still lit at dawn. */
function lamps(w) {
  const L = 'lamps'
  for (const [x, z] of [[4, 11], [4, 33], [16, 11], [16, 33], [28, 22], [-6, 0], [31, -8]]) {
    for (let y = 0; y <= 2; y++) w.set(x, y, z, C.post, L)
    w.set(x, 3, z, C.lamp, L, true)
    w.set(x, 4, z, C.post, L)
  }
}

// ------------------------------------------------------------------ the Dome of the Rock

/** The raised platform, its stone sides in courses, and stairs with arcades at the top. */
function platform(w) {
  const P = 'platform', { x0, x1, z0, z1, top } = PLAT
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++)
      for (let y = 0; y <= top; y++) {
        const side = x === x0 || x === x1 || z === z0 || z === z1
        if (y < top && !side) continue
        w.set(x, y, z, y === top ? ((x + z) % 7 === 0 ? C.paveLine : hash(x, z) < 0.3 ? C.marble : C.pave2) : (x + z) % 3 === 0 ? C.stoneShade : C.course, P)
      }
  // Stairs down from the platform, each with an arcade of slender columns and pointed arches at the top
  stairs(w, 'x', x1, 1, -18, -8) // north, toward the viewer's right
  stairs(w, 'z', z1, 1, 8, 16) // east, toward the viewer's left
  stairs(w, 'x', x0, -1, -18, -8) // south, toward the Qibli
}

/** Stairs off the platform's `axis` edge at `at`, going out toward `dir`, from a0 to a1 along the edge. */
function stairs(w, axis, at, dir, a0, a1) {
  const P = 'platform'
  const put = (along, out, y, c) => (axis === 'x' ? w.set(at + out * dir, y, along, c, P) : w.set(along, y, at + out * dir, c, P))
  for (let a = a0 - 1; a <= a1 + 1; a++) {
    put(a, 1, 0, C.stoneLit)
    put(a, 2, -1, C.stone) // the bottom step, in the floor
  }
  // The arcade: columns every three blocks, arches between, a cornice on top
  for (let a = a0; a <= a1; a++) {
    const col = (a - a0) % 3 === 0
    for (let y = 2; y <= 7; y++) {
      if (!col && y <= 5) continue // the arch's opening, pointed at the top
      put(a, 0, y, y === 7 ? C.stoneShade : y === 6 ? C.stoneLit : C.marble)
    }
  }
}

function domeOfTheRock(w) {
  const D = 'domeOfTheRock', { x: cx, z: cz, a } = DOME
  const base = PLAT.top + 1, wallTop = base + 7
  const perimeter = 8 * 2 * a * Math.tan(Math.PI / 8)
  for (let x = cx - a - 1; x <= cx + a + 1; x++)
    for (let z = cz - a - 1; z <= cz + a + 1; z++) {
      const dx = x - cx, dz = z - cz, d = oct(dx, dz)
      if (d > a) continue
      if (d > a - 1) {
        // The octagon's wall: marble below, blue tile above with the windows, a pale band, a parapet
        const along = Math.round(((Math.atan2(dz, dx) + Math.PI) / (2 * Math.PI)) * perimeter)
        for (let y = base; y <= wallTop + 1; y++) {
          let c
          if (y <= base + 2) c = y === base ? C.marbleShade : C.marble
          else if (y === wallTop) c = C.tileBand
          else if (y === wallTop + 1) c = along % 2 ? C.tileLit : C.tile
          else if (y >= base + 4 && y <= base + 5 && along % 3 === 1) c = C.tileDeep // the windows
          else c = (along + y) % 2 ? C.tile : C.tileLit
          w.set(x, y, z, c, D)
        }
      } else if (d > 6.6) w.set(x, wallTop, z, d > a - 2 ? C.leadMid : C.lead, D) // the lead roof round the drum
    }
  // A door on each side, under a small porch (north and east are seen)
  for (const [nx, nz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    for (let s = -1; s <= 1; s++)
      for (let y = base; y <= base + 4; y++) {
        const x = cx + nx * a + nz * s, z = cz + nz * a + nx * s
        w.set(x, y, z, y === base + 4 ? C.gold : s === 0 && y <= base + 3 ? C.wood : y <= base + 3 ? C.marbleShade : C.tile, D)
        // The porch: a lead roof on two columns
        const px = x + nx, pz = z + nz
        if (Math.abs(s) === 1 && y < base + 4) w.set(px, y, pz, C.marble, D)
        if (y === base + 4) w.set(px, y, pz, C.lead, D)
      }
  }
  // The drum: blue tile with sixteen windows, under a pale band
  const r = 6.5, drum0 = wallTop + 1, drum1 = drum0 + 4
  for (let x = cx - 7; x <= cx + 7; x++)
    for (let z = cz - 7; z <= cz + 7; z++) {
      const d = Math.hypot(x - cx, z - cz)
      if (d > r) continue
      const k = Math.round(((Math.atan2(z - cz, x - cx) + Math.PI) / (2 * Math.PI)) * 32)
      for (let y = drum0; y <= drum1; y++) {
        const win = y >= drum0 + 1 && y <= drum0 + 2 && k % 2 === 0
        w.set(x, y, z, y === drum1 ? C.tileBand : win ? C.tileDeep : (k + y) % 2 ? C.tile : C.tileLit, D)
      }
    }
  // The gold dome, a little pointed, ribbed, catching the first light
  const dr = 6.8, dh = 9, d0 = drum1 + 1
  let peak = d0
  for (let x = cx - 7; x <= cx + 7; x++)
    for (let z = cz - 7; z <= cz + 7; z++) {
      const d = Math.hypot(x - cx, z - cz)
      if (d > dr) continue
      const top = d0 + Math.round(dh * Math.pow(1 - (d / dr) ** 2, 0.62))
      peak = Math.max(peak, top)
      const rib = Math.round(((Math.atan2(z - cz, x - cx) + Math.PI) / (2 * Math.PI)) * 24) % 4 === 0
      const east = z - cz // the side toward the dawn shines
      for (let y = Math.max(d0, top - 2); y <= top; y++)
        w.set(x, y, z, rib ? C.goldMid : east > 3.5 ? C.goldHi : east < -3 ? C.goldMid : C.gold, D)
    }
  // The finial and its crescent
  for (let y = peak + 1; y <= peak + 3; y++) w.set(cx, y, cz, y === peak + 2 ? C.goldHi : C.gold, D)
  for (const dz of [-1, 1]) {
    w.set(cx, peak + 4, cz + dz, C.gold, D)
    w.set(cx, peak + 5, cz + dz, C.gold, D)
  }
}

/** The Dome of the Chain: an open pavilion of columns under a small lead dome, east of the Dome of the Rock. */
function domeOfTheChain(w) {
  const D = 'domeOfTheChain', { x: cx, z: cz } = CHAIN, base = PLAT.top + 1
  for (let x = cx - 3; x <= cx + 3; x++)
    for (let z = cz - 3; z <= cz + 3; z++) {
      const d = oct(x - cx, z - cz)
      if (d > 3) continue
      if (d > 2 && (x + z) % 2 === 0) for (let y = base; y <= base + 3; y++) w.set(x, y, z, C.marble, D)
      w.set(x, base + 4, z, d > 2 ? C.tile : C.lead, D)
    }
  for (let x = cx - 2; x <= cx + 2; x++)
    for (let z = cz - 2; z <= cz + 2; z++) {
      const d = Math.hypot(x - cx, z - cz)
      if (d > 2.2) continue
      const top = base + 5 + Math.round(2 * Math.sqrt(1 - (d / 2.3) ** 2))
      for (let y = base + 5; y <= top; y++) w.set(x, y, z, d < 1 ? C.leadHi : (x - cx) + (z - cz) > 0 ? C.lead : C.leadMid, D)
    }
  w.set(cx, base + 8, cz, C.gold, D)
}

// ------------------------------------------------------------------ the Qibli mosque

/** Stone walls with tall arched windows, warm from inside: `along` runs round the face. */
function qibliWall(along, y, top, every = 4) {
  if (y === top) return { c: C.stoneShade }
  if (y === 0) return { c: C.stoneDark }
  const k = ((along % every) + every) % every
  if (k === 2 && y >= 3 && y <= top - 3) return { c: y === top - 3 ? C.warmDim : C.warm, glow: true }
  if (k === 2 && y === top - 2) return { c: C.stoneLit } // the arch over it
  return { c: (along + y) % 5 === 0 ? C.course : C.stone }
}

function qibli(w) {
  const Q = 'qibli', { x0, x1, z0, z1, nave0, nave1 } = QIBLI
  const aisleTop = 7, naveTop = 10
  // The hall: aisles each side of the taller nave
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++) {
      const inNave = z >= nave0 && z <= nave1
      const top = inNave ? naveTop : aisleTop
      const face = x === x0 || x === x1 || z === z0 || z === z1 || (inNave && (z === nave0 || z === nave1))
      if (face)
        for (let y = 0; y <= top; y++) {
          const along = z === z0 || z === z1 ? x : z
          const { c, glow } = qibliWall(along, y, top, inNave && x !== x0 && x !== x1 ? 3 : 4)
          w.set(x, y, z, c, Q, glow)
        }
      // Pitched lead roofs along the hall: one over the nave, one over each aisle
      const [r0, r1] = inNave ? [nave0, nave1] : z < nave0 ? [z0, nave0 - 1] : [nave1 + 1, z1]
      const mid = (r0 + r1) / 2, half = (r1 - r0) / 2
      const rise = Math.round(((half - Math.abs(z - mid)) / half) * 3)
      for (let y = top + 1; y <= top + 1 + rise; y++) w.set(x, y, z, y === top + 1 + rise ? (rise === 3 ? C.leadHi : C.lead) : C.leadMid, Q)
    }
  // The square base of the dome rises over the nave near the qibla wall, then the drum and the dome
  const { x: dx, z: dz } = QDOME
  w.fill(dx - 5, dx + 5, naveTop + 1, naveTop + 3, dz - 5, dz + 5, (x, y, z) => {
    const edge = Math.abs(x - dx) === 5 || Math.abs(z - dz) === 5
    return edge ? (y === naveTop + 3 ? C.stoneShade : (x + z) % 3 === 0 ? C.course : C.stone) : null
  }, Q)
  w.fill(dx - 4, dx + 4, naveTop + 3, naveTop + 3, dz - 4, dz + 4, C.leadMid, Q)
  const r = 4.6, drum0 = naveTop + 4
  for (let x = dx - 5; x <= dx + 5; x++)
    for (let z = dz - 5; z <= dz + 5; z++) {
      const d = Math.hypot(x - dx, z - dz)
      if (d > r) continue
      const k = Math.round(((Math.atan2(z - dz, x - dx) + Math.PI) / (2 * Math.PI)) * 20)
      w.set(x, drum0, z, k % 2 === 0 ? C.warm : C.stone, Q, k % 2 === 0)
      const top = drum0 + 1 + Math.round(5 * Math.sqrt(1 - (d / (r + 0.3)) ** 2))
      const lit = (x - dx) + (z - dz)
      for (let y = drum0 + 1; y <= top; y++) w.set(x, y, z, d < 1.3 ? C.leadHi : lit > 2 ? C.leadHi : lit > -2 ? C.lead : C.leadMid, Q)
    }
  const peak = drum0 + 6
  for (let y = peak + 1; y <= peak + 2; y++) w.set(dx, y, dz, C.gold, Q)
  w.set(dx, peak + 3, dz - 1, C.gold, Q)
  w.set(dx, peak + 3, dz + 1, C.gold, Q)
  // The nave's north gable above the porch, with a round window
  for (let y = aisleTop + 1; y <= naveTop; y++)
    for (let z = nave0; z <= nave1; z++) {
      const rw = Math.hypot(z - (nave0 + nave1) / 2, y - (naveTop - 1)) <= 1.2
      w.set(x1, y, z, rw ? C.warm : C.stone, Q, rw)
    }
  porch(w)
}

/** The porch across the north front: seven arches, the middle one widest, a lantern in each. */
function porch(w) {
  const Q = 'qibli', { x1, z0, z1 } = QIBLI
  const px0 = x1 + 1, px1 = x1 + 3, top = 6
  const mid = Math.round((z0 + z1) / 2)
  // Bays along z: piers one block wide, openings two (the middle one three)
  const opening = (z) => {
    const d = z - mid
    if (Math.abs(d) <= 1) return { center: true, lamp: d === 0 }
    const off = Math.abs(d) - 2 // blocks from the middle bay's pier
    if (z <= z0 || z >= z1 || off % 3 === 0) return null
    return { center: false, lamp: off % 3 === 1 }
  }
  for (let x = px0; x <= px1; x++)
    for (let z = z0; z <= z1; z++)
      for (let y = 0; y <= top + 1; y++) {
        if (x < px1) {
          // Behind the front: the porch's roof, and its closed ends
          if (y === top || ((z === z0 || z === z1) && y < top)) w.set(x, y, z, z === z0 || z === z1 ? C.stone : C.stoneShade, Q)
          continue
        }
        const o = opening(z), openTop = o?.center ? 4 : 3
        let c
        if (y === top + 1) c = z % 2 ? C.stoneShade : null // the parapet's crenellations
        else if (y === top) c = C.stoneShade
        else if (o && y <= openTop) c = o.lamp && y === openTop - 1 ? C.lamp : C.porch
        else if (o && y === openTop + 1) c = C.stoneLit // the arch's point
        else c = (z + y) % 4 === 0 ? C.course : C.stone
        if (c) w.set(x, y, z, c, Q, c === C.lamp)
      }
}

// ------------------------------------------------------------------ al-Kas and the minarets

/** Al-Kas: a round basin with a low rim and a spout in the middle, stone seats with taps round it. */
function kas(w) {
  const K = 'kas', { x: cx, z: cz } = KAS
  for (let x = cx - 6; x <= cx + 6; x++)
    for (let z = cz - 6; z <= cz + 6; z++) {
      const d = Math.hypot(x - cx, z - cz)
      if (d <= 3.2) w.set(x, 0, z, d > 2.4 ? C.marble : hash(x, z) < 0.3 ? C.waterLit : C.water, K)
      else if (d > 4.4 && d <= 5.2 && Math.round(Math.atan2(z - cz, x - cx) * 3) % 2 === 0) w.set(x, 0, z, C.stoneLit, K) // the seats
    }
  w.set(cx, 1, cz, C.marble, K)
  w.set(cx, 2, cz, C.marbleShade, K)
}

/**
 * A Mamluk minaret: a square stone shaft in bands, a balcony on stone brackets, a narrower round
 * upper storey, a second balcony, and a small lead dome with a gold finial.
 */
function minaret(w, x, z, top, name) {
  const M = name
  const shaft1 = top - 12, upper1 = top - 5
  for (let y = 0; y <= shaft1; y++) {
    const band = y % 5 === 0
    w.fill(x - 1, x + 1, y, y, z - 1, z + 1, (xx, yy, zz) => {
      const win = !band && y % 5 === 3 && ((xx === x && Math.abs(zz - z) === 1) || (zz === z && Math.abs(xx - x) === 1))
      return band ? C.stoneShade : win ? C.win : C.stone
    }, M)
  }
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) w.set(x + dx, shaft1 + 1, z + dz, Math.abs(dx) === 2 || Math.abs(dz) === 2 ? C.stoneLit : C.stoneShade, M)
  for (let y = shaft1 + 2; y <= upper1; y++) {
    w.set(x, y, z, C.stone, M)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.set(x + dx, y, z + dz, y === upper1 ? C.stoneShade : y % 3 === 0 ? C.win : C.stoneLit, M)
  }
  for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) w.set(x + dx, upper1 + 1, z + dz, C.stoneLit, M)
  for (let y = upper1 + 1; y <= upper1 + 2; y++) w.set(x, y, z, C.stone, M)
  // The lantern at the top is lit, the call to Fajr given from here
  w.set(x + 1, upper1 + 2, z, C.lamp, M, true)
  w.set(x, upper1 + 2, z + 1, C.lamp, M, true)
  for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) w.set(x + dx, upper1 + 3, z + dz, C.lead, M)
  w.set(x, upper1 + 4, z, C.leadHi, M)
  for (let y = upper1 + 5; y <= top; y++) w.set(x, y, z, C.gold, M)
}

// ------------------------------------------------------------------ the people

/**
 * Worshippers walking across the courtyard to the Qibli's porch for Fajr, the two of us among them,
 * and doves by al-Kas (people.js).
 */
function walkers() {
  const door = QIBLI.x1 + 4.5
  // Lines there and back: [x0, z0] to [x1, z1], how many walk it
  const lines = [
    [[36, 21], [door, 21], 4], [[30, 35], [door, 26], 3], [[34, 8], [door, 15], 3], [[13, 8], [door, 18], 2],
    [[33, -12], [33, -30], 2], [[-4, -20], [-4, 4], 1], [[door, 30], [door, 13], 2],
  ]
  return crowd([
    ...walkersOn(lines, WORSHIPPER, 5),
    ...us([34, 28.5], [door + 1, 28.5], [0, -1]), // her on his right, walking south to the porch
    ...birds(8, KAS.x, KAS.z, 6.2),
  ])
}
