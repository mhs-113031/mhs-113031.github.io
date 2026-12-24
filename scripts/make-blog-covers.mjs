// Makes the ready-made blog cover pictures (public/blog/presets/<id>.svg) that students and
// admins can choose for a post. Original artwork: gradients, shapes and Lucide line icons (ISC).
// Run: node scripts/make-blog-covers.mjs
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const icon = async (name) => {
  const file = resolve(`node_modules/lucide-react/dist/esm/icons/${name}.mjs`)
  const mod = await import(pathToFileURL(file))
  if (mod.__iconData) return mod.__iconData.node
  const alias = readFileSync(file, 'utf8').match(/from '\.\/(.+?)\.mjs'/) // renamed icon
  return icon(alias[1])
}
const COVERS = [
  { id: 'school', icon: 'school', small: ['graduation-cap', 'book-open', 'pencil'], from: '#004a36', to: '#00916a' },
  { id: 'science', icon: 'flask-conical', small: ['atom', 'microscope', 'calculator'], from: '#123a6b', to: '#2f7fd1' },
  { id: 'sports', icon: 'trophy', small: ['medal', 'volleyball', 'timer'], from: '#8a2c0d', to: '#e0661b' },
  { id: 'arts', icon: 'palette', small: ['brush', 'music', 'drama'], from: '#5b1f6e', to: '#c2449b' },
  { id: 'books', icon: 'book-open', small: ['library', 'feather', 'bookmark'], from: '#5a3a12', to: '#b9812f' },
  { id: 'nature', icon: 'leaf', small: ['sprout', 'sun', 'trees'], from: '#1f5c1c', to: '#58a83a' },
  { id: 'celebration', icon: 'party-popper', small: ['star', 'gift', 'sparkles'], from: '#8c1d3b', to: '#e8475f' },
  { id: 'ideas', icon: 'lightbulb', small: ['message-circle', 'pen-line', 'rocket'], from: '#3b2a7a', to: '#6c5ce7' },
]
const attrs = (o) => Object.entries(o).filter(([k]) => k !== 'key').map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${v}"`).join(' ')
const draw = (nodes) => nodes.map(([tag, a]) => `<${tag} ${attrs(a)}/>`).join('')
const place = (nodes, x, y, size, opacity, rotate = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${rotate} ${size / 2} ${size / 2}) scale(${size / 24})" fill="none" stroke="#fff" stroke-width="${(1.6 * 24 / size * 4).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}">${draw(nodes)}</g>`

mkdirSync('public/blog/presets', { recursive: true })
for (const c of COVERS) {
  const big = await icon(c.icon)
  const small = await Promise.all(c.small.map(icon))
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.from}"/><stop offset="1" stop-color="${c.to}"/></linearGradient>
<radialGradient id="r" cx=".8" cy=".2" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
<rect width="1200" height="630" fill="url(#g)"/><rect width="1200" height="630" fill="url(#r)"/>
<circle cx="1080" cy="560" r="230" fill="#fff" opacity=".06"/><circle cx="120" cy="40" r="160" fill="#fff" opacity=".07"/>
<circle cx="600" cy="315" r="190" fill="#fff" opacity=".1"/>
${place(big, 450, 165, 300, 0.95)}
${place(small[0], 130, 330, 150, 0.35, -12)}
${place(small[1], 920, 90, 140, 0.35, 10)}
${place(small[2], 950, 390, 110, 0.3, -6)}
<g fill="#fff" opacity=".35"><circle cx="300" cy="150" r="6"/><circle cx="860" cy="520" r="8"/><circle cx="1000" cy="300" r="5"/><circle cx="220" cy="520" r="7"/></g>
</svg>
`
  writeFileSync(`public/blog/presets/${c.id}.svg`, svg)
  console.log(c.id, svg.length)
}
