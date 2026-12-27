#!/usr/bin/env node
/**
 * Fills the marked parts of the copied pages after the build.
 *
 * A page marks a part with `<!-- fill:NAME -->` and `<!-- /fill -->`. What the
 * page holds between the two is used as it is, unless this script has
 * something newer for that name.
 *
 *   zeffy-donate   the Zeffy form for the address in data/giving.json. With no
 *                  address the page keeps its labelled sample.
 *
 *   node scripts/fill-pages.mjs [outDir]       (default: out)
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ZEFFY =
  /^https:\/\/www\.zeffy\.com\/(?:([a-z]{2}-[A-Z]{2})\/)?(?:embed\/)?([a-z-]+)\/([\w-]+)\/?$/

/** The form for a Zeffy address, or '' for no address. A wrong address stops the build. */
export function zeffyForm(address, title) {
  if (!address) return ''
  const parts = address.match(ZEFFY)
  if (!parts) {
    throw new Error(`data/giving.json: "${address}" is not the address of a form on www.zeffy.com`)
  }
  const [, language, kind, name] = parts
  const base = `https://www.zeffy.com/${language ? `${language}/` : ''}`
  return (
    `<iframe class="zeffy-form" title="${title}" src="${base}embed/${kind}/${name}" ` +
    `allow="payment" loading="lazy"></iframe>\n` +
    `<p class="small"><a href="${base}${kind}/${name}">Open this form on Zeffy</a></p>`
  )
}

/** Puts the parts into one page. A part with no new text keeps what the page has. */
export function fill(html, parts) {
  return html.replace(
    /(<!-- fill:([\w-]+) -->)([\s\S]*?)(<!-- \/fill -->)/g,
    (whole, open, name, old, close) => (parts[name] ? `${open}\n${parts[name]}\n${close}` : whole)
  )
}

export function pages(dir) {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
    .map((entry) => join(entry.parentPath, entry.name))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const giving = JSON.parse(readFileSync('data/giving.json', 'utf8'))
  const parts = {
    'zeffy-donate': zeffyForm(giving.zeffy.donate, 'Donation form on Zeffy'),
  }
  let changed = 0
  for (const path of pages(resolve(process.argv[2] || 'out'))) {
    const html = readFileSync(path, 'utf8')
    const filled = fill(html, parts)
    if (filled === html) continue
    writeFileSync(path, filled)
    changed += 1
  }
  console.log(`[fill-pages] ${changed} page(s) filled`)
}
