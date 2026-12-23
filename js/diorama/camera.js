import { OrthographicCamera, Vector3 } from 'three'

/*
 * An orthographic camera, 45° round and 22° down: low enough that the masjid's facade reads, and
 * square to the corner so both glass walls (walls.js) face it equally. The pointer turns it a few degrees.
 *
 * Framing: the diorama's box is measured as the camera sees it, then scaled and shifted so it fills
 * a rectangle of the page (the home page's empty middle) while the canvas itself covers the screen.
 */

const AZIMUTH = 45, ELEVATION = 22, WOBBLE = { x: 3, y: 2 } // degrees
const rad = (d) => (d * Math.PI) / 180

export function createCamera(bounds) {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 1000)
  const center = new Vector3(...bounds.min.map((v, i) => (v + bounds.max[i]) / 2))
  const corners = []
  for (const x of [bounds.min[0], bounds.max[0]])
    for (const y of [bounds.min[1], bounds.max[1]])
      for (const z of [bounds.min[2], bounds.max[2]]) corners.push(new Vector3(x, y, z))

  function aim(dx = 0, dy = 0) {
    const az = rad(AZIMUTH + dx * WOBBLE.x), el = rad(ELEVATION + dy * WOBBLE.y)
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(200).add(center)
    camera.lookAt(center)
    camera.updateMatrixWorld()
  }

  /** The diorama's extent on screen, in world units, from the resting angle. */
  function measure() {
    aim()
    const v = new Vector3()
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const c of corners) {
      v.copy(c).applyMatrix4(camera.matrixWorldInverse)
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y)
    }
    return { width: x1 - x0, height: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }
  }
  const extent = measure()

  return {
    camera,
    extent,
    /**
     * Show the diorama at `ppv` render pixels per world unit, centred on (rx, ry) of a render that
     * is `w` × `h` pixels.
     */
    frame(ppv, rx, ry, w, h) {
      camera.left = extent.cx - rx / ppv
      camera.right = camera.left + w / ppv
      camera.top = extent.cy + ry / ppv
      camera.bottom = camera.top - h / ppv
      camera.updateProjectionMatrix()
    },
    /** Turn toward the pointer: -1..1 on each axis. */
    aim,
  }
}
