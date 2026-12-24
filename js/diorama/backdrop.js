import { Color, DataTexture, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, NearestFilter, PlaneGeometry, SRGBColorSpace, Vector2 } from 'three'

/*
 * What every diorama's backdrop shares: the scenery outside the glass box (the Haram round the
 * Kaaba, Sultanahmet round Hagia Sophia), drawn on its own canvas behind the glass walls' boxes
 * (main.js).
 *
 * - It fades out toward the screen's left and right edges and its bottom, so it has no hard edge.
 *   The fade is done in the shader from the fragment's place on screen; a depth pass first keeps
 *   the scenery's own faces from showing through one another, so it reads as solid as it fades.
 * - Flat ground (plazas, water) is one picture with a texel per voxel, not thousands of blocks.
 * - mass() writes only the voxels the camera could see, which keeps big buildings cheap.
 */

const OPACITY = 0.88

/** Rounded-square distance from the centre: p = 2 is a circle, larger p squarer. */
export const squircle = (x, z, p) => (Math.abs(x) ** p + Math.abs(z) ** p) ** (1 / p)

/**
 * A building's mass on the plan: `top(x, z)` is its roof height there, or -1 where it does not
 * stand. Only the roof and a column's sides down to the lower of its +x and +z neighbours are
 * written (the camera looks from +x, +z); `color(x, y, z, top)` may return null for a gap.
 */
export function mass(w, x0, x1, z0, z1, top, color, object = 'backdrop') {
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++) {
      const t = top(x, z)
      if (t < 0) continue
      const low = Math.min(top(x + 1, z), top(x, z + 1))
      for (let y = Math.max(0, low); y <= t; y++) {
        const c = color(x, y, z, t)
        if (c) w.set(x, y, z, c, object)
      }
    }
}

/**
 * Flat ground from -half to half on x and z, a texel per voxel: `colorAt(x, z)` gives a colour, or
 * null where there is none.
 */
export function ground(half, colorAt, y = -0.5) {
  const size = 2 * half + 1, data = new Uint8Array(size * size * 4), c = new Color()
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const hex = colorAt(i - half, half - j) // the plane's first row lies at +z
      if (!hex) continue
      c.set(hex)
      data.set([c.r * 255, c.g * 255, c.b * 255, 255], (j * size + i) * 4)
    }
  const map = new DataTexture(data, size, size)
  map.magFilter = map.minFilter = NearestFilter
  map.colorSpace = SRGBColorSpace
  map.needsUpdate = true
  return { map, geometry: new PlaneGeometry(size, size).rotateX(-Math.PI / 2).translate(0, y, 0) }
}

/**
 * The backdrop's meshes from built voxel worlds (`[root, scale]`, scale being voxels per block)
 * and flat grounds, with the fade on all of them.
 */
export function makeBackdrop({ worlds = [], grounds = [] }) {
  const uRes = { value: new Vector2(1, 1) }
  const fade = `
    uniform vec2 uRes;
    float backdropFade() {
      vec2 f = gl_FragCoord.xy / uRes;
      float side = 1.0 - smoothstep(0.8, 1.0, abs(f.x * 2.0 - 1.0));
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
  const SEEN = 'gl_FragColor.a *= backdropFade();'
  // Depth everywhere it shows at all: only the nearest face is ever drawn, so nothing (a plaza, a
  // roof behind) shows through a building, in the fade too
  const SOLID = 'if (backdropFade() < 0.01) discard;'
  const look = withFade(new MeshLambertMaterial({ transparent: true, opacity: OPACITY, depthWrite: false }), SEEN)
  const depth = withFade(new MeshBasicMaterial({ colorWrite: false }), SOLID)

  const meshes = []
  for (const [root, scale] of worlds)
    root.traverse((m) => {
      if (!m.isInstancedMesh) return
      m.material = look
      m.renderOrder = 1
      const pre = new InstancedMesh(m.geometry, depth, m.count)
      pre.instanceMatrix = m.instanceMatrix
      m.scale.setScalar(scale)
      pre.scale.setScalar(scale)
      meshes.push(pre, m)
    })
  for (const { map, geometry } of grounds) {
    const seen = new Mesh(geometry, withFade(new MeshLambertMaterial({ map, transparent: true, opacity: OPACITY, depthWrite: false, alphaTest: 0.5 }), SEEN))
    seen.renderOrder = 1
    meshes.push(new Mesh(geometry, withFade(new MeshBasicMaterial({ map, colorWrite: false, alphaTest: 0.5 }), SOLID)), seen)
  }
  return {
    meshes,
    /** The render's size in pixels, for the fade. */
    resize(width, height) {
      uRes.value.set(width, height)
    },
  }
}
