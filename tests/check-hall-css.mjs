import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// The avatar and Radix drawers depend on generated utilities, even when the
// custom hall stylesheet itself loads correctly.
const root = '.next/static'
const css = readdirSync(root, { recursive: true })
  .filter(file => file.endsWith('.css'))
  .map(file => readFileSync(join(root, file), 'utf8'))
  .join('\n')
for (const rule of ['.hall-me{', '.size-10{', '.fixed{position:fixed', '.inset-0{', '.z-50{z-index:50']) {
  if (!css.includes(rule)) throw new Error('Missing hall CSS after build: ' + rule)
}
if (/@tailwind\s+utilities\b|@apply\s/.test(css)) throw new Error('Uncompiled Tailwind directives')
console.log('Hall avatar and drawer CSS verified')
