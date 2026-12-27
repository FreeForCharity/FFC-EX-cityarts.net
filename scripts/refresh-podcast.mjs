// Reads City Arts & Lectures' public podcast feed and writes data/podcast.json,
// the list the audio pages and players are built from.
//
//   node scripts/refresh-podcast.mjs
//
// The deploy runs this once a day. The saved list is only replaced by a good
// answer, and a show that later drops out of the feed stays in the list, so a
// feed that is down can never empty the pages.
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const FEED = 'https://feeds.feedburner.com/CityArts'
const FILE = 'data/podcast.json'
const AGENT = 'FFC-EX-cityarts.net/1.0 (+https://github.com/FreeForCharity/FFC-EX-cityarts.net)'

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

export function decode(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name) => {
    if (name[0] === '#') {
      const hex = name[1].toLowerCase() === 'x'
      return String.fromCodePoint(parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10))
    }
    return ENTITIES[name.toLowerCase()] ?? whole
  })
}

function field(xml, tag) {
  const found = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`))
  if (!found) return ''
  const raw = found[1].trim()
  const cdata = raw.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/)
  return cdata ? cdata[1].trim() : decode(raw).trim()
}

// Plain paragraphs only: nothing from the feed is ever used as markup.
export function plainText(markup) {
  return decode(markup.replace(/<(br|\/p|\/div|\/li)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ''))
    .replace(/[ \t\u00a0]+/g, ' ')
    .split(/\s*\n\s*/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')
}

export function seconds(value) {
  if (!/^\d+(:\d+){0,2}$/.test(value)) return 0
  return value.split(':').reduce((total, part) => total * 60 + Number(part), 0)
}

export function parseFeed(xml) {
  const shows = []
  for (const [, item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)) {
    const enclosure = item.match(/<enclosure\b[^>]*\burl="([^"]+)"/)
    const audio = enclosure ? decode(enclosure[1]).replace(/^http:/, 'https:') : ''
    const date = new Date(field(item, 'pubDate'))
    const title = plainText(field(item, 'title')).replace(/\n/g, ' ')
    const id = field(item, 'guid') || audio
    const picture = item.match(/<itunes:image\b[^>]*\bhref="(https:[^"]+)"/)
    if (!title || !audio.startsWith('https://') || Number.isNaN(date.getTime())) continue
    shows.push({
      id,
      title,
      date: date.toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }),
      seconds: seconds(field(item, 'itunes:duration')),
      audio,
      ...(picture && { image: decode(picture[1]) }),
      text: plainText(field(item, 'content:encoded') || field(item, 'description')),
    })
  }
  return shows
}

// New answers win; shows the feed no longer lists are kept.
export function merge(saved, fresh) {
  const byId = new Map([...saved, ...fresh].map((show) => [show.id, show]))
  return [...byId.values()].sort(
    (a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title)
  )
}

async function main() {
  let saved = []
  try {
    saved = JSON.parse(readFileSync(FILE, 'utf8'))
  } catch {
    console.log('No saved list yet.')
  }
  const answer = await fetch(FEED, {
    headers: { 'user-agent': AGENT, accept: 'application/rss+xml, application/xml' },
    signal: AbortSignal.timeout(30_000),
  })
  if (!answer.ok) throw new Error(`The feed answered ${answer.status}. The saved list stays.`)
  const fresh = parseFeed(await answer.text())
  if (!fresh.length) throw new Error('The feed held no shows. The saved list stays.')
  const list = merge(saved, fresh)
  writeFileSync(FILE, JSON.stringify(list, null, 1) + '\n')
  console.log(
    `${fresh.length} shows in the feed, ${list.length} in the list, newest ${list[0].date}.`
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}
