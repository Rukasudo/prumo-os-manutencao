// Pós-build: gera dist/sw.js (precache com hash) e dist/_headers (CSP Report-Only com hash do script inline).
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, relative } from 'node:path'

const walk = (d, o = []) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p, o) : o.push(p) } return o }

export function pwa() {
  let outDir = 'dist'
  return {
    name: 'prumo-pwa',
    apply: 'build',
    configResolved(c) { outDir = c.build.outDir },
    closeBundle() {
      if (!existsSync(join(outDir, 'index.html'))) return // o build falhou antes: deixa aparecer o erro real
      const files = walk(outDir).map((p) => '/' + relative(outDir, p).replace(/\\/g, '/')).filter((p) => !['/sw.js', '/_headers', '/robots.txt', '/sitemap.xml', '/og.png'].includes(p))
      const html = readFileSync(join(outDir, 'index.html'), 'utf8')
      const hash = createHash('sha256').update(files.map((f) => f + statSync(join(outDir, f)).size).join('|') + html).digest('hex').slice(0, 10)
      const sw = readFileSync('scripts/sw.template.js', 'utf8').replace('__VERSION__', hash).replace('__FILES__', JSON.stringify(['/', ...files.filter((f) => f !== '/index.html')]))
      writeFileSync(join(outDir, 'sw.js'), sw)
      const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)
      let h = existsSync('public/_headers') ? readFileSync('public/_headers', 'utf8') : ''
      h = h.replace('__SCRIPT_HASHES__', inline.join(' '))
      writeFileSync(join(outDir, '_headers'), h)
    },
  }
}
