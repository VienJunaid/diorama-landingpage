import { Color, DataTexture, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, NearestFilter, PlaneGeometry, SRGBColorSpace, Vector2 } from 'three'
import { hash } from '../engine/scene/pixels.js'
import { VoxelWorld } from './voxels.js'

/*
 * Masjid al-Haram round the Kaaba diorama, as a backdrop in voxels: a ring of the mosque standing
 * outside the glass box, mostly solid, fading out toward the screen's sides and bottom so it has no
 * hard edge. From the mataf outward:
 *
 * - the white marble plaza, level with the diorama's floor (one flat picture, not blocks);
 * - the Ottoman portico: a grey stone arcade with golden-brown pointed arches and a row of small
 *   grey domes on its roof, all the way round;
 * - the Saudi portico (the mataf expansion): four storeys of white marble arcades with gold rails,
 *   and the first expansion building behind it with rows of windows;
 * - tall white minarets with balconies and gold crescents, and the clock tower;
 * - the great expansion, the outermost layer: two terraces of cream stone with tall arched windows
 *   and rows of domes on the roofs;
 * - far behind, pale rocky hills in big blocks, peeking over the roofs.
 *
 * Only what the camera can see is written (see mass()), so the larger rings stay about as cheap as
 * the old, smaller ones.
 *
 * The camera looks from the front-right, so at the front and on the right the ring keeps only the
 * low Ottoman arcade; the tall storeys step down toward that side and do not hide the Kaaba.
 * Colours follow the 2D Kaaba scene (js/engine/scene/backgrounds/kaaba.js).
 *
 * It is not part of the diorama's world: the camera frames the glass box, and the ring runs off the
 * screen behind it. It is drawn on its own canvas behind the glass walls' boxes (main.js), so the
 * boxes stand in front of it while the Kaaba stands in front of them. The fade is done in the
 * shader from the fragment's place on screen; a depth pass first keeps the ring's own faces from
 * showing through one another.
 */

const C = {
  otStone: '#8f8b86', otStoneDark: '#6f6b67', otDome: '#a3a3aa', otDomeHi: '#c4c4ca', otArch: '#b98c52', otArchLit: '#d8ad6a', otOpen: '#3a2e26', otCornice: '#b5b0a8',
  exWhite: '#f3f2ee', exShade: '#d9d7d1', exOpen: '#2d2a2e', exRail: '#e6e3dc', exGold: '#c9a14a',
  minLit: '#f7f4ec', minShade: '#d6d0c4', minBalcony: '#e8e3d8', gold: '#d9b25a',
  marble: '#f7f7f4', marble2: '#eeeeea', tile: '#e4e3de',
  xaStone: '#ece6da', xaShade: '#d3ccbe', xaGlass: '#7f93a8', xaGold: '#c9a14a', xaRoof: '#f4f1ea',
  hill: '#b5aaa6', hillShade: '#a69c9a', hillRock: '#aba09c', hillFar: '#c2c2c8', hillFarShade: '#b5b6be',
  tower: '#d8d2c6', towerShade: '#bdb6a8', towerGlass: '#8fa3ba', clock: '#f4f2ea', clockRim: '#2f7a52', clockHand: '#2a2420',
}
const OPACITY = 0.88

const INNER = 36 // the diorama's floor runs to here; the plaza starts outside it
const PLAZA = 118
const HILL_BLOCK = 3 // the hills' blocks, in voxels
/** The clock tower's foot, south of the mosque, between the first and the great expansion. */
const TOWER = { x: -15, z: -90 }
const nearTower = (x, z) => Math.abs(x - TOWER.x) <= 16 && Math.abs(z - TOWER.z) <= 16
/** Rounded-square distance from the centre (the porticoes' plan), and the angle round it. */
const squircle = (x, z, p) => (Math.abs(x) ** p + Math.abs(z) ** p) ** (1 / p)
/** How many of the tall storeys stand here: none at the front and right (x + z large), all four behind. */
const storeys = (x, z) => Math.max(0, Math.min(4, Math.ceil((26 - (x + z)) / 8)))

export function buildHaram() {
  const w = new VoxelWorld()
  ottoman(w)
  saudi(w)
  expansion(w)
  minarets(w)
  clockTower(w)
  const root = w.build()
  // The hills, far off, in blocks three times the size
  const hw = new VoxelWorld()
  hills(hw)
  const hillRoot = hw.build()

  const uRes = { value: new Vector2(1, 1) }
  // The fade: full in the middle, gone at the screen's left and right edges and its bottom
  const fade = `
    uniform vec2 uRes;
    float haramFade() {
      vec2 f = gl_FragCoord.xy / uRes;
      float side = 1.0 - smoothstep(0.6, 0.97, abs(f.x * 2.0 - 1.0));
      float bottom = smoothstep(0.03, 0.22, f.y);
      return side * bottom;
    }
  `
  const withFade = (material, tail) => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uRes = uRes
      shader.fragmentShader = fade + shader.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${tail}`)
    }
    return material
  }
  const look = withFade(new MeshLambertMaterial({ transparent: true, opacity: OPACITY, depthWrite: false }), 'gl_FragColor.a *= haramFade();')
  // Depth only, where the ring is nearly solid: its nearest face wins, so it reads as solid building
  const depth = withFade(new MeshBasicMaterial({ colorWrite: false }), 'if (haramFade() < 0.97) discard;')

  const meshes = []
  const add = (scale) => (m) => {
    if (!m.isInstancedMesh) return
    m.material = look
    m.renderOrder = 1
    const pre = new InstancedMesh(m.geometry, depth, m.count)
    pre.instanceMatrix = m.instanceMatrix
    m.scale.setScalar(scale)
    pre.scale.setScalar(scale)
    meshes.push(pre, m)
  }
  root.traverse(add(1))
  hillRoot.traverse(add(HILL_BLOCK))

  // The plaza: one flat picture of marble, a pixel per voxel, rather than tens of thousands of blocks
  const map = plazaTexture()
  const floor = new PlaneGeometry(2 * PLAZA + 1, 2 * PLAZA + 1).rotateX(-Math.PI / 2).translate(0, -0.5, 0)
  const floorLook = new Mesh(floor, withFade(new MeshLambertMaterial({ map, transparent: true, opacity: OPACITY, depthWrite: false, alphaTest: 0.5 }), 'gl_FragColor.a *= haramFade();'))
  floorLook.renderOrder = 1
  const floorDepth = new Mesh(floor, withFade(new MeshBasicMaterial({ map, colorWrite: false, alphaTest: 0.5 }), 'if (haramFade() < 0.97) discard;'))
  meshes.push(floorDepth, floorLook)
  return {
    meshes,
    /** The render's size in pixels, for the fade. */
    resize(width, height) {
      uRes.value.set(width, height)
    },
  }
}

// ------------------------------------------------------------------ the plaza

/** The plaza's marble, a texel per voxel: x runs along the picture's width, z down its height. */
function plazaTexture() {
  const size = 2 * PLAZA + 1, data = new Uint8Array(size * size * 4), c = new Color()
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = i - PLAZA, z = PLAZA - j // the plane's first row lies at +z
      const o = (j * size + i) * 4
      if (squircle(x, z, 3) > PLAZA) continue // outside it: clear
      c.set(x % 6 === 0 || z % 6 === 0 ? C.tile : hash(x, z) < 0.25 ? C.marble2 : C.marble)
      data.set([c.r * 255, c.g * 255, c.b * 255, 255], o)
    }
  const t = new DataTexture(data, size, size)
  t.magFilter = t.minFilter = NearestFilter
  t.colorSpace = SRGBColorSpace
  t.needsUpdate = true
  return t
}

/**
 * A building's mass on the plan: `top(x, z)` is its roof height there, or -1 where it does not
 * stand. Only the voxels the camera could see are written: the roof, and a column's sides down to
 * the lower of its +x and +z neighbours (its inside is never set, which keeps the big rings cheap).
 */
function mass(w, x0, x1, z0, z1, top, color) {
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++) {
      const t = top(x, z)
      if (t < 0) continue
      const low = Math.min(top(x + 1, z), top(x, z + 1))
      for (let y = Math.max(0, low < 0 ? 0 : low); y <= t; y++) {
        const c = color(x, y, z, t)
        if (c) w.set(x, y, z, c, 'haram')
      }
    }
}

// ------------------------------------------------------------------ the Ottoman portico

/** A grey stone arcade round the mataf, arches facing in, with a small dome over every bay. */
function ottoman(w) {
  const r0 = 44, r1 = 51, p = 6, bay = 5
  for (let x = -r1 - 1; x <= r1 + 1; x++)
    for (let z = -r1 - 1; z <= r1 + 1; z++) {
      const d = squircle(x, z, p)
      if (d < r0 || d > r1) continue
      const s = Math.round(Math.atan2(z, x) * r0), k = ((s % bay) + bay) % bay
      const face = d < r0 + 1 // the inner face, toward the Kaaba
      for (let y = 0; y <= 8; y++) {
        let c = C.otStone
        if (face && y <= 6) {
          if (k >= 1 && k <= 3 && y <= 4) c = C.otOpen
          else if ((y === 5 && (k === 1 || k === 3)) || (y === 6 && k === 2)) c = C.otArchLit
          else if (y === 5 && k === 2) c = C.otOpen
          else if (k === 0 && y <= 4) c = C.otStoneDark // the piers
        }
        if (y === 7) c = C.otCornice
        w.set(x, y, z, c, 'haram')
      }
    }
  // A dome over each bay, on the roof's middle line
  const done = new Set()
  for (let i = 0; i < 2 * Math.PI * 48; i++) {
    const a = i / 48
    if (Math.round(a * r0) % bay !== 2) continue
    // March out from the centre to the roof's middle line at this angle
    let r = r0
    while (squircle(Math.cos(a) * r, Math.sin(a) * r, p) < (r0 + r1) / 2) r += 0.25
    const cx = Math.round(Math.cos(a) * r), cz = Math.round(Math.sin(a) * r)
    if (done.has(`${cx},${cz}`)) continue
    done.add(`${cx},${cz}`)
    w.fill(cx - 1, cx + 1, 9, 9, cz - 1, cz + 1, C.otDome, 'haram')
    w.set(cx, 10, cz, C.otDomeHi, 'haram')
    w.set(cx, 11, cz, C.gold, 'haram')
  }
}

// ------------------------------------------------------------------ the Saudi portico

/** Four storeys of white marble arcades in a ring, and the first expansion building behind it. */
function saudi(w) {
  const r0 = 57, r1 = 64, level = 6, bay = 6
  mass(w, -r1 - 1, r1 + 1, -r1 - 1, r1 + 1,
    (x, z) => { const d = squircle(x, z, 3), n = storeys(x, z); return d < r0 || d > r1 || !n ? -1 : n * level },
    (x, y, z, top) => {
      const s = Math.round(Math.atan2(z, x) * r0), k = ((s % bay) + bay) % bay
      const face = squircle(x, z, 3) < r0 + 1
      const ly = y % level
      if (y === top) return C.exRail // the parapet
      let c = (x + z + y) % 7 === 0 ? C.exShade : C.exWhite
      if (face) {
        if (ly === 0) c = C.exRail // each storey's floor edge
        else if (ly === 1 && k !== 0) c = C.exGold // its gold rail
        else if (k >= 1 && k <= 4 && ly >= 2 && ly <= 4) c = C.exOpen
        else if (ly === 5 && (k === 2 || k === 3)) c = C.exOpen // the arch's crown
        else if (k === 0) c = C.exShade
      }
      return c
    })
  // The first expansion behind it: plain stone with rows of dark windows
  const e0 = 74, e1 = 84
  mass(w, -e1 - 1, e1 + 1, -e1 - 1, e1 + 1,
    (x, z) => { const d = squircle(x, z, 3), n = storeys(x, z); return d < e0 || d > e1 || n < 2 || nearTower(x, z) ? -1 : 6 + n * 5 },
    (x, y, z, top) => {
      if (y === top) return C.exWhite
      const face = squircle(x, z, 3) < e0 + 1
      const s = Math.round(Math.atan2(z, x) * e0)
      if (face && y % 6 >= 2 && y % 6 <= 4 && ((s % 4) + 4) % 4 !== 0 && y < top - 1) return C.exOpen
      return C.exShade
    })
}

// ------------------------------------------------------------------ the great expansion

/**
 * The outermost layer: the great northern expansion (King Abdullah's), wrapping round the back. Two
 * terraces of cream stone, the front one lower; tall arched windows of blue-grey glass between gold
 * bands, and a row of small white domes along each roof. It steps down to nothing at the front and
 * right like the rings inside it, and leaves room for the clock tower.
 */
function expansion(w) {
  const a0 = 94, a1 = 100, b1 = 107, bay = 7
  const n = (x, z) => storeys(x, z)
  mass(w, -b1 - 1, b1 + 1, -b1 - 1, b1 + 1,
    (x, z) => {
      const d = squircle(x, z, 3), k = n(x, z)
      if (d < a0 || d > b1 || k < 2 || nearTower(x, z)) return -1
      return d <= a1 ? 8 + k * 5 : 10 + k * 5
    },
    (x, y, z, top) => {
      const d = squircle(x, z, 3)
      const r = d <= a1 ? a0 : a1
      const face = d < r + 1 // facing in, toward the Kaaba
      const s = Math.round(Math.atan2(z, x) * r), k = ((s % bay) + bay) % bay
      if (y === top) return C.xaRoof
      if (y === top - 1) return C.xaGold // the band under the roof
      if (!face) return (x + z + y) % 9 === 0 ? C.xaShade : C.xaStone
      const ly = y % 8
      if (ly === 0) return C.xaGold // a gold band at every floor
      if (k === 0) return C.xaShade // the piers
      if (ly >= 2 && ly <= 6 && k >= 2 && k <= 5) return ly === 6 && (k === 2 || k === 5) ? C.xaStone : C.xaGlass // a tall arched window
      return C.xaStone
    })
  // A row of small domes along each terrace's roof, at the back
  const done = new Set()
  for (const [r, at] of [[(a0 + a1) / 2, (k) => 8 + k * 5], [(a1 + b1) / 2, (k) => 10 + k * 5]])
    for (let i = 0; i < 2 * Math.PI * 90; i++) {
      const a = i / 90
      let rr = r * 0.7
      while (squircle(Math.cos(a) * rr, Math.sin(a) * rr, 3) < r) rr += 0.25
      const cx = Math.round(Math.cos(a) * rr), cz = Math.round(Math.sin(a) * rr)
      if (Math.round(a * r) % 9 !== 0 || done.has(`${cx},${cz}`)) continue
      const k = n(cx, cz)
      if (k < 2 || nearTower(cx, cz)) continue
      done.add(`${cx},${cz}`)
      const y = at(k) + 1
      w.fill(cx - 1, cx + 1, y, y, cz - 1, cz + 1, C.otDomeHi, 'haram')
      w.set(cx, y + 1, cz, C.minLit, 'haram')
      w.set(cx, y + 2, cz, C.gold, 'haram')
    }
}

// ------------------------------------------------------------------ the hills

/**
 * The rocky hills Makkah sits among, far behind the mosque: hazy brown-grey, paler the further
 * they are, so they read as distance rather than as one more wall. Only round the back.
 */
function hills(w) {
  const r0 = 116, r1 = 150, B = HILL_BLOCK
  const height = (i, k) => {
    const x = i * B, z = k * B, d = Math.hypot(x, z)
    // Only straight behind, where they peek over the roofs between the minarets and the clock tower
    if (d < r0 || d > r1 || x + z > -80 || Math.abs(x - z) > 150) return -1
    const ridge = Math.sin(x * 0.08 + 0.5) * Math.cos(z * 0.07) + 0.5 * Math.sin((x + 2 * z) * 0.05 + 1.3)
    const rise = (d - r0) / (r1 - r0)
    return Math.max(0, Math.round((6 + rise * 14 + ridge * 5) / B))
  }
  const n = Math.ceil(r1 / B)
  mass(w, -n, n, -n, n, height, (i, y, k, top) => {
    const far = (Math.hypot(i, k) * B - r0) / (r1 - r0)
    if (y === top) return far > 0.5 ? C.hillFar : hash(i, k + y) < 0.3 ? C.hillRock : C.hill
    return far > 0.5 ? C.hillFarShade : C.hillShade
  })
}

// ------------------------------------------------------------------ minarets and the clock tower

function minarets(w) {
  // Round the back half of the ring, where they do not stand in front of the Kaaba
  for (const deg of [132, 165, 195, 225, 242, 290, 318]) {
    const a = (deg * Math.PI) / 180, r = 70
    const mx = Math.round(Math.cos(a) * r), mz = Math.round(Math.sin(a) * r)
    w.fill(mx - 2, mx + 2, 0, 12, mz - 2, mz + 2, (x, y) => (y === 12 ? C.minBalcony : C.minShade), 'haram') // the base
    for (let y = 13; y <= 48; y++)
      w.fill(mx - 1, mx + 1, y, y, mz - 1, mz + 1, (x, yy, z) => ((x + z + yy) % 5 === 0 ? C.minShade : C.minLit), 'haram')
    for (const by of [22, 34, 46]) // balconies
      for (let x = mx - 2; x <= mx + 2; x++)
        for (let z = mz - 2; z <= mz + 2; z++) if (Math.abs(x - mx) + Math.abs(z - mz) < 4) w.set(x, by, z, C.minBalcony, 'haram')
    w.fill(mx - 1, mx + 1, 49, 50, mz - 1, mz + 1, C.gold, 'haram') // the cap
    w.fill(mx, mx, 51, 54, mz, mz, C.gold, 'haram') // the spire
    w.set(mx - 1, 56, mz, C.gold, 'haram') // the crescent
    w.set(mx + 1, 56, mz, C.gold, 'haram')
    w.set(mx - 1, 55, mz, C.gold, 'haram')
    w.set(mx + 1, 55, mz, C.gold, 'haram')
    w.set(mx, 54, mz, C.gold, 'haram')
  }
}

/**
 * The clock tower, south of the mosque. The Kaaba's door faces the viewer (north-east), so south
 * lies behind it; the tower stands back and to the right (south-west), where the whole of it, clock
 * faces and crescent, fits on screen. Straight behind, it would run off the top.
 */
function clockTower(w) {
  const cx = TOWER.x, cz = TOWER.z
  const shell = (x0, x1, y0, y1, z0, z1, color) => {
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++)
        for (let z = z0; z <= z1; z++) if (x === x0 || x === x1 || z === z0 || z === z1 || y === y1) w.set(x, y, z, color(x, y, z), 'haram')
  }
  // The hotel towers at its foot
  shell(cx - 13, cx + 13, 0, 14, cz - 13, cz + 13, (x, y, z) => (y % 5 === 0 ? C.towerShade : (x + z) % 3 === 0 ? C.towerGlass : C.tower))
  // The shaft
  shell(cx - 8, cx + 8, 15, 44, cz - 8, cz + 8, (x, y, z) => ((x + z) % 4 === 0 ? C.towerShade : y % 8 === 0 ? C.towerGlass : C.tower))
  // The clock faces on the two sides the camera sees: a green rim round a white face with two hands
  for (const side of ['x', 'z'])
    for (let dy = -7; dy <= 7; dy++)
      for (let du = -7; du <= 7; du++) {
        const d = Math.hypot(du, dy)
        if (d > 7.4) continue
        const hand = (du === 0 && dy >= 0 && dy <= 5) || (dy === 0 && du >= 0 && du <= 3)
        const c = d > 6.2 ? C.clockRim : hand ? C.clockHand : C.clock
        if (side === 'x') w.set(cx + 9, 36 + dy, cz - du, c, 'haram')
        else w.set(cx + du, 36 + dy, cz + 9, c, 'haram')
      }
  // The crown stepping in, the gold spire and the crescent
  shell(cx - 6, cx + 6, 45, 48, cz - 6, cz + 6, () => C.tower)
  shell(cx - 3, cx + 3, 49, 51, cz - 3, cz + 3, () => C.gold)
  w.fill(cx, cx, 52, 55, cz, cz, C.gold, 'haram')
  for (const [dx, dy] of [[-2, 57], [2, 57], [-2, 58], [2, 58], [-1, 56], [1, 56], [0, 56]]) w.set(cx + dx, dy, cz, C.gold, 'haram')
}
