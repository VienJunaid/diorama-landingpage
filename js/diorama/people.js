import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshLambertMaterial } from 'three'
import { hash } from '../engine/scene/pixels.js'

/*
 * People who walk about the look-only dioramas (Hagia Sophia, Al-Aqsa), all in one InstancedMesh
 * because they move: a visitor is four small blocks (legs, two of body, head), the two of us six
 * thinner ones with the details of our outfits, a bird one small grey block. Faces are plain.
 *
 * Everyone walks a line there and back at their own pace; birds stay put and peck.
 */

/** The two of us, in the Atlanta outfits of the courtyard diorama (scene.js). */
export const US = {
  him: ['#2c2c35', '#f4f2ee', '#f4f2ee', '#1b1a20', '#e2b793', '#1d1b20'], // trousers, thobe, vest, face, cap
  her: ['#efe6d6', '#efe6d6', '#efe6d6', '#c98a8f', '#e2b793', '#c98a8f'], // coat, pink hijab, face
}

/**
 * Walkers on lines there and back: each line is [[x0, z0], [x1, z1], how many]. `look` gives the
 * colours to pick from: top, legs, skin, scarf, and `scarfs`, the share with a scarf or cap.
 */
export function walkersOn(lines, look, seed = 0) {
  const pick = (list, r) => list[Math.floor(r * list.length)]
  const people = []
  for (const [li, [[x0, z0], [x1, z1], n]] of lines.entries())
    for (let i = 0; i < n; i++) {
      const h = (k) => hash(seed + li * 17 + i, k)
      const top = pick(look.top, h(1))
      const head = h(2) < look.scarfs ? pick(look.scarf, h(4)) : pick(look.skin, h(5))
      // Not all on one line: shifted sideways a little
      const len = Math.hypot(x1 - x0, z1 - z0), side = (h(6) - 0.5) * 1.6
      const sx = (-(z1 - z0) / len) * side, sz = ((x1 - x0) / len) * side
      people.push({ from: [x0 + sx, z0 + sz], to: [x1 + sx, z1 + sz], pace: 0.9 + h(7) * 0.4, ph: h(8) * 100, colors: [pick(look.legs, h(3)), top, top, head], size: 0.75 })
    }
  return people
}

/** The two of us walking side by side from `from` to `to` and back, her `side` [dx, dz] from him. */
export function us(from, to, side, pace = 0.7, ph = 10) {
  const [dx, dz] = side
  return [
    { from, to, pace, ph, colors: US.him, size: 0.5 },
    { from: [from[0] + dx, from[1] + dz], to: [to[0] + dx, to[1] + dz], pace, ph, colors: US.her, size: 0.5 },
  ]
}

/** `n` birds pecking in a ring of radius r..r+2 round (cx, cz). */
export function birds(n, cx, cz, r) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + hash(i, 3), d = r + hash(i, 4) * 2
    return { bird: true, x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d, ph: hash(i, 5) * 6, colors: ['#5a5a66'] }
  })
}

/** The mesh for all of `people`, and `update(t)` to move them. */
export function crowd(people) {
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
      if (p.bird) {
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
      const wide = p.size === 0.5 ? 0.6 : 0.7
      s.makeScale(wide, hgt, wide)
      p.colors.forEach((c, j) => mesh.setMatrixAt(i++, m.makeTranslation(x, -0.5 + hgt * (j + 0.5) + bob, z).multiply(s)))
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  place(0)
  return { mesh, update: place }
}
