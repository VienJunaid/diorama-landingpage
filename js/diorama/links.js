/*
 * The diorama as the site's menu: one table of what each object is called and where it leads.
 * interact.js reads it for the mouse, touch and keyboard; the keyboard links follow its order.
 *
 * - objects: the voxel objects (scene.js) that pick and highlight together
 * - href: the section it opens; without one, the home page handles it (the time panel)
 * - anchor: where the label sits, if not over the top of the objects (the masjid's label goes by its door)
 */
export const LINKS = [
  { id: 'about', label: 'About me', go: 'read', objects: ['masjid'], href: '#about', anchor: [0, 7, -11] },
  { id: 'experience', label: 'Experience', go: 'see', objects: ['experience'], href: '#experience' },
  { id: 'projects', label: 'Projects', go: 'see', objects: ['projects'], href: '#projects' },
  { id: 'resume', label: 'Resume', go: 'get', objects: ['resume'], href: '#resume' },
  { id: 'tools', label: 'Tools', go: 'open', objects: ['tools'], href: '#tools' },
]
