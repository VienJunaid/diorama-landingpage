import { AmbientLight, DirectionalLight } from 'three'
import { bayer, hash } from '../engine/scene/pixels.js'

/*
 * Night (the Al-Farooq courtyard): a cool sky and moonlight over everything, and warm floodlights
 * on the masjid's facade. Day (the Kaaba): the 2D Kaaba scene's pale midday sky and a high sun.
 * Asr (Hagia Sophia): the 2D Sophia scene's warm sky and a low sun from the west.
 * Fajr (Al-Aqsa): the blue light before sunrise, a pink-gold line low in the east, the last stars.
 * Maghrib (Madinah): just after sunset, an orange and rose glow in the west fading up to violet.
 * The windows, arches, lanterns and the board glow on their own (voxels.js), so they stay warm
 * whatever the lights do.
 */

/** The dashboard's Isha sky (farooqNight), top to bottom. */
const SKY = ['#070b1c', '#0b1024', '#111a36', '#182446', '#202e54', '#2a3860']
/** The 2D Kaaba scene's midday sky (kaaba.js), top to bottom. */
const SKY_DAY = ['#86acd6', '#94b6dc', '#a3c0e1', '#b2cae6', '#c0d4ea', '#cedeef']
const SUN = '#fffbea', SUN_HALO = '#e4eef8', CLOUD = '#f1f5fa', CLOUD_SHADE = '#dbe5f0'
const STAR = '#e8ecff', STAR_DIM = '#8a93c0', MOON = '#fff4d6', MOON_SHADE = '#e6d4a8'

/** Sunlight for the Kaaba at midday: bright and nearly white, from high up and a little behind. */
export function addDayLights(scene) {
  scene.add(new AmbientLight('#eef2ff', 1.1))
  const sun = new DirectionalLight('#fff6e4', 1.3)
  sun.position.set(-0.35, 1, 0.45)
  const fill = new DirectionalLight('#dfe8ff', 0.35)
  fill.position.set(0.6, 0.2, 0.4)
  scene.add(sun, sun.target, fill, fill.target)
}

/** Late-afternoon sun for Hagia Sophia at Asr: warm and low, from the west (+x), with a cool fill. */
export function addAsrLights(scene) {
  scene.add(new AmbientLight('#f6dccd', 0.95))
  const sun = new DirectionalLight('#ffd09a', 1.35)
  sun.position.set(1, 0.65, 0.3)
  const fill = new DirectionalLight('#c4cce6', 0.3)
  fill.position.set(-0.4, 0.5, 0.7)
  scene.add(sun, sun.target, fill, fill.target)
}

/** The 2D Hagia Sophia scene's Asr sky (sophia.js): blue above, warming to gold at the horizon. */
const ASR = {
  sky: ['#8ea8cc', '#a3b3cf', '#bdbccb', '#d6c1c0', '#ebc8b0', '#f6d3a6', '#fbdfae'],
  sun: '#fff2cc', halo: '#fbd9a8', cloud: '#f2d2b8', shade: '#caa2a4',
  sunAt: [0.86, 0.17], // on the right, toward the west
  clouds: [[0.18, 0.12, 6], [0.42, 0.22, 4], [0.66, 0.08, 5], [0.78, 0.4, 3]],
}
const DAY = {
  sky: SKY_DAY, sun: SUN, halo: SUN_HALO, cloud: CLOUD, shade: CLOUD_SHADE,
  sunAt: [0.09, 0.12], // high on the left (the clock tower stands on the right of the Kaaba's sky)
  clouds: [[0.26, 0.15, 5], [0.36, 0.3, 4], [0.62, 0.1, 6], [0.9, 0.36, 4]],
}

/** The midday sky: the dithered gradient, a soft sun and a few low clouds. Nothing twinkles. */
export const paintDaySky = (canvas, w, h) => paintSunSky(canvas, w, h, DAY)
/** The Asr sky, the same way. */
export const paintAsrSky = (canvas, w, h) => paintSunSky(canvas, w, h, ASR)

function paintSunSky(canvas, w, h, look) {
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d')
  const img = g.createImageData(w, h)
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const sky = look.sky.map(rgb), sun = rgb(look.sun), halo = rgb(look.halo), cloud = rgb(look.cloud), shade = rgb(look.shade)
  const put = (x, y, c) => x >= 0 && y >= 0 && x < w && y < h && img.data.set([...c, 255], (y * w + x) * 4)
  const s = h / 120
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const f = Math.min(0.999, y / (h * 0.9)) * (sky.length - 1)
      const i = Math.floor(f)
      put(x, y, f - i > bayer(x, y) ? sky[Math.min(sky.length - 1, i + 1)] : sky[i])
    }
  // The sun, with a dithered halo
  const sx = Math.round(w * look.sunAt[0]), sy = Math.round(h * look.sunAt[1]), sr = Math.round(4 * s)
  for (let y = sy - sr * 3; y <= sy + sr * 3; y++)
    for (let x = sx - sr * 3; x <= sx + sr * 3; x++) {
      const d = Math.hypot(x - sx, y - sy)
      if (d <= sr) put(x, y, sun)
      else if (d <= sr * 2.6 && bayer(x, y) < 0.55 - (d / (sr * 2.6)) * 0.5) put(x, y, halo)
    }
  // A few flat-bottomed clouds, made of overlapping puffs
  for (const [cx, cy, n] of look.clouds) {
    for (let k = 0; k < n; k++) {
      const px = w * cx + (k - n / 2) * 5 * s, py = h * cy - Math.sin((k / (n - 1)) * Math.PI) * 2.5 * s, pr = (2.2 + hash(k, n) * 1.6) * s
      const base = h * cy + 1.6 * s
      for (let y = Math.floor(py - pr); y <= base; y++)
        for (let x = Math.floor(px - pr); x <= px + pr; x++)
          if (Math.hypot(x - px, y - py) <= pr) put(x, y, y > base - s ? shade : cloud)
    }
  }
  g.putImageData(img, 0, 0)
  return { twinkle() {} }
}

/**
 * Fajr at Al-Aqsa: a cool blue light from the whole sky, and a soft pink one from the east (+z)
 * where the sun is about to rise; the lanterns and windows glow on their own (voxels.js).
 */
export function addFajrLights(scene) {
  scene.add(new AmbientLight('#b4bce4', 0.95))
  const sky = new DirectionalLight('#aab6e8', 0.45)
  sky.position.set(0.2, 1, 0.1)
  const dawn = new DirectionalLight('#ffc4a8', 0.75)
  dawn.position.set(0.15, 0.3, 1)
  scene.add(sky, sky.target, dawn, dawn.target)
}

/**
 * Maghrib at Masjid an-Nabawi, the sun just gone: a warm rose light from the whole sky, the last
 * glow from the south-west on the domes' south faces, and a cool violet fill from above the east.
 */
export function addMaghribLights(scene) {
  scene.add(new AmbientLight('#e8c0c8', 0.9))
  const glow = new DirectionalLight('#ffb48a', 0.7)
  glow.position.set(-0.5, 0.35, 0.8)
  const fill = new DirectionalLight('#a898d8', 0.35)
  fill.position.set(0.7, 0.8, 0.1)
  scene.add(glow, glow.target, fill, fill.target)
}

/** The 2D Madinah scene's Maghrib sky (madinah.js's SUNSET_SKY), top to bottom. */
const SKY_MAGHRIB = ['#2c2150', '#3f2a63', '#5b3470', '#7d3f78', '#a44d7c', '#cc6076', '#e87c6c', '#f79e64', '#fbc06a', '#ffd98a']

/**
 * The Maghrib sky: the dithered gradient from violet to a gold horizon, a brighter orange glow low
 * in the west where the sun went down (the screen's left), and the first few stars high up.
 */
export function paintMaghribSky(canvas, w, h) {
  return paintGlowSky(canvas, w, h, { sky: SKY_MAGHRIB, glow: '#ffd890', soft: '#fbb070', at: [0.1, 0.8], size: [0.45, 0.32], stars: 0.0025, starTop: 0.3 })
}

/** The 2D Al-Aqsa scene's dawn sky (sunset.js's dawn palettes), a third of the way to sunrise. */
const SKY_FAJR = ['#1e2552', '#283166', '#34407a', '#4a528c', '#655f98', '#83699a', '#a27598', '#c08494', '#dc9a8e', '#f0b68e']
const DAWN_GLOW = '#fbd3a0', DAWN_GLOW_SOFT = '#f2b896'

/**
 * The Fajr sky: the dithered gradient from deep blue to a pink-gold horizon, brighter low in the
 * east (the screen's left), and the last stars, fewer toward the horizon. `twinkle(t)` redraws them.
 */
export function paintFajrSky(canvas, w, h) {
  return paintGlowSky(canvas, w, h, { sky: SKY_FAJR, glow: DAWN_GLOW, soft: DAWN_GLOW_SOFT, at: [0.12, 0.78], size: [0.42, 0.3], stars: 0.008, starTop: 0.4, morningStar: true })
}

/**
 * A sky lit from below one horizon (dawn or dusk): the dithered gradient, a glow round `at` (its
 * centre as shares of the width and height, `size` its half-width and half-height), dithered out at
 * its edge, and stars above `starTop`, fewer toward it. `twinkle(t)` redraws the stars.
 */
function paintGlowSky(canvas, w, h, look) {
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d')
  const img = g.createImageData(w, h)
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const sky = look.sky.map(rgb), star = rgb(STAR), dim = rgb(STAR_DIM), glow = rgb(look.glow), soft = rgb(look.soft)
  const put = (x, y, c) => img.data.set([...c, 255], (y * w + x) * 4)
  const s = h / 120
  const stars = []
  const starChance = look.stars / (s * s), starTop = h * look.starTop
  const gx = w * look.at[0], gy = h * look.at[1], grx = w * look.size[0], gry = h * look.size[1]
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const f = Math.min(0.999, y / (h * 0.9)) * (sky.length - 1)
      const i = Math.floor(f)
      put(x, y, f - i > bayer(x, y) ? sky[Math.min(sky.length - 1, i + 1)] : sky[i])
      const e = Math.hypot((x - gx) / grx, (y - gy) / gry)
      if (e < 1 && bayer(x, y) < (1 - e) * 0.9) put(x, y, e < 0.45 ? glow : soft)
      else if (y < starTop && hash(x, y) < starChance * (1 - y / starTop)) {
        put(x, y, hash(y, x) < 0.4 ? star : dim)
        stars.push({ x, y, ph: hash(y, x) * 6.28, speed: 0.4 + hash(x, y * 3) * 0.8 })
      }
    }
  // The morning star, bright, low in the east above the glow
  if (look.morningStar) {
    const vx = Math.round(w * 0.2), vy = Math.round(h * 0.3)
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) put(vx + dx, vy + dy, dx || dy ? dim : star)
  }
  g.putImageData(img, 0, 0)
  return {
    twinkle(t) {
      for (const st of stars) {
        g.fillStyle = Math.sin(t * st.speed + st.ph) > 0.2 ? STAR : STAR_DIM
        g.fillRect(st.x, st.y, 1, 1)
      }
    },
  }
}

export function addNightLights(scene) {
  // Balanced so the faces the camera sees land near the 2D scene's own colors: the floodlit
  // facade (+z) at about full strength, roofs and paving (+y) a little under, the east sides (+x)
  // about half, so the block reads as solid.
  scene.add(new AmbientLight('#9aa4d8', 0.7))
  const moon = new DirectionalLight('#b8c4ff', 0.35)
  moon.position.set(-0.3, 1, 0.1)
  const flood = new DirectionalLight('#ffe2b8', 1.05)
  flood.position.set(0.25, 0.3, 1)
  scene.add(moon, moon.target, flood, flood.target)
}

/**
 * The night sky, painted into its own `canvas` behind the walls' boxes at the render's size, so one
 * pixel is one render pixel: a dithered gradient, stars, and the crescent moon, drawn like the 2D
 * scene's sky. The returned `twinkle(t)` redraws the stars.
 */
export function paintSky(canvas, w, h) {
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d')
  const img = g.createImageData(w, h)
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const sky = SKY.map(rgb), star = rgb(STAR), dim = rgb(STAR_DIM), moon = rgb(MOON), shade = rgb(MOON_SHADE)
  const put = (x, y, c) => img.data.set([...c, 255], (y * w + x) * 4)
  // The 2D scene is 120 pixels tall; keep its star density and moon size at this resolution
  const s = h / 120
  const stars = []
  const starChance = 0.012 / (s * s)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const f = Math.min(0.999, y / (h * 0.9)) * (sky.length - 1)
      const i = Math.floor(f)
      put(x, y, f - i > bayer(x, y) ? sky[Math.min(sky.length - 1, i + 1)] : sky[i])
      if (y < h * 0.55 && hash(x, y) < starChance) {
        put(x, y, hash(y, x) < 0.4 ? star : dim)
        stars.push({ x, y, ph: hash(y, x) * 6.28, speed: 0.4 + hash(x, y * 3) * 0.8 })
      }
    }
  const mx = Math.round(w * 0.86), my = Math.round(h * 0.13), mr = Math.round(5 * s)
  for (let y = my - mr; y <= my + mr; y++)
    for (let x = mx - mr; x <= mx + mr; x++) {
      const d1 = Math.hypot(x - mx, y - my), d2 = Math.hypot(x - mx - 2.5 * s, y - my + 1.5 * s)
      if (x >= 0 && y >= 0 && x < w && y < h && d1 <= mr && d2 > mr * 0.85) put(x, y, d1 > mr - 1 ? shade : moon)
    }
  g.putImageData(img, 0, 0)
  return {
    /** Twinkle: each star drifts between bright and dim at its own pace. */
    twinkle(t) {
      for (const st of stars) {
        g.fillStyle = Math.sin(t * st.speed + st.ph) > 0.2 ? STAR : STAR_DIM
        g.fillRect(st.x, st.y, 1, 1)
      }
    },
  }
}
