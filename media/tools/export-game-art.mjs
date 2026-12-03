// Exports the picked LIST GAMES end-screen line art to public/art/games/<slug>.avif + .jpg.
// Source: visuals/imagery-concepts/c-final/raw/<slug>-<variant>.png (Codex image_generation).
// Usage: node media/tools/export-game-art.mjs slug=variant [slug=variant ...]
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../../', import.meta.url))
const raw = join(root, 'visuals/imagery-concepts/c-final/raw')
const out = join(root, 'public/art/games')
mkdirSync(out, { recursive: true })

for (const arg of process.argv.slice(2)) {
  const [slug, v] = arg.split('=')
  const img = sharp(join(raw, `${slug}-${v}.png`)).resize(1600, 900, { fit: 'cover' })
  const a = await img.clone().avif({ quality: 50, effort: 6 }).toFile(join(out, `${slug}.avif`))
  const j = await img.clone().jpeg({ quality: 80, mozjpeg: true }).toFile(join(out, `${slug}.jpg`))
  console.log(`${slug} <- v${v}: avif ${(a.size / 1024).toFixed(0)}K, jpg ${(j.size / 1024).toFixed(0)}K`)
}
