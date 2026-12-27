#!/usr/bin/env node
/**
 * Say on each policy page that it is Free For Charity's standard wording.
 *
 * This site is a preview that City Arts & Lectures has not adopted, but the
 * template's policy pages speak in the charity's name ("we grant refunds...").
 * The preview line on top is the place to say so; the policy wording itself
 * stays as the template has it. Delete this step when the charity adopts them.
 *
 *   node scripts/mark-policy-pages.mjs [outDir]       (default: out)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const POLICY_PAGES = [
  'privacy-policy',
  'cookie-policy',
  'terms-of-service',
  'donation-policy',
  'vulnerability-disclosure-policy',
  'security-acknowledgements',
]

export const NOTE =
  '<br />This page is Free For Charity’s standard wording. City Arts &amp; Lectures has not adopted it.'

/** Returns the pages that were changed. */
export function markPolicyPages(outDir) {
  return POLICY_PAGES.filter((name) => {
    const path = join(outDir, name, 'index.html')
    if (!existsSync(path)) return false
    const html = readFileSync(path, 'utf8')
    if (html.includes(NOTE)) return false
    const marked = html.replace(/(<aside id="preview-note"[\s\S]*?)(<\/aside>)/, `$1${NOTE}$2`)
    if (marked === html) return false
    writeFileSync(path, marked)
    return true
  })
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const done = markPolicyPages(resolve(process.argv[2] || 'out'))
  console.log(`[mark-policy-pages] ${done.length} policy page(s) marked`)
}
