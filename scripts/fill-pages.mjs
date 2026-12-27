#!/usr/bin/env node
/**
 * Fills the marked parts of the copied pages after the build, and adds what
 * WordPress used to make: a page per event and recording, the events feed and
 * the search list.
 *
 * A page marks a part with `<!-- fill:NAME -->` and `<!-- /fill -->`. The
 * names come from `listParts()` in events.mjs, plus:
 *
 *   zeffy-donate, zeffy-membership, zeffy-gift
 *                  the Zeffy forms for the addresses in data/giving.json. With
 *                  no address the page stays as it is.
 *   contact-form   a Microsoft form in place of the one that writes an email.
 *
 *   node scripts/fill-pages.mjs [outDir]       (default: out)
 *
 * BUILD_DATE=2027-03-02 builds the site as it will look on that day.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join as joinPath, relative as relativePath, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  describe,
  escape,
  eventMain,
  join,
  listParts,
  relative,
  rss,
  searchEntry,
  stripTags,
} from './events.mjs'

const toPosix = (path) => path.replaceAll('\\', '/')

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

const panel = (form, title) =>
  form &&
  `<section class="way" aria-labelledby="way-zeffy">\n<h3 id="way-zeffy">${title}</h3>\n${form}\n</section>`

/** A Microsoft Forms contact form in the page, or '' to keep the one that writes an email. */
export function contactForm(address) {
  if (!address) return ''
  if (!/^https:\/\/forms\.(office\.com|cloud\.microsoft)\/[\w/.?=&%-]+$/.test(address)) {
    throw new Error(`data/giving.json: "${address}" is not the address of a Microsoft form`)
  }
  const src = `${address}${address.includes('?') ? '&' : '?'}embed=true`
  return `<iframe class="zeffy-form" title="Contact form" src="${escape(src)}" loading="lazy"></iframe>`
}

/** Puts the parts into one page. A part with no new text keeps what the page has. */
export function fill(html, parts, prepare = (part) => part) {
  return html.replace(
    /(<!-- fill:([\w-]+) -->)([\s\S]*?)(<!-- \/fill -->)/g,
    (whole, open, name, old, close) =>
      parts[name] ? `${open}\n${prepare(parts[name])}\n${close}` : whole
  )
}

export function pages(dir) {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
    .map((entry) => joinPath(entry.parentPath, entry.name))
}

/** Plain text of a page's own main part, without the parts filled from the lists. */
function pageText(html) {
  const own = html
    .slice(html.indexOf('<main'), html.indexOf('</main>'))
    .replace(/<!-- fill:[\s\S]*?<!-- \/fill -->/g, ' ')
    .replace(/<h2 class="title">[\s\S]*?<\/h2>/, ' ')
    .replace(/<(noscript|select)\b[\s\S]*?<\/\1>/g, ' ')
    .replace(/<\/|<br/g, ' $&')
  return stripTags(own)
    .replace(/&(?:nbsp|laquo|raquo|mdash|rarr);/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

const NOT_SEARCHED = new Set(['', 'search', 'past/archive', 'past', 'audio', 'events', 'radio'])

function main(out) {
  const read = (name) => JSON.parse(readFileSync(`data/${name}.json`, 'utf8'))
  const joined = join(
    { events: read('events'), podcast: read('podcast'), radio: read('radio') },
    process.env.BUILD_DATE ? new Date(`${process.env.BUILD_DATE}T20:00:00Z`) : new Date()
  )
  const giving = read('giving')
  const parts = {
    ...listParts(joined),
    'zeffy-donate': zeffyForm(giving.zeffy.donate, 'Donation form on Zeffy'),
    'zeffy-membership': panel(
      zeffyForm(giving.zeffy.membership, 'Membership form on Zeffy'),
      'Become a member through Zeffy'
    ),
    'zeffy-gift': panel(
      zeffyForm(giving.zeffy.gift, 'Gift certificate form on Zeffy'),
      'Buy a gift certificate through Zeffy'
    ),
    'contact-form': contactForm(giving.contactForm),
  }

  const index = []
  let filled = 0
  for (const path of pages(out)) {
    const html = readFileSync(path, 'utf8')
    const name = toPosix(relativePath(out, path)).replace(/\/?index\.html$/, '')
    const depth = name ? name.split('/').length : 0
    if (html.includes('wp-theme-cityarts2023') && !NOT_SEARCHED.has(name)) {
      const title = html
        .match(/<title>([^<|]*)/)?.[1]
        .trim()
        .replace(/&amp;/g, '&')
      const text = pageText(html)
      if (title && text) index.push({ t: title, u: `${name}/`, x: text })
    }
    const next = fill(html, parts, (part) => relative(part, depth))
    if (next === html) continue
    writeFileSync(path, next)
    filled += 1
  }

  const template = readFileSync('templates/event.html', 'utf8')
  const events = [...joined.upcoming, ...joined.past, ...joined.alone]
  for (const event of events) {
    const values = {
      title: escape(event.title),
      description: escape(describe(event)),
      main: relative(eventMain(event, joined.day), 2),
    }
    const folder = joinPath(out, 'event', event.slug)
    mkdirSync(folder, { recursive: true })
    writeFileSync(
      joinPath(folder, 'index.html'),
      template.replace(/\{\{(title|description|main)\}\}/g, (whole, name) => values[name])
    )
    index.push(searchEntry(event))
  }

  const domain = existsSync('public/CNAME') && readFileSync('public/CNAME', 'utf8').trim()
  const site = domain
    ? `https://${domain}/`
    : 'https://freeforcharity.github.io/FFC-EX-cityarts.net/'
  writeFileSync(joinPath(out, 'feed.xml'), rss(joined, site))
  writeFileSync(joinPath(out, 'search-index.json'), JSON.stringify(index))
  console.log(
    `[fill-pages] ${joined.day}: ${filled} pages filled, ${joined.upcoming.length} upcoming, ` +
      `${joined.past.length} past, ${joined.alone.length} more recordings, ${index.length} in the search`
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(resolve(process.argv[2] || 'out'))
}
