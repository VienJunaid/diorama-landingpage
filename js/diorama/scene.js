import { Color, InstancedMesh, Matrix4, MeshBasicMaterial, BoxGeometry } from 'three'
import { hash } from '../engine/scene/pixels.js'

/*
 * The diorama's models, as voxels: a square slice of ground, cut like cake, with Masjid Al-Farooq
 * at the back and the courtyard in front. The masjid follows photos of the real building on 14th
 * Street: a two-storey octagonal-cornered hall in cream brick, a copper band between the storeys
 * and along the roof, three tall pointed windows under the big ribbed copper dome, a small copper
 * dome on the low front bay, a lower left wing with its own small dome, and at the right corner a
 * tower with a copper hipped roof from which the tall white lattice minaret rises.
 *
 * The courtyard holds the night market: stalls, the menu's objects (banners, the electronics
 * stall, the writing desk with its scroll, the toolbox, and the clock on the wall), trees, string lights, and the two of us, twice: one couple by
 * the fountain, one strolling the cross path.
 *
 * Axes: x to the right, y up, z toward the viewer. The courtyard's surface is y = -1.
 */

/** Colors: the real building's cream brick and copper, lit for night; the courtyard; the earth. */
export const C = {
  wall: '#e6d7b4', wallLow: '#d2be98', roof: '#c9bda3', cornice: '#f4ead2',
  archIn: '#2a2030', archGlow: '#ffcf7a', winLit: '#ffd98a', winDark: '#34283a', door: '#4a3222', frame: '#3a2a26',
  copper: '#d98a55', copperLit: '#f5a870', copperHi: '#ffcf9a', copperShade: '#a85f3a', gold: '#e8b85a',
  white: '#f4f1ea', lattice: '#d4cdc0',
  step: '#a89478', stepLine: '#7c6c58',
  pave: '#7f7264', pave2: '#8c7e6e', paveLine: '#5e5448', path: '#b3a284', pathLine: '#8a7a62',
  rim: '#d8c8a8', rimShade: '#a8987a', water: '#2f5578', waterLit: '#4f7fa8', spark: '#cfe8ff',
  earth: ['#6b5d4c', '#4f3a2b', '#4f3a2b', '#3f2e22', '#3f2e22', '#33251c', '#2a1e17'], speck: '#5e4636',
  clockFace: '#f6eedb', clockHand: '#2a1f1a', clockRim: '#3a2a26', live: '#ffd166', lampGlow: '#ffd98a',
  screen: '#5fd3b0', screenLine: '#2f7d6a', steel: '#c8ccd2', steelDark: '#7e848c', ink: '#1c2340', quill: '#f4f1ea',
  pole: '#8a8a92', cloth: '#f2ede4', clothShade: '#c9bfae', table: '#6b4a32', lamp: '#ffdca0',
  red: '#c0392b', redDark: '#8e2a20', green: '#2f7d5a', blue: '#2c3e6b', gold2: '#e6b450',
  pcb: '#2f8a4e', pcbLit: '#3fae63', chip: '#1a1a20', paper: '#f2e6c8', paperLine: '#b8a888', knob: '#a8794a',
  good: ['#e8a23a', '#d9534f', '#5cb85c', '#f0e0b0', '#8e5ab8'], bread: ['#c98a4a', '#e0b070', '#a86a30'],
  trunk: '#4a3526', leaf: '#2f5240', leafLit: '#3d6a50', leafTop: '#4c7c5c',
  bulbs: ['#ffd27a', '#ff7a6a', '#ffd27a', '#8ae0a0', '#ffd27a', '#8ab8ff'],
}

/**
 * The two of us, from the dashboard's Atlanta art (vien-atlanta, wife-atlanta), with plain faces:
 * him in a white thobe under a dark vest, dark trousers, a black cap; her in a cream coat and a
 * pink hijab.
 */
const HIM = { trousers: '#2c2c35', thobe: '#f4f2ee', vest: '#1b1a20', skin: '#e2b793', cap: '#1d1b20' }
const HER = { coat: '#efe6d6', hijab: '#c98a8f', hijabShade: '#a86d73', skin: '#e2b793' }

const N = 36 // the ground runs from -N to N on x and z
const DEPTH = 7 // layers of earth under the paving

/** The masjid's parts, as footprints: x0..x1, z0..z1, with the corners cut off by `cut` voxels. */
const HALL = { x0: -14, x1: 14, z0: -34, z1: -14, cut: 3 }
const FRONT_BAY = { x0: -8, x1: 8, z0: -14, z1: -11, cut: 0 }
const WING = { x0: -33, x1: -15, z0: -32, z1: -16, cut: 2 }
const TOWER = { x0: 15, x1: 21, z0: -22, z1: -16, cut: 2 }
/** The front of the masjid, where the courtyard begins. */
const FRONT = FRONT_BAY.z1

/** The star fountain, in the middle of the courtyard (between the masjid's step and the front edge). */
const FOUNTAIN = { x: 0, z: Math.round((FRONT + 2 + N) / 2), r: 9 }
/** The paved ring round the fountain, from the rim out to this radius. */
const RING = FOUNTAIN.r + 3

export function buildScene(world) {
  ground(world)
  masjid(world)
  const clock = wallClock(world)
  fountain(world)
  market(world)
  trees(world)
  couple(world, 'couple-fountain', -4, FOUNTAIN.z + RING - 1)
  couple(world, 'couple-stroll', STROLL.from, FOUNTAIN.z + 2)
  world.moving.add('couple-stroll')
  const lights = stringLights()
  return {
    clock,
    extras: [lights.mesh],
    /** Gentle motion, `t` in seconds: the strolling couple and the string lights. */
    update(t) {
      const stroll = world.objects.get('couple-stroll')?.group
      // Back and forth along the path, slowing at each end, about a minute each way
      if (stroll) stroll.position.x = ((1 - Math.cos((t / 60) * Math.PI)) / 2) * (STROLL.to - STROLL.from)
      lights.update(t)
    },
  }
}

/** Where the second couple walks: along the side-to-side path, east of the fountain's ring. */
const STROLL = { from: RING + 2, to: N - 5 }

// ------------------------------------------------------------------ ground

function ground(w) {
  for (let x = -N; x <= N; x++)
    for (let z = -N; z <= N; z++) {
      w.set(x, -1, z, paving(x, z), 'ground')
      for (let d = 0; d < DEPTH; d++) {
        const y = -2 - d
        // Strata, with a few lighter stones so the cut face isn't flat
        w.set(x, y, z, d > 0 && hash(x * 3 + z, y) < 0.08 ? C.speck : C.earth[d], 'ground')
      }
    }
}

function paving(x, z) {
  if (Math.abs(x) === N || Math.abs(z) === N) return C.step // curb round the edge
  // A paved ring round the fountain, edged with a darker line
  const d = Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z)
  if (d <= RING) return d > RING - 1 ? C.pathLine : C.path
  // Two paths crossing at the fountain: from the masjid's door to the front, and side to side
  const alongZ = Math.abs(x - FOUNTAIN.x) <= 2 && z > FRONT
  const alongX = Math.abs(z - FOUNTAIN.z) <= 2
  if (alongZ || alongX) return (alongZ ? z : x) % 4 === 0 ? C.pathLine : C.path
  // Flagstones in running bond
  const row = Math.floor(z / 4)
  if (z % 4 === 0 || (x + (row % 2) * 3) % 6 === 0) return C.paveLine
  return hash(x, z) < 0.3 ? C.pave2 : C.pave
}

// ------------------------------------------------------------------ masjid

const inside = (f, x, z, grow = 0) => {
  const dx = Math.min(x - f.x0 + grow, f.x1 + grow - x), dz = Math.min(z - f.z0 + grow, f.z1 + grow - z)
  return dx >= 0 && dz >= 0 && dx + dz >= f.cut
}
const edge = (f, x, z) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !inside(f, x + a, z + b))

/**
 * One block of the building: a lower storey of darker brick up to `band`, a copper band, cream
 * brick above, and at `top` a flat roof edged in copper.
 */
function block(w, f, band, top) {
  for (let x = f.x0; x <= f.x1; x++)
    for (let z = f.z0; z <= f.z1; z++) {
      if (!inside(f, x, z)) continue
      const rim = edge(f, x, z)
      for (let y = 1; y <= top; y++) {
        let c = y < band ? C.wallLow : y === band ? C.copper : C.wall
        if (y === top) c = rim ? C.copper : C.roof
        if (y === 1 && rim) c = C.stepLine // a darker plinth course
        w.set(x, y, z, c, 'masjid')
      }
    }
}

/** A copper dome: a sphere of radius `r` whose centre is `lift` above the drum's top, cut at the drum. */
function dome(w, cx, cz, base, drumR, drumH, r, lift, spire) {
  const M = 'masjid'
  for (let y = 0; y < drumH; y++)
    for (let x = -drumR; x <= drumR; x++)
      for (let z = -drumR; z <= drumR; z++) {
        if (Math.hypot(x, z) > drumR + 0.3) continue
        // Small windows round the drum's upper course
        const a = Math.atan2(z, x), win = y === drumH - 1 && drumH > 1 && Math.abs(Math.sin(a * 4)) < 0.3 && Math.hypot(x, z) > drumR - 0.8
        w.set(cx + x, base + y, cz + z, win ? C.winLit : C.cornice, M, win)
      }
  const top = base + drumH - 1, centre = top + lift
  const reach = Math.ceil(r)
  for (let y = top + 1; y <= centre + r; y++)
    for (let x = -reach; x <= reach; x++)
      for (let z = -reach; z <= reach; z++) {
        const dy = y - centre
        if (x * x + z * z > r * r - dy * dy) continue
        // Ribs: eight darker lines running up the dome
        const rib = Math.abs(Math.sin(Math.atan2(z, x) * 4)) < 0.2 && x * x + z * z > 2
        const c = dy > r - 2 ? C.copperHi : rib ? C.copper : C.copperLit
        w.set(cx + x, y, cz + z, c, M)
      }
  w.fill(cx, cx, Math.floor(centre + r) + 1, Math.floor(centre + r) + spire, cz, cz, C.gold, M)
}

/** A pointed opening in a wall facing +z: `w`-wide (odd), with its tip one row above `h`. */
function pointedZ(wd, cx, y0, h, z, width, fill, glow) {
  const half = (width - 1) / 2
  for (let y = y0; y <= y0 + h; y++)
    for (let x = cx - half; x <= cx + half; x++) {
      if (y === y0 + h && x !== cx) continue
      wd.set(x, y, z, typeof fill === 'function' ? fill(x, y) : fill, 'masjid', glow)
    }
}

/** The same, in a wall facing +x. */
function pointedX(wd, cz, y0, h, x, width, fill, glow) {
  const half = (width - 1) / 2
  for (let y = y0; y <= y0 + h; y++)
    for (let z = cz - half; z <= cz + half; z++) {
      if (y === y0 + h && z !== cz) continue
      wd.set(x, y, z, fill, 'masjid', glow)
    }
}

/** A white geometric frieze round a block's top storey: alternating white and darker brick. */
function frieze(w, f, y) {
  for (let x = f.x0; x <= f.x1; x++)
    for (let z = f.z0; z <= f.z1; z++)
      if (inside(f, x, z) && edge(f, x, z)) w.set(x, y, z, (x + z) % 2 ? C.cornice : C.wallLow, 'masjid')
}

function masjid(w) {
  const M = 'masjid'
  // Plinth: everything stands one step up from the courtyard
  for (let x = -N + 2; x <= N - 2; x++)
    for (let z = -N + 1; z <= FRONT + 1; z++)
      if ([HALL, FRONT_BAY, WING, TOWER].some((f) => inside(f, x, z, 1))) w.set(x, 0, z, C.step, M)

  // The prayer hall: lower storey to y 6, copper band at 7, cream to the roof at 15
  block(w, HALL, 7, 15)
  frieze(w, HALL, 14)
  // Three tall pointed windows on the front, each under a white pointed hood
  for (const cx of [-6, 0, 6]) {
    pointedZ(w, cx, 9, 4, HALL.z1, 3, C.winLit, true)
    w.set(cx - 2, 12, HALL.z1, C.cornice, M)
    w.set(cx + 2, 12, HALL.z1, C.cornice, M)
    w.set(cx - 1, 13, HALL.z1, C.cornice, M)
    w.set(cx + 1, 13, HALL.z1, C.cornice, M)
    w.set(cx, 14, HALL.z1, C.cornice, M)
  }
  // Windows on the east side, behind the tower
  for (const cz of [-31, -26]) pointedX(w, cz, 9, 4, HALL.x1, 3, C.winLit, true)

  // The low front bay with the main door, and the small copper dome on it
  block(w, FRONT_BAY, 7, 7)
  // The main door: a white pointed frame, a glowing arch, two wooden leaves, a lamp either side
  pointedZ(w, 0, 1, 6, FRONT_BAY.z1, 7, C.cornice, false)
  pointedZ(w, 0, 1, 5, FRONT_BAY.z1, 5, (x, y) => (y >= 4 ? C.archGlow : x === 0 ? C.doorDark : C.door), false)
  for (let x = -1; x <= 1; x++) w.set(x, 5, FRONT_BAY.z1, C.archGlow, M, true)
  w.set(0, 6, FRONT_BAY.z1, C.archGlow, M, true)
  w.set(-1, 2, FRONT_BAY.z1, C.gold, M) // door handles
  w.set(1, 2, FRONT_BAY.z1, C.gold, M)
  for (const cx of [-5, 5]) {
    w.set(cx, 4, FRONT_BAY.z1 + 1, C.lampGlow, M, true) // wall lamps by the door
    w.set(cx, 5, FRONT_BAY.z1 + 1, C.frame, M)
  }
  for (const cx of [-7, 7]) w.fill(cx, cx, 2, 4, FRONT_BAY.z1, FRONT_BAY.z1, C.winLit, M, true)
  dome(w, 0, -12, 8, 2, 1, 3, 0.5, 1)

  // The big dome over the hall: a short drum with windows, then the bulging ribbed dome
  dome(w, 0, -24, 16, 6, 2, 7.5, 2.5, 3)

  // The left wing: lower, a pointed entrance, upper windows, and its own small dome
  block(w, WING, 7, 12)
  frieze(w, WING, 11)
  pointedZ(w, -28, 1, 4, WING.z1, 5, C.cornice, false)
  pointedZ(w, -28, 1, 3, WING.z1, 3, (x, y) => (y >= 3 ? C.archGlow : C.archIn), true)
  pointedZ(w, -28, 8, 2, WING.z1, 1, C.winLit, true)
  dome(w, -24, -25, 13, 3, 1, 3.6, 1, 2)

  // The corner tower: a round window, a dark carved frame round its pointed door, a copper hipped roof
  block(w, TOWER, 7, 16)
  frieze(w, TOWER, 15)
  const tx = 18
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) w.set(tx + dx, 12 + dy, TOWER.z1, C.winLit, M, true)
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) w.set(tx + dx, 12 + dy, TOWER.z1, C.cornice, M)
  for (const [dz, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) w.set(TOWER.x1, 12 + dy, -19 + dz, C.winLit, M, true)
  w.fill(tx - 2, tx + 2, 1, 6, TOWER.z1, TOWER.z1, C.frame, M)
  pointedZ(w, tx, 1, 4, TOWER.z1, 3, (x, y) => (y >= 4 ? C.archGlow : C.archIn), true)
  for (let i = 0; i < 3; i++) {
    const g = 1 - i // the roof steps in from an overhang
    const f = { x0: TOWER.x0 - g, x1: TOWER.x1 + g, z0: TOWER.z0 - g, z1: TOWER.z1 + g, cut: Math.max(0, TOWER.cut - g) }
    for (let x = f.x0; x <= f.x1; x++)
      for (let z = f.z0; z <= f.z1; z++) if (inside(f, x, z)) w.set(x, 17 + i, z, i === 0 ? C.copperShade : C.copper, M)
  }

  // The minaret: a white shaft with a diamond lattice, three balconies, a copper bulb and a spire
  const mx = tx, mz = -19, shaftTop = 38
  for (let y = 17; y <= shaftTop; y++)
    for (let x = mx - 1; x <= mx + 1; x++)
      for (let z = mz - 1; z <= mz + 1; z++) {
        const plain = y > 25 && y < 31
        w.set(x, y, z, !plain && (x + y + z) % 4 === 0 ? C.lattice : C.white, M)
      }
  for (const by of [25, 31, 37])
    for (let x = mx - 2; x <= mx + 2; x++)
      for (let z = mz - 2; z <= mz + 2; z++)
        if (Math.abs(x - mx) + Math.abs(z - mz) < 4) w.set(x, by, z, C.cornice, M)
  w.fill(mx - 1, mx + 1, shaftTop + 1, shaftTop + 2, mz - 1, mz + 1, (x, y) => (y === shaftTop + 2 ? C.copperLit : C.copper), M)
  w.set(mx, shaftTop + 3, mz, C.copperHi, M)
  w.fill(mx, mx, shaftTop + 4, shaftTop + 5, mz, mz, C.gold, M)
}

// ------------------------------------------------------------------ wall clock

/**
 * A round clock on the left wing's wall, backlit like the windows: a dark rim, a cream face with
 * a mark at twelve, and real hour and minute hands. A gold mark on the rim points at the next
 * prayer's time. It is decoration: the clock and Salah boxes themselves are on the left glass wall.
 */
const CLOCK = { x: -21, y: 6, z: WING.z1 + 1, r: 3.6 }
function wallClock(w) {
  const K = 'clock', { x: cx, y: cy, z, r } = CLOCK
  const face = []
  const rim = []
  for (let dx = -4; dx <= 4; dx++)
    for (let dy = -4; dy <= 4; dy++) {
      const d = Math.hypot(dx, dy)
      if (d > r) continue
      const cell = { x: cx + dx, y: cy + dy, dx, dy, a: Math.atan2(dx, dy) } // angle from twelve, clockwise
      if (d > r - 0.9) {
        rim.push(cell)
        w.set(cell.x, cell.y, z, C.clockRim, K, true)
      } else {
        face.push({ ...cell, d })
        w.set(cell.x, cell.y, z, C.clockFace, K, true)
      }
    }
  // A gold frame behind the rim, a voxel deeper, so it stands off the wall
  for (let dx = -4; dx <= 4; dx++)
    for (let dy = -4; dy <= 4; dy++) if (Math.hypot(dx, dy) <= r + 0.6) w.set(cx + dx, cy + dy, z - 1, C.gold, K)

  const onHand = (c, angle, len) => {
    // Distance from the voxel to the hand's line, and how far along the hand it is
    const hx = Math.sin(angle), hy = Math.cos(angle)
    const along = c.dx * hx + c.dy * hy, across = Math.abs(c.dx * hy - c.dy * hx)
    return along >= 0 && along <= len && across < 0.55
  }
  let shown = ''
  return {
    /** Show `hours`, `minutes` (in the masjid's city), and a gold mark at the next prayer's hour. */
    setTime(hours, minutes, prayerHours) {
      const key = `${hours}:${minutes}:${prayerHours?.toFixed(2)}`
      if (key === shown) return false
      shown = key
      const ma = (minutes / 60) * Math.PI * 2, ha = (((hours % 12) + minutes / 60) / 12) * Math.PI * 2
      for (const c of face) {
        let col = C.clockFace
        if (c.dx === 0 && c.dy === Math.round(r - 1.2)) col = C.clockRim // twelve o'clock mark
        if (onHand(c, ha, 1.8) || onHand(c, ma, 2.8)) col = C.clockHand
        w.recolor(c.x, c.y, z, col)
      }
      const pa = prayerHours == null ? null : ((prayerHours % 12) / 12) * Math.PI * 2
      let best = null
      if (pa != null) for (const c of rim) if (!best || Math.abs(Math.atan2(Math.sin(c.a - pa), Math.cos(c.a - pa))) < Math.abs(Math.atan2(Math.sin(best.a - pa), Math.cos(best.a - pa)))) best = c
      for (const c of rim) w.recolor(c.x, c.y, z, c === best ? C.live : C.clockRim)
      return true
    },
  }
}

// ------------------------------------------------------------------ fountain

/** The star-shaped fountain: an eight-point rim two high, water inside, and a jet in the middle. */
function fountain(w) {
  const F = 'fountain', { x: fx, z: fz, r } = FOUNTAIN
  const reach = Math.ceil(r) + 1
  for (let x = -reach; x <= reach; x++)
    for (let z = -reach; z <= reach; z++) {
      const a = Math.atan2(z, x)
      const star = 1 - 0.18 * Math.abs(Math.cos(a * 4))
      const d = Math.hypot(x, z) / r
      if (d <= star - 0.28) w.set(fx + x, 0, fz + z, hash(x, z) < 0.3 ? C.waterLit : C.water, F, true) // catches the floodlights
      else if (d <= star) {
        w.set(fx + x, 0, fz + z, C.rimShade, F)
        w.set(fx + x, 1, fz + z, C.rim, F)
      }
    }
  // A raised bowl in the middle, and the jet rising out of it
  for (let x = -2; x <= 2; x++)
    for (let z = -2; z <= 2; z++) {
      const d = Math.hypot(x, z)
      if (d > 2.3) continue
      w.set(fx + x, 1, fz + z, C.rimShade, F)
      if (d > 1.2) w.set(fx + x, 2, fz + z, C.rim, F)
      else w.set(fx + x, 2, fz + z, C.waterLit, F, true)
    }
  w.fill(fx, fx, 3, 5, fz, fz, C.spark, F, true)
}

// ------------------------------------------------------------------ the market

/**
 * A market stall facing the viewer: four poles, a striped canopy with a peak and a scalloped
 * valance, a lamp under it, and a table of goods. `goods(i)` gives the color of the i-th item.
 */
function stall(w, name, x0, z0, wid, dep, stripe, goods, h = 4) {
  const x1 = x0 + wid - 1, z1 = z0 + dep - 1
  for (const x of [x0, x1]) for (const z of [z0, z1]) w.fill(x, x, 0, h, z, z, C.pole, name)
  for (let i = 0; i < 3; i++)
    w.fill(x0 + i, x1 - i, h + 1 + i, h + 1 + i, z0 + i, z1 - i, (x) => (((x - x0) >> 1) % 2 ? stripe : C.cloth), name)
  for (let x = x0; x <= x1; x += 2) w.set(x, h, z1, stripe, name) // valance
  w.set(Math.round((x0 + x1) / 2), h, Math.round((z0 + z1) / 2), C.lamp, name, true)
  w.fill(x0 + 1, x1 - 1, 0, 1, z1 - 1, z1 - 1, C.table, name)
  for (let x = x0 + 1, i = 0; x <= x1 - 1; x++, i++) {
    const c = goods(i)
    if (c) w.set(x, 2, z1 - 1, c, name)
  }
}

function market(w) {
  // Projects: a bigger stall of electronics: circuit boards, a glowing monitor, a sign
  const P = 'projects'
  stall(w, P, 18, 20, 11, 7, C.green, (i) => [C.pcb, C.gold, C.pcbLit, C.chip, C.pcb, C.gold, C.pcbLit, C.chip, C.pcb][i % 9], 7)
  // A monitor behind the table: a dark frame round a green screen with lines of code, on a stand
  w.fill(22, 24, 0, 0, 23, 23, C.chip, P)
  w.fill(23, 23, 1, 1, 23, 23, C.chip, P)
  w.fill(20, 26, 2, 6, 23, 23, C.chip, P)
  for (let y = 3; y <= 5; y++)
    for (let x = 21; x <= 25; x++) w.set(x, y, 24, (x - 21) < [4, 2, 3][y - 3] ? C.screen : C.screenLine, P, true)
  // A stack of boards and a propped-up board with gold pads
  w.fill(27, 27, 2, 3, 25, 25, (x, y) => (y === 3 ? C.pcbLit : C.pcb), P)
  w.set(27, 4, 25, C.gold, P)
  // A sign over the canopy's front edge: a dark board with a green chip on it
  w.fill(21, 25, 9, 10, 26, 26, C.chip, P)
  w.fill(22, 24, 9, 10, 26, 26, (x, y) => (x === 23 && y === 9 ? C.gold : C.pcbLit), P, true)

  // Two plain stalls: fruit, and bread
  stall(w, 'stall-fruit', -27, 21, 8, 5, C.red, (i) => C.good[Math.floor(hash(i, 3) * 5)])
  stall(w, 'stall-food', 22, -6, 8, 5, C.blue, (i) => C.bread[i % 3])

  // Experience: three tall banners on a gold-tipped frame, each with an emblem, a pointed hem and a tassel
  const E = 'experience', bz = -3
  w.fill(-32, -32, 0, 14, bz, bz, C.pole, E)
  w.fill(-18, -18, 0, 14, bz, bz, C.pole, E)
  w.set(-32, 15, bz, C.gold, E)
  w.set(-18, 15, bz, C.gold, E)
  w.fill(-32, -18, 14, 14, bz, bz, C.pole, E)
  for (const [bx, c] of [[-30, C.red], [-26, C.gold2], [-22, C.green]]) {
    w.fill(bx - 1, bx + 3, 13, 13, bz, bz, C.gold, E) // the rod it hangs from
    for (let y = 5; y <= 12; y++)
      for (let x = bx; x <= bx + 2; x++) {
        if (y === 5 && x !== bx + 1) continue // a pointed hem
        // A white diamond emblem in the upper half
        const emblem = (y === 10 && x === bx + 1) || (y === 9) || (y === 8 && x === bx + 1)
        w.set(x, y, bz, emblem ? C.cloth : c, E)
      }
    w.set(bx + 1, 4, bz, C.gold, E) // tassel
  }

  // Resume: a writing desk with a scroll unrolled across it, an inkpot and a quill
  const R = 'resume'
  w.fill(-13, -6, 1, 1, 26, 28, C.table, R)
  for (const [x, z] of [[-13, 26], [-6, 26], [-13, 28], [-6, 28]]) w.set(x, 0, z, C.table, R)
  w.fill(-12, -12, 2, 2, 26, 28, C.knob, R) // the rolled-up end
  w.fill(-11, -8, 2, 2, 26, 28, (x, y, z) => (z === 27 && x < -8 ? C.paperLine : C.paper), R, true) // the paper, with writing
  w.fill(-11, -9, 2, 2, 26, 26, C.paperLine, R, true)
  w.set(-7, 2, 27, C.ink, R) // inkpot
  w.fill(-7, -7, 3, 4, 27, 27, C.quill, R) // the quill standing in it

  // Tools: a big red toolbox with a steel handle and latch, a wrench and a hammer beside it
  const T = 'tools'
  w.fill(12, 16, 0, 2, 26, 28, (x, y) => (y === 2 ? C.red : y === 1 && x === 14 ? C.gold : C.redDark), T)
  w.fill(12, 16, 3, 3, 27, 27, C.steelDark, T) // lid seam
  w.set(13, 4, 27, C.steel, T)
  w.set(15, 4, 27, C.steel, T)
  w.fill(13, 15, 5, 5, 27, 27, C.steel, T) // the handle
  w.fill(17, 19, 0, 0, 28, 28, C.steel, T) // a wrench on the ground…
  w.set(19, 0, 27, C.steel, T)
  w.fill(10, 10, 0, 0, 26, 28, C.table, T) // …and a hammer
  w.fill(9, 11, 0, 1, 26, 26, (x, y) => (y === 1 ? C.steelDark : null), T)
}

// ------------------------------------------------------------------ trees

function trees(w) {
  for (const [tx, tz] of [[-33, -12], [-33, 8], [31, -28], [33, -12]]) {
    w.fill(tx, tx, 0, 3, tz, tz, C.trunk, 'trees')
    for (let x = -3; x <= 3; x++)
      for (let y = 3; y <= 8; y++)
        for (let z = -3; z <= 3; z++) {
          const d = Math.hypot(x, (y - 5.5) * 1.1, z)
          if (d > 3 || (d > 2.2 && hash(tx + x * 7 + z, y + tz) < 0.35)) continue
          w.set(tx + x, y, tz + z, y >= 7 ? C.leafTop : (x + z) > 0 ? C.leafLit : C.leaf, 'trees')
        }
  }
}

// ------------------------------------------------------------------ the two of us

/** Him and her side by side, him on the left, facing the viewer, with plain faces. */
function couple(w, name, x, z) {
  // Him: trousers, thobe, vest, face, cap
  ;[HIM.trousers, HIM.thobe, HIM.thobe, HIM.vest, HIM.skin, HIM.cap].forEach((c, y) => w.set(x, y, z, c, name))
  // Her: a long coat, the hijab over her shoulders, her face framed by it behind and above
  ;[HER.coat, HER.coat, HER.coat, HER.hijab, HER.skin, HER.hijab].forEach((c, y) => w.set(x + 1, y, z, c, name))
  w.set(x + 1, 4, z - 1, HER.hijabShade, name)
  w.set(x + 1, 3, z - 1, HER.hijabShade, name)
}

// ------------------------------------------------------------------ string lights

/**
 * Strings of coloured bulbs, slung between the stalls and the banners, kept off the masjid. Each
 * bulb sways a little and twinkles. They are their own InstancedMesh because they move.
 */
function stringLights() {
  const spans = [
    [[-18, 14, -3], [22, 7, -6], 2], // from the banners to the bread stall, above the courtyard's back half
    [[-20, 7, 21], [18, 7, 20], 2], // between the two front stalls, behind the couple at the fountain
    [[-20, 7, 21], [-18, 14, -3], 3], // fruit stall up to the banners
    [[28, 7, 20], [29, 7, -2], 3], // circuit-board stall to the bread stall
  ]
  const bulbs = []
  for (const [[x0, y0, z0], [x1, y1, z1], sag] of spans) {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 3)
    for (let i = 1; i < n; i++) {
      const t = i / n
      bulbs.push({
        x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * sag, z: z0 + (z1 - z0) * t,
        sway: Math.sin(t * Math.PI), color: C.bulbs[bulbs.length % C.bulbs.length], ph: hash(i, x0) * 6.28,
      })
    }
  }
  const mesh = new InstancedMesh(new BoxGeometry(0.6, 0.6, 0.6), new MeshBasicMaterial(), bulbs.length) // smaller than a voxel
  mesh.name = 'lights'
  const m = new Matrix4(), base = bulbs.map((b) => new Color(b.color)), dim = new Color(), col = new Color()
  const place = (t) => {
    bulbs.forEach((b, i) => {
      // A slow sway, strongest mid-span, and a gentle twinkle
      const s = Math.sin(t * 0.6 + b.ph * 0.2) * 0.35 * b.sway
      mesh.setMatrixAt(i, m.makeTranslation(b.x, b.y + Math.abs(s) * 0.3, b.z + s))
      const k = 0.75 + 0.25 * Math.sin(t * 1.3 + b.ph)
      mesh.setColorAt(i, col.copy(base[i]).lerp(dim.set('#3a3448'), 1 - k))
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor.needsUpdate = true
  }
  place(0)
  return { mesh, update: place }
}
