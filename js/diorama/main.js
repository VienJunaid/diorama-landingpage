import { Scene, WebGLRenderer } from 'three'
import { startLoop } from '../engine/renderer/loop.js'
import { hash } from '../engine/scene/pixels.js'
import { nextPrayer } from '../engine/lib/prayerClock.js'
import { config } from '../config.js'
import { buildAqsa } from './aqsa.js'
import { createCamera } from './camera.js'
import { addAsrLights, addDayLights, addFajrLights, addMaghribLights, addNightLights, paintAsrSky, paintDaySky, paintFajrSky, paintMaghribSky, paintSky } from './lighting.js'
import { createInteraction } from './interact.js'
import { buildKaaba } from './kaaba.js'
import { buildNabawi } from './nabawi.js'
import { buildScene } from './scene.js'
import { buildSophia } from './sophia.js'
import { VoxelWorld } from './voxels.js'
import { createWalls } from './walls.js'

/*
 * The 3D home scene: voxel dioramas drawn small and scaled up with nearest-neighbour so their
 * pixels are as chunky as the 2D scenes'. It covers the screen with its own sky and frames the
 * diorama in `area`, an empty box in the home page's layout.
 *
 * Five dioramas, each with its own sky and light, shown by `show(name)`:
 * - farooq: Masjid Al-Farooq's courtyard at night, which is also the home page's menu
 *   (interact.js, links.js): `onOpen(link)` is called when a visitor opens an object.
 * - kaaba: the Kaaba at midday with the tawaf, only to be looked at.
 * - sophia: Hagia Sophia in the Asr light with its garden, only to be looked at.
 * - aqsa: Al-Aqsa at Fajr, the Qibli mosque and the Dome of the Rock, only to be looked at.
 * - madinah: Masjid an-Nabawi at Maghrib, the Green Dome and the plaza, only to be looked at.
 * Changing from one to the other sweeps across like the 2D scenes' pixel wipe: a jagged front of
 * glowing blocks in the new scene's accent.
 *
 * Layers, back to front: the sky (a 2D canvas), the backdrop outside the glass box (the Kaaba's
 * mosque, haram.js, on its own WebGL canvas), the home page's boxes laid on the glass walls
 * (walls.js), the diorama's canvas with a clear background, so the scenery passes in front of the
 * boxes, and during a change the wipe's canvas. Labels and the dock stay above all of it.
 *
 * createDiorama() throws if WebGL is unavailable; the caller keeps the 2D scene then.
 */

const FPS = 30
/** Render pixels per voxel: 3 shows each voxel's faces and the models' details while the pixels stay big. */
const PIXELS_PER_VOXEL = 3
/** Each time of day's lights and sky painter. */
const LIGHTS = {
  night: { lights: addNightLights, sky: paintSky },
  day: { lights: addDayLights, sky: paintDaySky },
  asr: { lights: addAsrLights, sky: paintAsrSky },
  fajr: { lights: addFajrLights, sky: paintFajrSky },
  maghrib: { lights: addMaghribLights, sky: paintMaghribSky },
}
/** On wide screens, the glass box's share of the window's width at least. */
const BOX_SHARE = 0.52
/** But never a render pixel smaller than this many CSS pixels, or it stops looking like pixel art. */
const MIN_PIXEL = 1.6
/** The change from one diorama to the other, as long as the 2D scenes' wipe (scene-view.js). */
const WIPE_MS = 900
const WIPE_EDGE = [1, 0.7, 0.45, 0.22] // the front's blocks, from solid to faint: █ ▓ ▒ ░

export function createDiorama({ area, after, onOpen = () => {}, onClear = () => {} }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const narrow = matchMedia('(max-width: 900px)')
  const home = area.closest('.page')
  const make = (id) => {
    const c = Object.assign(document.createElement('canvas'), { id })
    c.setAttribute('aria-hidden', 'true')
    return c
  }
  const canvas = make('diorama'), skyCanvas = make('diorama-sky'), wipeCanvas = make('diorama-wipe'), backCanvas = make('diorama-back')

  const gl = (c) => {
    const r = new WebGLRenderer({ canvas: c, alpha: true, antialias: false, powerPreference: 'low-power' })
    r.setPixelRatio(1)
    r.setClearColor(0x000000, 0)
    return r
  }
  const renderer = gl(canvas), backRenderer = gl(backCanvas)
  let backShown = false

  const walls = createWalls({ n: 36, home, narrow: () => narrow.matches })
  after.after(skyCanvas, backCanvas, walls.layer, canvas, wipeCanvas)

  let active = false
  let dirty = true
  let current = null

  /** One diorama: its voxels, scene, lights, sky, camera and (for the courtyard) its menu. */
  function makeSet({ build, light, menu, accent }) {
    const { lights, sky } = LIGHTS[light]
    const world = new VoxelWorld()
    const life = build(world)
    const scene = new Scene()
    scene.add(world.build(), ...(life.extras ?? []), walls.glass())
    lights(scene)
    let backScene = null
    if (life.backdrop) {
      backScene = new Scene()
      backScene.add(...life.backdrop)
      lights(backScene)
    }
    const set = { life, scene, backScene, accent, paintSky: sky, view: createCamera(walls.extend(world.bounds())), skyImg: document.createElement('canvas'), sky: null }
    set.menu = menu
      ? createInteraction({
          isActive: () => active && current === set, root: home, canvas, camera: set.view.camera, world, onOpen, onClear,
          onChange: () => { dirty = true },
        })
      : null
    return set
  }
  /** What each diorama is made from. Each is built the first time it is shown, so the page opens fast. */
  const RECIPES = {
    farooq: { build: buildScene, light: 'night', menu: true, accent: '#ffd166' },
    kaaba: { build: buildKaaba, light: 'day', menu: false, accent: '#d9b25a' },
    sophia: { build: buildSophia, light: 'asr', menu: false, accent: '#e6b85a' },
    aqsa: { build: buildAqsa, light: 'fajr', menu: false, accent: '#ffd44a' },
    madinah: { build: buildNabawi, light: 'maghrib', menu: false, accent: '#45b872' },
  }
  /** The dioramas built so far, by name. */
  const sets = {}
  const built = () => Object.values(sets)
  /** Diorama `name`, built now if it has not been yet, with its sky painted at the render's size. */
  function setFor(name) {
    if (!sets[name] && RECIPES[name]) {
      const s = (sets[name] = makeSet(RECIPES[name]))
      s.menu?.setEnabled(false)
      s.view.aim(pointer.x, pointer.y)
      if (size.w) {
        s.sky = s.paintSky(s.skyImg, size.w, size.h)
        s.life.resize?.(size.w, size.h)
      }
    }
    return sets[name]
  }

  // The masjid's wall clock shows the masjid's own time (Atlanta), like the rest of the site
  const clockFmt = new Intl.DateTimeFormat('en-US', { timeZone: config.prayer.timezone, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
  const hoursMinutes = (d) => {
    const parts = Object.fromEntries(clockFmt.formatToParts(d).map((p) => [p.type, Number(p.value)]))
    return [parts.hour, parts.minute]
  }

  let size = { w: 0, h: 0, p: 0, css: [0, 0] }
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  const skyCtx = skyCanvas.getContext('2d'), wipeCtx = wipeCanvas.getContext('2d')
  const showSky = () => size.w && current && skyCtx.drawImage(current.skyImg, 0, 0)

  /** Size the render so the diorama fills `area` at PIXELS_PER_VOXEL, and centre it there. */
  function layout() {
    const r = area.getBoundingClientRect()
    if (!current || r.width < 8 || r.height < 8) return
    const dpr = window.devicePixelRatio || 1
    const { extent } = current.view
    // Device pixels per world unit if the diorama filled the area, with a little margin. On a wide
    // window that leaves sky at the sides, so there the glass box takes a set share of the width
    // instead, and the scenery round it reaches the window's left and right edges.
    const inArea = Math.min((r.width * dpr) / extent.width, (r.height * dpr) / extent.height) * 0.96
    const byWidth = narrow.matches ? 0 : (window.innerWidth * dpr * BOX_SHARE) / extent.width
    const fit = Math.max(inArea, byWidth)
    const zoom = fit / inArea
    const p = Math.max(1, Math.floor(fit / PIXELS_PER_VOXEL), Math.round(MIN_PIXEL * dpr)) // device pixels per render pixel
    const w = Math.ceil((window.innerWidth * dpr) / p), h = Math.ceil((window.innerHeight * dpr) / p)
    if (w !== size.w || h !== size.h || p !== size.p) {
      size = { w, h, p, css: [(w * p) / dpr, (h * p) / dpr] }
      renderer.setSize(w, h, false)
      backRenderer.setSize(w, h, false)
      for (const c of [canvas, skyCanvas, wipeCanvas, backCanvas]) {
        c.style.width = `${size.css[0]}px`
        c.style.height = `${size.css[1]}px`
      }
      skyCanvas.width = wipeCanvas.width = w
      skyCanvas.height = wipeCanvas.height = h
      for (const s of built()) {
        s.sky = s.paintSky(s.skyImg, w, h)
        s.life.resize?.(w, h)
      }
      if (!wipe) showSky()
    }
    const scale = dpr / p // render pixels per CSS pixel
    // Zoomed in, the walls' tops stay at the area's top and the floor's front runs down toward the dock
    const cy = zoom > 1 ? r.top * scale + (extent.height * fit) / p / 2 : (r.top + r.height / 2) * scale
    for (const s of built()) s.view.frame(fit / p, (r.left + r.width / 2) * scale, cy, w, h)
    dirty = true
  }

  // ---- the change between dioramas
  let wipe = null // { start, dir, oldScene: canvas, oldSky: canvas }
  const snapshot = (src) => {
    const c = document.createElement('canvas')
    c.width = size.w
    c.height = size.h
    c.getContext('2d').drawImage(src, 0, 0)
    return c
  }
  function endWipe() {
    wipe = null
    wipeCanvas.classList.remove('on')
    canvas.style.visibility = backCanvas.style.visibility = ''
    showSky()
  }
  /** Draw the backdrop (if this diorama has one) and the diorama. */
  function render() {
    if (current.backScene) {
      backRenderer.render(current.backScene, current.view.camera)
      backShown = true
    } else if (backShown) {
      backRenderer.clear()
      backShown = false
    }
    renderer.render(current.scene, current.view.camera)
  }
  /** The backdrop and the diorama together, as one picture (the wipe's old and new scenes). */
  function scenery(into) {
    const c = into ?? document.createElement('canvas')
    c.width = size.w
    c.height = size.h
    const ctx = c.getContext('2d')
    ctx.drawImage(backCanvas, 0, 0)
    ctx.drawImage(canvas, 0, 0)
    return c
  }
  const nowImg = document.createElement('canvas')
  /** Draw the wipe at `p` (0..1): the new scene and sky where the front has passed, the old ones ahead of it. */
  function drawWipe(p) {
    const { w, h } = size
    const cell = Math.max(2, Math.round(w / 120)), cols = Math.ceil(w / cell), rows = Math.ceil(h / cell), jag = 10
    const front = p * (cols + jag * 2) - jag
    const passed = new Path2D(), edge = WIPE_EDGE.map(() => new Path2D())
    for (let y = 0; y < rows; y++) {
      let run = -1
      for (let x = 0; x <= cols; x++) {
        const d = x < cols ? front - ((wipe.dir > 0 ? cols - 1 - x : x) + hash(x >> 1, y) * jag) : -Infinity
        if (d > 0 && run < 0) run = x
        if (d <= 0 && run >= 0) {
          passed.rect(run * cell, y * cell, (x - run) * cell, cell)
          run = -1
        }
        if (d > -1 && d < 3) edge[Math.max(0, Math.min(3, Math.floor(d + 1)))].rect(x * cell, y * cell, cell, cell)
      }
    }
    for (const [ctx, old, now] of [[skyCtx, wipe.oldSky, current.skyImg], [wipeCtx, wipe.oldScene, scenery(nowImg)]]) {
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(old, 0, 0)
      ctx.save()
      ctx.clip(passed)
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(now, 0, 0)
      ctx.restore()
    }
    wipeCtx.fillStyle = current.accent
    edge.forEach((path, i) => {
      wipeCtx.globalAlpha = WIPE_EDGE[i]
      wipeCtx.fill(path)
    })
    wipeCtx.globalAlpha = 1
  }

  /** Show diorama `name` ('farooq' or 'kaaba'); with `animate`, sweep across from the `dir` side. */
  function show(name, dir = 1, animate = true) {
    if (!RECIPES[name] || sets[name] === current) return
    if (wipe) endWipe()
    const sweep = animate && active && !still && size.w > 0 && current
    if (sweep) {
      // What is on screen now, before the change: the old scene drawn once more, and the sky as shown
      render()
      wipe = { dir, oldScene: scenery(), oldSky: snapshot(skyCanvas) }
    }
    const next = setFor(name) // built now the first time, which may take a moment
    if (wipe) wipe.start = performance.now()
    current?.menu?.setEnabled(false)
    current = next
    current.menu?.setEnabled(true)
    if (sweep) {
      canvas.style.visibility = backCanvas.style.visibility = 'hidden'
      wipeCanvas.classList.add('on')
    } else showSky()
    layout()
  }

  let resizing = 0
  const onResize = () => {
    clearTimeout(resizing)
    resizing = setTimeout(layout, 150)
  }
  // On a phone the home page scrolls, and the diorama's box with it
  const onScroll = () => active && layout()
  const onPointer = (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1
  }
  window.addEventListener('resize', onResize)
  home?.addEventListener('scroll', onScroll, { passive: true })
  if (!still) window.addEventListener('pointermove', onPointer, { passive: true })

  let lastCheck = -1, lastTwinkle = -1
  const loop = startLoop(FPS, (t) => {
    // Quiet motion: the strolling couple, swaying lights and twinkling stars, or the tawaf. None of it with reduced motion.
    if (!current) return
    if (!still) {
      current.life.update(t)
      if (t - lastTwinkle > 0.3) {
        lastTwinkle = t
        current.sky?.twinkle(t)
        if (!wipe) showSky()
      }
      dirty = true
    }
    // Ease toward the pointer; stop drawing once it has settled
    const ex = pointer.tx - pointer.x, ey = pointer.ty - pointer.y
    if (Math.abs(ex) + Math.abs(ey) > 0.002) {
      pointer.x += ex * 0.08
      pointer.y += ey * 0.08
      for (const s of built()) s.view.aim(pointer.x, pointer.y)
      dirty = true
    }
    if (t - lastCheck >= 1 || lastCheck < 0) {
      lastCheck = t
      const clock = sets.farooq?.life.clock // the courtyard's wall clock, once it is built
      if (clock) {
        const now = new Date(), next = nextPrayer(now)
        const [h, m] = hoursMinutes(now)
        const nh = next ? hoursMinutes(next.time) : null
        clock.setTime(h, m, nh ? nh[0] + nh[1] / 60 : null)
      }
      dirty = true // the clock, and the boxes on the walls may have changed size (the clock's digits)
    }
    if (!dirty && !wipe) return
    render()
    if (wipe) {
      const p = (performance.now() - wipe.start) / WIPE_MS
      if (p >= 1) endWipe()
      else drawWipe(p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2)
    }
    walls.place(current.view.camera, size.css[0], size.css[1], active)
    current.menu?.place()
    dirty = false
  })
  loop.setPaused(true)

  return {
    show,
    /** Show and run it, or hide and stop it (other pages, scenery mode, a 2D background). */
    setActive(on) {
      if (on === active) return
      active = on
      if (wipe) endWipe()
      for (const c of [canvas, skyCanvas, backCanvas]) c.classList.toggle('on', on)
      document.documentElement.classList.toggle('diorama-home', on)
      loop.setPaused(!on)
      if (on) layout()
      else {
        for (const s of built()) s.menu?.clear()
        walls.unmount()
      }
    },
    destroy() {
      loop.stop()
      clearTimeout(resizing)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointer)
      home?.removeEventListener('scroll', onScroll)
      renderer.dispose()
      backRenderer.dispose()
      walls.unmount()
      for (const c of [canvas, skyCanvas, wipeCanvas, backCanvas, walls.layer]) c.remove()
    },
  }
}
