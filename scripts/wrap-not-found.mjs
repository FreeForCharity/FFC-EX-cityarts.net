#!/usr/bin/env node
/**
 * Put the "page not found" page in the site's own look.
 *
 * GitHub Pages serves out/404.html for a missing address at any depth, so the
 * page can't use the relative links the home page has. This takes the home
 * page as the shell, points its links and files at the site's base path, and
 * puts the not-found text inside. Runs after ffc-wrap-policy-pages.mjs, which
 * does the same for the policy pages.
 *
 *   node scripts/wrap-not-found.mjs [outDir]       (default: out)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WRAP_MARKER, liftRelativeUrls, wrapPolicyPage } from './ffc-wrap-policy-pages.mjs'

/** The shell's relative links as absolute ones under `basePath`. */
export function rootUrls(html, basePath = '') {
  return liftRelativeUrls(html, 1).replace(
    /(\s(?:src|href|action)=["'])\.\.\/(?:\.\/)?/gi,
    (m, attr) => `${attr}${basePath}/`
  )
}

/** Returns the files that were rewritten. */
export function wrapNotFound(outDir, basePath = '') {
  const shellPath = join(outDir, 'index.html')
  if (!existsSync(shellPath)) return []
  const shell = rootUrls(readFileSync(shellPath, 'utf8'), basePath)
  return ['404.html', join('404', 'index.html')].filter((name) => {
    const path = join(outDir, name)
    if (!existsSync(path)) return false
    const page = readFileSync(path, 'utf8')
    if (page.includes(`id="${WRAP_MARKER}"`)) return false
    const wrapped = wrapPolicyPage(shell, page, null, 0)
    if (!wrapped) return false
    writeFileSync(path, wrapped)
    return true
  })
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const done = wrapNotFound(
    resolve(process.argv[2] || 'out'),
    process.env.NEXT_PUBLIC_BASE_PATH || ''
  )
  console.log(`[wrap-not-found] ${done.join(', ') || 'nothing'} wrapped in the site's own design`)
}
