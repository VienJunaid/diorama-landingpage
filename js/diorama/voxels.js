import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial } from 'three'

/*
 * A world of unit voxels, each belonging to a named object ("masjid", "board", ...). Every object
 * becomes at most two InstancedMeshes: one lit by the scene's lights, one that glows (windows,
 * lanterns), so the whole diorama is a handful of draw calls.
 *
 * The camera always looks from +x, +y, +z, so a voxel is kept only if one of those three faces is
 * open. The insides of walls and the ground never reach the GPU.
 */

const key = (x, y, z) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512)
const SEEN = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]

const box = new BoxGeometry(1, 1, 1)
const litMaterial = new MeshLambertMaterial()
const glowMaterial = new MeshBasicMaterial()
/** A highlighted object: the same colors with a warm gold light added, quiet rather than glossy. */
const litHighlight = new MeshLambertMaterial({ emissive: new Color('#4a3618') })
const colors = new Map()
const color = (hex) => {
  if (!colors.has(hex)) colors.set(hex, new Color(hex))
  return colors.get(hex)
}

export class VoxelWorld {
  constructor() {
    /** key → { x, y, z, color, object, glow } */
    this.cells = new Map()
    /** object name → { group, slots: key → [mesh, index] } once built */
    this.objects = new Map()
    /** Objects that move (the strolling couple): they never hide another object's faces. */
    this.moving = new Set()
  }

  set(x, y, z, hex, object, glow = false) {
    this.cells.set(key(x, y, z), { x, y, z, color: hex, object, glow })
  }

  remove(x, y, z) {
    this.cells.delete(key(x, y, z))
  }

  has(x, y, z) {
    return this.cells.has(key(x, y, z))
  }

  /** Fill a box (inclusive bounds). `hex` may be a function of (x, y, z) returning a color or null. */
  fill(x0, x1, y0, y1, z0, z1, hex, object, glow = false) {
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++)
        for (let z = z0; z <= z1; z++) {
          const c = typeof hex === 'function' ? hex(x, y, z) : hex
          if (c) this.set(x, y, z, c, object, glow)
        }
  }

  /** The smallest box around every voxel, in world units. */
  bounds() {
    const b = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }
    for (const { x, y, z } of this.cells.values()) {
      ;[x, y, z].forEach((v, i) => {
        b.min[i] = Math.min(b.min[i], v - 0.5)
        b.max[i] = Math.max(b.max[i], v + 0.5)
      })
    }
    return b
  }

  /** Turn every object into InstancedMeshes, under one Group each. */
  build() {
    const byObject = new Map()
    for (const [k, c] of this.cells) {
      const covered = (dx, dy, dz) => {
        const n = this.cells.get(key(c.x + dx, c.y + dy, c.z + dz))
        return n && (n.object === c.object || !this.moving.has(n.object))
      }
      if (SEEN.every(([dx, dy, dz]) => covered(dx, dy, dz))) continue
      if (!byObject.has(c.object)) byObject.set(c.object, { lit: [], glow: [] })
      byObject.get(c.object)[c.glow ? 'glow' : 'lit'].push([k, c])
    }
    const root = new Group()
    const m = new Matrix4()
    for (const [name, lists] of byObject) {
      const group = new Group()
      group.name = name
      const slots = new Map()
      for (const kind of ['lit', 'glow']) {
        const list = lists[kind]
        if (!list.length) continue
        const mesh = new InstancedMesh(box, kind === 'lit' ? litMaterial : glowMaterial, list.length)
        mesh.userData.object = name // for picking with a raycaster
        list.forEach(([k, c], i) => {
          mesh.setMatrixAt(i, m.makeTranslation(c.x, c.y, c.z))
          mesh.setColorAt(i, color(c.color))
          slots.set(k, [mesh, i])
        })
        group.add(mesh)
      }
      this.objects.set(name, { group, slots })
      root.add(group)
    }
    return root
  }

  /** The box round one object's voxels, in world units (for placing its label). */
  objectBounds(name) {
    const b = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }
    for (const c of this.cells.values()) {
      if (c.object !== name) continue
      ;[c.x, c.y, c.z].forEach((v, i) => {
        b.min[i] = Math.min(b.min[i], v - 0.5)
        b.max[i] = Math.max(b.max[i], v + 0.5)
      })
    }
    return b
  }

  /** Light an object up (the menu's hover and focus), or put it back. */
  highlight(name, on) {
    for (const mesh of this.objects.get(name)?.group.children ?? [])
      if (mesh.material !== glowMaterial) mesh.material = on ? litHighlight : litMaterial
  }

  /** Change one built voxel's color (the live prayer on the board, lamps at night). */
  recolor(x, y, z, hex) {
    const cell = this.cells.get(key(x, y, z))
    if (!cell) return
    cell.color = hex
    const slot = this.objects.get(cell.object)?.slots.get(key(x, y, z))
    if (!slot) return
    slot[0].setColorAt(slot[1], color(hex))
    slot[0].instanceColor.needsUpdate = true
  }
}
