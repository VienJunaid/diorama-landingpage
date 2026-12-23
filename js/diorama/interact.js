import { Raycaster, Vector2, Vector3 } from 'three'
import { LINKS } from './links.js'

/*
 * The diorama's menu behaviour (the label and links are HTML, so they stay sharp and accessible):
 *
 * - Mouse: pointing at an object highlights it and shows its label; a click opens it.
 * - Touch: the first tap highlights and labels it, a second tap on it (or on its label) opens it,
 *   and a tap on empty ground clears it. Taps are read on pointerup: iOS Safari only sends click
 *   to elements it thinks are clickable, and fakes a hover first.
 * - Keyboard: real links, in LINKS order, visually hidden; focusing one highlights its object and
 *   shows the label, which is the visible focus. Enter follows the link.
 */

export function createInteraction({ isActive = () => true, root, canvas, camera, world, onOpen, onClear, onChange }) {
  const byObject = new Map(LINKS.flatMap((l) => l.objects.map((o) => [o, l])))
  // Everything that can be picked or stand in the way, but not the ground or the lights
  const targets = [...world.objects.entries()].filter(([name]) => name !== 'ground').flatMap(([, o]) => o.group.children)
  const anchors = new Map(LINKS.map((l) => {
    if (l.anchor) return [l.id, new Vector3(...l.anchor)]
    const b = l.objects.map((o) => world.objectBounds(o))
    const min = [0, 1, 2].map((i) => Math.min(...b.map((x) => x.min[i]))), max = [0, 1, 2].map((i) => Math.max(...b.map((x) => x.max[i])))
    return [l.id, new Vector3((min[0] + max[0]) / 2, max[1], (min[2] + max[2]) / 2)]
  }))

  // The label: a link like any other, so a tap on it opens the section too
  const label = document.createElement('a')
  label.className = 'diorama-label'
  label.tabIndex = -1
  label.setAttribute('aria-hidden', 'true')
  root.append(label)

  // The keyboard route: real links in the same order as the objects
  const nav = document.createElement('nav')
  nav.className = 'diorama-links'
  nav.setAttribute('aria-label', 'Courtyard menu')
  for (const l of LINKS) {
    const a = document.createElement(l.href ? 'a' : 'button')
    a.textContent = l.label
    if (l.href) a.href = l.href
    else a.type = 'button'
    a.addEventListener('focus', () => select(l, 'focus'))
    a.addEventListener('blur', () => selected?.via === 'focus' && clear())
    a.addEventListener('click', () => !l.href && onOpen(l))
    nav.append(a)
  }
  root.append(nav)

  let selected = null // { link, via: 'hover' | 'tap' | 'focus' }

  function select(link, via) {
    if (selected?.link === link) {
      selected.via = via
      return
    }
    if (selected) for (const o of selected.link.objects) world.highlight(o, false)
    selected = { link, via }
    for (const o of link.objects) world.highlight(o, true)
    label.innerHTML = ''
    const name = Object.assign(document.createElement('span'), { className: 'name', textContent: link.label })
    const dots = Object.assign(document.createElement('span'), { className: 'dots' })
    const go = Object.assign(document.createElement('span'), { className: 'go', textContent: `${link.go} ▸` })
    label.append(name, dots, go)
    if (link.href) label.href = link.href
    else label.removeAttribute('href')
    label.classList.add('on')
    label.classList.toggle('focus', via === 'focus')
    place()
    onChange()
  }

  function clear() {
    if (!selected) return
    for (const o of selected.link.objects) world.highlight(o, false)
    selected = null
    label.classList.remove('on', 'focus')
    root.style.cursor = ''
    onChange()
  }

  /** Keep the label over its object as the camera moves or the page scrolls. */
  const v = new Vector3()
  function place() {
    if (!selected) return
    v.copy(anchors.get(selected.link.id)).project(camera)
    const r = canvas.getBoundingClientRect()
    label.style.left = `${r.left + ((v.x + 1) / 2) * r.width}px`
    label.style.top = `${r.top + ((1 - v.y) / 2) * r.height}px`
  }

  const ray = new Raycaster(), ndc = new Vector2()
  /** The link under a point on screen, or null. */
  function pick(x, y) {
    const r = canvas.getBoundingClientRect()
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObjects(targets, false)[0]
    return hit ? byObject.get(hit.object.userData.object) ?? null : null
  }

  // Pointer events are read on the whole document while the diorama is showing: on a wide screen
  // the page lets them through to the boxes on the glass walls. Boxes, links, buttons and the dock are left alone.
  const surface = document.documentElement
  const ours = (e) => isActive() && !e.target.closest('a, button, .panel, .sheet, .dock')
  let pointerType = 'mouse'
  document.addEventListener('pointerdown', (e) => { pointerType = e.pointerType })
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !isActive()) return
    const link = ours(e) ? pick(e.clientX, e.clientY) : null
    surface.style.cursor = link ? 'pointer' : ''
    if (link) select(link, 'hover')
    else if (selected?.via === 'hover') clear()
  })
  document.addEventListener('pointerleave', () => selected?.via === 'hover' && clear())
  document.addEventListener('click', (e) => {
    if (pointerType !== 'mouse' || !ours(e)) return
    const link = pick(e.clientX, e.clientY)
    if (link) onOpen(link)
    else onClear()
  })
  document.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse' || !ours(e)) return
    const link = pick(e.clientX, e.clientY)
    if (!link) {
      clear()
      onClear()
    } else if (selected?.link === link) onOpen(link)
    else select(link, 'tap')
  })
  label.addEventListener('click', (e) => {
    if (!selected) return
    e.preventDefault()
    onOpen(selected.link)
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isActive()) {
      clear()
      onClear()
    }
  })

  return {
    place,
    clear,
    get selected() { return selected?.link ?? null },
    /** Take the keyboard links out of the tab order (and clear) while another diorama is shown. */
    setEnabled(on) {
      nav.hidden = !on
      if (!on) clear()
    },
  }
}
