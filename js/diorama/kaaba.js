import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshLambertMaterial } from 'three'
import { hash } from '../engine/scene/pixels.js'
import { buildHaram } from './haram.js'

/*
 * The second diorama: the Kaaba at midday, alone on the white marble of the mataf, with pilgrims
 * walking tawaf round it. Shown on the home page when its background is the Kaaba scene
 * (kaaba-dhuhr), in place of the Al-Farooq courtyard.
 *
 * It is only to be looked at: nothing here is a menu object, and nothing is played for effect.
 * The Kaaba in its black kiswah with the gold hizam, the gold-curtained door raised off the floor,
 * the raised white lower wrap, the Black Stone in its silver frame at the corner to the door's
 * left, the gold rain spout (mizab) over Hijr Ismail, the low white semicircle of Hijr Ismail on
 * that side, and Maqam Ibrahim, the small gold-and-glass enclosure in front of the door.
 *
 * Colours follow the 2D Kaaba scene (js/engine/scene/backgrounds/kaaba.js). The two of us walk the
 * tawaf together in white (an exception to the couple rule, noted in CLAUDE.md). Faces are plain.
 *
 * Axes: x to the right, y up, z toward the viewer; the floor's surface is y = -1. The door faces
 * the viewer (+z); Hijr Ismail is on the right (+x).
 */

const C = {
  kiswa: '#16141a', weave: '#221e27',
  hizam: '#c9a14a', hizamHi: '#ecca78', hizamDark: '#8a6a2a',
  wrap: '#f5f4f0', wrapShade: '#dedcd6', base: '#a88a4a', roof: '#bdb8ae',
  silver: '#cfd2d8', stone: '#2a1d1f',
  marble: '#f7f7f4', marble2: '#eeeeea', tile: '#e4e3de', band: '#d9cdb6',
  hijr: '#f3f2ee', hijrCap: '#ffffff', hijrFloor: '#ecebe6',
  glass: '#d8eef0', glassShade: '#b8d6da',
}
const PILGRIM = {
  ihram: ['#f6f5f1', '#efede7', '#f2f0ea'],
  skin: ['#e2b793', '#c99a74', '#a8785a', '#8a5c40', '#f0cba8', '#6b4632'],
  abaya: ['#1a181c', '#1a181c', '#22202a', '#2c3448', '#4a3a30', '#5a5a62', '#f4f1ea'],
  hijab: ['#1a181c', '#f4f1ea', '#c9b8a8', '#8a6a6a', '#3a4a5a', '#e8e0d4'],
}
const US = {
  him: ['#f6f5f1', '#f6f5f1', '#f6f5f1', '#e2b793'], // white ihram, plain face
  her: ['#f4f1ea', '#f4f1ea', '#f4f1ea', '#efe6d6'], // white abaya, cream hijab
}

const N = 36 // the floor runs from -N to N on x and z
/** The Kaaba's footprint and height: the door face (+z) a little longer than the Hijr face (+x). */
const K = { x0: -9, x1: 9, z0: -8, z1: 8, top: 20 }
const MAQAM = { x: -5, z: 14 }

export function buildKaaba(world) {
  floor(world)
  kaaba(world)
  hijr(world)
  maqam(world)
  const people = tawaf()
  const haram = buildHaram() // the mosque round it, behind the glass (haram.js)
  return {
    extras: [people.mesh],
    /** Drawn on the layer behind the glass walls' boxes. */
    backdrop: haram.meshes,
    resize: haram.resize,
    /** The tawaf, `t` in seconds. */
    update: people.update,
  }
}

// ------------------------------------------------------------------ floor

function floor(w) {
  for (let x = -N; x <= N; x++)
    for (let z = -N; z <= N; z++) {
      w.set(x, -1, z, marble(x, z), 'ground') // one layer: the mosque's plaza runs on all round (haram.js)
    }
}

function marble(x, z) {
  if (Math.abs(x) === N || Math.abs(z) === N) return C.band // where the mataf meets the plaza
  // Large square slabs with fine joints, and a soft vein here and there
  if (x % 6 === 0 || z % 6 === 0) return C.tile
  return hash(x, z) < 0.25 ? C.marble2 : C.marble
}

// ------------------------------------------------------------------ the Kaaba

function kaaba(w) {
  const M = 'kaaba', { x0, x1, z0, z1, top } = K
  const face = (x, z) => x === x0 || x === x1 || z === z0 || z === z1
  // The marble base (shadharwan), a step out round the foot
  for (let x = x0 - 1; x <= x1 + 1; x++)
    for (let z = z0 - 1; z <= z1 + 1; z++) if (x < x0 || x > x1 || z < z0 || z > z1) w.set(x, 0, z, C.base, M)

  for (let y = 0; y < top; y++)
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) {
        if (!face(x, z)) continue
        const along = z === z0 || z === z1 ? x : z
        let c
        if (y <= 4) c = (along + y) % 5 === 0 ? C.wrapShade : C.wrap // the raised white lower wrap
        else if (y === 13 || y === 14) c = along % 3 === 0 ? C.hizamDark : C.hizam // the hizam, with its embroidery
        else if (y === 12 || y === 15) c = C.hizamHi
        else if (y === 10 && (along + 40) % 4 === 1) c = C.hizam // small gold panels below the hizam
        else c = (along + y) % 3 === 0 ? C.weave : C.kiswa
        w.set(x, y, z, c, M)
      }
  // The roof
  w.fill(x0, x1, top, top, z0, z1, (x, y, z) => (face(x, z) ? C.kiswa : C.roof), M)

  // The door, near the Black Stone corner, raised above the floor: a gold-embroidered curtain in a gold frame
  for (let y = 4; y <= 11; y++)
    for (let x = -7; x <= -3; x++) {
      const frame = x === -7 || x === -3 || y === 4 || y === 11
      w.set(x, y, z1 + (frame ? 0 : 1), frame ? C.hizamDark : (x + y) % 2 ? C.hizam : C.hizamHi, M)
    }
  w.fill(-5, -5, 6, 9, z1 + 1, z1 + 1, C.kiswa, M) // the curtain's dark centre panel

  // The Black Stone, set in its silver frame at the corner to the door's left
  w.set(x0, 3, z1, C.stone, M)
  for (const [x, y, z] of [[x0, 2, z1], [x0, 4, z1], [x0 + 1, 3, z1], [x0, 3, z1 - 1], [x0 + 1, 2, z1], [x0, 2, z1 - 1], [x0 + 1, 4, z1], [x0, 4, z1 - 1]]) w.set(x, y, z, C.silver, M)
  w.set(x0 - 1, 3, z1 + 1, C.stone, M) // the stone stands proud of the corner, in its frame
  for (const y of [2, 4]) w.set(x0 - 1, y, z1 + 1, C.silver, M)

  // The mizab: the gold rain spout at the top of the Hijr side
  w.fill(x1 + 1, x1 + 2, top - 1, top - 1, 0, 0, C.hizamHi, M)
}

/** Hijr Ismail: a low white semicircular wall on the Kaaba's right, open at both ends. */
function hijr(w) {
  const H = 'hijr', cx = K.x1, rz = 8.5, rx = 10
  const done = new Set()
  for (let i = 0; i <= 120; i++) {
    const a = ((-75 + (150 * i) / 120) * Math.PI) / 180
    const x = Math.round(cx + rx * Math.cos(a)), z = Math.round(rz * Math.sin(a))
    const key = `${x},${z}`
    if (done.has(key)) continue
    done.add(key)
    w.set(x, 0, z, C.hijr, H)
    w.set(x, 1, z, C.hijr, H)
    w.set(x, 2, z, C.hijrCap, H)
  }
  // Its floor, a shade off the mataf's
  for (let x = K.x1 + 1; x <= cx + rx; x++)
    for (let z = -9; z <= 9; z++) {
      const inside = ((x - cx) / rx) ** 2 + (z / rz) ** 2 < 0.8
      if (inside && !done.has(`${x},${z}`)) w.set(x, -1, z, C.hijrFloor, 'ground')
    }
}

/** Maqam Ibrahim: a marble foot, a glass case in a gold lattice, and a gold crown. */
function maqam(w) {
  const Q = 'maqam', { x, z } = MAQAM
  w.fill(x - 1, x + 1, 0, 0, z - 1, z + 1, C.hijr, Q)
  for (let y = 1; y <= 3; y++)
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const corner = Math.abs(dx) === 1 && Math.abs(dz) === 1
        if (dx === 0 && dz === 0) w.set(x, y, z, y === 1 ? C.hizam : C.glassShade, Q) // the stone, in its casing
        else w.set(x + dx, y, z + dz, corner || y === 3 ? C.hizam : (dx + dz + y) % 2 ? C.glass : C.glassShade, Q)
      }
  w.fill(x - 1, x + 1, 4, 4, z - 1, z + 1, C.hizam, Q)
  w.set(x, 5, z, C.hizamHi, Q)
  w.set(x, 6, z, C.hizam, Q)
}

// ------------------------------------------------------------------ the tawaf

/**
 * About eighty pilgrims walking counter-clockwise (the Kaaba on their left) in loose rings, each
 * at their own easy pace, with the two of us side by side among them. One InstancedMesh, because
 * they move: each pilgrim is four stacked voxels, legs to head.
 */
function tawaf() {
  const rings = [21.5, 24.5, 27.5, 30.5, 33]
  const people = []
  for (const [ri, r] of rings.entries()) {
    const n = Math.round((2 * Math.PI * r) / 10.5) // spaced out so the floor still shows
    for (let i = 0; i < n; i++) {
      const h = hash(ri * 31 + i, 7)
      let colors
      if (h < 0.55) {
        const ihram = PILGRIM.ihram[i % 3]
        colors = [ihram, ihram, ihram, PILGRIM.skin[Math.floor(hash(i, ri) * PILGRIM.skin.length)]]
      } else {
        const abaya = PILGRIM.abaya[Math.floor(hash(i, ri + 9) * PILGRIM.abaya.length)]
        colors = [abaya, abaya, abaya, PILGRIM.hijab[Math.floor(hash(ri, i + 3) * PILGRIM.hijab.length)]]
      }
      people.push({
        r: r + (hash(i, ri * 5) - 0.5) * 1.6,
        a: (i / n) * Math.PI * 2 + hash(ri, i) * 0.3,
        pace: 1 + (hash(i * 7, ri) - 0.5) * 0.25, // voxels a second, give or take
        ph: hash(i, ri * 11) * 6.28,
        colors,
      })
    }
  }
  // The two of us, side by side on the second ring, walking together
  people.push({ r: 24.5, a: 4.3, pace: 1, ph: 0, colors: US.him })
  people.push({ r: 25.7, a: 4.3, pace: 25.7 / 24.5, ph: 1.5, colors: US.her }) // keeps abreast on the outside

  const mesh = new InstancedMesh(new BoxGeometry(0.95, 1, 0.95), new MeshLambertMaterial(), people.length * 4)
  mesh.name = 'pilgrims'
  const m = new Matrix4(), col = new Color()
  people.forEach((p, i) => p.colors.forEach((c, k) => mesh.setColorAt(i * 4 + k, col.set(c))))
  mesh.instanceColor.needsUpdate = true
  const place = (t) => {
    people.forEach((p, i) => {
      const a = p.a + (t * p.pace) / p.r // counter-clockwise seen from above
      const x = Math.cos(a) * p.r, z = -Math.sin(a) * p.r
      const bob = Math.abs(Math.sin(t * 4 + p.ph)) * 0.08 // an easy walk
      for (let k = 0; k < 4; k++) mesh.setMatrixAt(i * 4 + k, m.makeTranslation(x, k + bob, z))
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  place(0)
  return { mesh, update: place }
}
