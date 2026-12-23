import { BufferGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three'

/*
 * Two glass walls along the diorama's far edges, the back (behind the masjid) and the left, with
 * the home page's own boxes on them: the Quran verse alone on the back wall, above the roofline,
 * and the clock and the Salah box on the left wall.
 *
 * The boxes stay real HTML. On a wide screen they are moved out of the page into a layer between
 * the sky and the diorama's canvas, and each gets a CSS matrix that lays it flat on its wall, so
 * the masjid's dome and minaret pass in front of the verse. The camera is orthographic, so that
 * matrix is exact: a plain 2D affine transform from three projected corners.
 *
 * On a phone the walls are too small to read text on: the boxes stay in the page, flat above and
 * below the diorama (css/diorama.css), and the walls are only glass.
 */

/** Wall height in voxels: tall enough that the verse clears the masjid's hall roof. */
export const WALL_HEIGHT = 54
const GLASS = '#9fb0ff', EDGE = '#6b78a8'

/**
 * Where each box goes. `u` runs left to right along the wall as the camera sees it, `v` down; the
 * region is [u0, u1] × [v0, v1] in voxels from the wall's top-left corner, and the box is scaled to
 * fit it without changing shape.
 */
function wallsFor(n) {
  const e = n + 0.5, H = WALL_HEIGHT
  return {
    // Back wall, seen from the front: x runs left to right
    back: { origin: [-e, H, -e], u: [1, 0, 0], v: [0, -1, 0], length: 2 * e },
    // Left wall, seen from inside: its front end (+z) is on the left of the screen
    left: { origin: [-e, H, e], u: [0, 0, -1], v: [0, -1, 0], length: 2 * e },
  }
}
const SLOTS = [
  { box: '.top-center', wall: 'back', region: [3, 70, 2, 20] },
  { box: '.top-left', wall: 'left', region: [3, 33, 6, 32] },
  { box: '.top-right', wall: 'left', region: [36, 70, 3, 35] },
]

export function createWalls({ n, home, narrow }) {
  const walls = wallsFor(n)
  const group = new Group()
  const glass = new MeshBasicMaterial({ color: GLASS, transparent: true, opacity: 0.07, depthWrite: false })
  const edge = new LineBasicMaterial({ color: EDGE, transparent: true, opacity: 0.8 })
  const at = (w, du, dv) => new Vector3(...w.origin).addScaledVector(new Vector3(...w.u), du).addScaledVector(new Vector3(...w.v), dv)
  for (const w of Object.values(walls)) {
    const H = WALL_HEIGHT, mid = at(w, w.length / 2, H / 2)
    const pane = new Mesh(new PlaneGeometry(w.length, H), glass)
    pane.position.copy(mid)
    pane.lookAt(mid.clone().add(new Vector3(...w.u).cross(new Vector3(...w.v)).negate()))
    pane.renderOrder = 2
    // A thin frame: the top and the open end; the corner post is shared by both walls
    const c = [at(w, 0, 0), at(w, w.length, 0), at(w, w.length, H), at(w, 0, H)]
    const pts = [c[0], c[1], c[1], c[2], c[0], c[3]].flatMap((p) => [p.x, p.y, p.z])
    const lines = new LineSegments(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(pts, 3)), edge)
    lines.renderOrder = 3
    group.add(pane, lines)
  }

  // ---- the HTML boxes on the walls
  const layer = Object.assign(document.createElement('div'), { className: 'diorama-walls' })
  const slots = SLOTS.map((s) => ({ ...s, el: home.querySelector(s.box), mark: document.createComment(s.box) }))
  let mounted = false
  /** Move the boxes onto the walls (true) or back into the page (false). */
  function mount(on) {
    if (on === mounted) return
    mounted = on
    for (const s of slots) {
      if (!s.el) continue
      if (on) {
        s.el.before(s.mark)
        layer.append(s.el)
      } else {
        s.mark.replaceWith(s.el)
        s.el.style.transform = ''
      }
    }
  }

  const P = new Vector3()
  /** CSS pixels on screen of a world point, for a canvas `cssW` × `cssH` at the window's top-left. */
  const toScreen = (p, camera, cssW, cssH) => {
    P.copy(p).project(camera)
    return [((P.x + 1) / 2) * cssW, ((1 - P.y) / 2) * cssH]
  }

  return {
    /** The glass for one diorama's scene: each scene gets its own copy, sharing the geometry. */
    glass: () => group.clone(),
    layer,
    /** The walls' outer corners, so the camera frames them too. */
    extend(bounds) {
      const e = n + 0.5
      bounds.min[0] = Math.min(bounds.min[0], -e)
      bounds.min[2] = Math.min(bounds.min[2], -e)
      bounds.max[1] = Math.max(bounds.max[1], WALL_HEIGHT)
      return bounds
    },
    /** Lay each box on its wall for the camera as it is now. Call after every render. */
    place(camera, cssW, cssH, active) {
      mount(active && !narrow())
      if (!mounted) return
      for (const s of slots) {
        if (!s.el) continue
        const w = walls[s.wall], [u0, u1, v0, v1] = s.region
        const bw = s.el.offsetWidth, bh = s.el.offsetHeight
        if (!bw || !bh) continue
        const k = Math.min((u1 - u0) / bw, (v1 - v0) / bh) // voxels per CSS pixel of the box
        const du = u0 + (u1 - u0 - bw * k) / 2, dv = v0 + (v1 - v0 - bh * k) / 2
        const o = toScreen(at(w, du, dv), camera, cssW, cssH)
        const x = toScreen(at(w, du + bw * k, dv), camera, cssW, cssH)
        const y = toScreen(at(w, du, dv + bh * k), camera, cssW, cssH)
        const m = [(x[0] - o[0]) / bw, (x[1] - o[1]) / bw, (y[0] - o[0]) / bh, (y[1] - o[1]) / bh, o[0], o[1]]
        s.el.style.transform = `matrix(${m.map((v) => v.toFixed(4)).join(',')})`
      }
    },
    unmount: () => mount(false),
  }
}
