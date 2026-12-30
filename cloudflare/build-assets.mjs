import { mkdir, copyFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const site = join(root, 'site')
const files = [
  'index.html', 'style.css', 'store.js', 'racks.css', 'racks.js', 'merch.js',
  'admin.html', 'admin.css', 'admin.js', 'management.js', 'logo.svg',
  '0.webp', '1.webp', '2.webp', '3.webp', 'hero.webp',
  'campaign-1.webp', 'campaign-2.webp',
  'hanger-0.webp', 'hanger-1.webp', 'hanger-2.webp', 'hanger-3.webp'
]
await mkdir(site, { recursive: true })
for (const file of files) await copyFile(join(root, file), join(site, file))
console.log(`Prepared ${files.length} public Queen L assets.`)
