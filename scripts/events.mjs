/**
 * Everything about events, recordings and broadcasts, built from three lists:
 *
 *   data/events.json    the events, upcoming and past, kept by hand
 *   data/radio.json     the Sunday broadcasts, kept by hand
 *   data/podcast.json   the recordings, read from the public podcast feed
 *
 * An event is upcoming until its day is over in San Francisco. A recording is
 * matched to its event by name and date, or by the event's own "episode".
 * Recordings with no event in the list get a page of their own.
 */

export const LIVE = 'https://www.cityarts.net/'

const ZONE = 'America/Los_Angeles'
const DAY = 86_400_000

export const escape = (text) =>
  String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

export const today = (now = new Date()) => now.toLocaleDateString('en-CA', { timeZone: ZONE })

/** Text without tags, however they are nested. The result is still escaped before it is shown. */
export function stripTags(html) {
  let text = html
  let before
  do {
    before = text
    text = before.replace(/<[^>]*>/g, '')
  } while (text !== before)
  return text
}

const show = (date, options) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...options })

export const longDate = (date) =>
  show(date, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
export const cardDate = (date) =>
  show(date, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })
export const slideDate = (date) => show(date, { weekday: 'short', month: 'short', day: 'numeric' })
export const listDate = (date) => show(date, { year: 'numeric', month: 'short', day: 'numeric' })
export const radioDate = (date) => show(date, { year: 'numeric', month: '2-digit', day: '2-digit' })

const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export const slugify = (text) =>
  plain(text)
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

function words(title) {
  return plain(title)
    .toLowerCase()
    .replace(/^(encore|rebroadcast)\b:?/, '')
    .replace(/^an? (conversation|evening) with\b/, '')
    .replace(/[’'.]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((word) => word && !['and', 'the', 'dr', 'sir', 'with', 'of', 'a', 'on'].includes(word))
}

export function sameName(one, two) {
  const [few, many] = [words(one), words(two)].sort((a, b) => a.length - b.length)
  if (!few.length) return false
  return few.length === many.length || few.length > 1
    ? few.every((word) => many.includes(word))
    : false
}

const daysBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / DAY

/** Joins the three lists. Every entry gets a slug, a page address and, where there is one, a recording. */
export function join({ events, podcast, radio }, now) {
  const free = new Set(podcast)
  const byId = new Map(podcast.map((episode) => [episode.id, episode]))
  const all = events.map((event) => ({ ...event }))
  for (const event of all.filter((event) => event.episode)) {
    event.recording = byId.get(event.episode)
    free.delete(event.recording)
  }
  for (const event of all.filter((event) => !event.recording && event.episode !== false)) {
    event.recording = [...free]
      .filter((episode) => {
        const days = daysBetween(event.date, episode.date)
        return days >= 0 && days <= 400 && sameName(event.title, episode.title)
      })
      .sort((a, b) => a.date.localeCompare(b.date))[0]
    free.delete(event.recording)
  }
  const taken = new Set(all.map((event) => event.slug))
  const alone = [...free].map((episode) => {
    const slug = `${slugify(episode.title)}-${episode.date}`
    if (taken.has(slug)) throw new Error(`Two recordings share the page name ${slug}`)
    taken.add(slug)
    return {
      slug,
      title: episode.title,
      date: episode.date,
      recording: episode,
      onlyRecording: true,
    }
  })
  const day = today(now)
  const newest = (a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title)
  const upcoming = all.filter((event) => event.date >= day).sort((a, b) => newest(b, a))
  const past = all.filter((event) => event.date < day).sort(newest)

  // The schedule is the kept list, plus any newer show the podcast already has.
  const entries = [...all, ...alone]
  const schedule = radio.map((show) => {
    const target =
      entries.find((entry) => entry.slug === show.event) ??
      entries.find(
        (entry) =>
          entry.recording &&
          Math.abs(daysBetween(show.date, entry.recording.date)) <= 7 &&
          sameName(show.title, entry.recording.title)
      )
    return { ...show, target }
  })
  const first = radio.reduce((low, show) => (show.date < low ? show.date : low), '9999')
  for (const entry of entries) {
    const date = entry.recording?.date
    if (!date || date < first || schedule.some((show) => show.target === entry)) continue
    schedule.push({ date, title: entry.title, target: entry })
  }
  schedule.sort((a, b) => b.date.localeCompare(a.date))
  return { day, upcoming, past, alone: alone.sort(newest), schedule }
}

const page = (entry) => `/event/${entry.slug}/`

const tickets = (event) =>
  event.tickets
    ? `<p class="postmeta buy-tix"><a class="button tickets" href="${escape(event.tickets)}" aria-label="Buy tickets online" target="_blank" rel="noopener"><span>Tickets</span></a></p>`
    : ''

const donate = (event) =>
  event.onlyRecording
    ? ''
    : `<p class="postmeta"><a class="button tickets" href="/donate/?event=${escape(event.slug)}" aria-label="Donate in support of this event"><span>Donate</span></a></p>`

const heading = (event) =>
  `<span class="primary">${escape(event.title)}</span>` +
  (event.subtitle ? ` <span class="secondary">${escape(event.subtitle)}</span>` : '')

function card(event, { front = false, past = false } = {}) {
  const tag = front ? 'h2' : 'h3'
  const date = past ? listDate(event.date) : front ? slideDate(event.date) : cardDate(event.date)
  const picture = event.image
    ? `<img class="event-photo tiny" src="/${escape(event.image)}" width="380" height="380" alt=""${past ? ' loading="lazy"' : ''}>`
    : ''
  return (
    `<div class="${front ? 'event-fp ' : ''}event"><a class="event-thumb" href="${page(event)}" aria-label="${escape(event.title)}">${picture}</a>` +
    `<div class="event-summary"><${tag} class="event-title"><a href="${page(event)}">${heading(event)}</a></${tag}><p class="date">${date}</p>` +
    (past ? (event.recording ? donate(event) : '') : tickets(event)) +
    '</div></div>'
  )
}

const grid = (cards) => `<div class="events-wrapper">\n${cards.join('\n')}\n</div>`
const NONE = '<h3>No upcoming events</h3>'

function slides(events) {
  const own = events
    .filter((event) => event.slide)
    .map((event) => ({
      href: page(event),
      ...event.slide,
    }))
  const all = [
    ...own,
    {
      href: '/membership/',
      image: 'assets/img/hero/become-a-member.jpg',
      alt: 'You Deserve a Night Out. *and discounted tickets. Become a member of City Arts & Lectures.',
    },
  ]
  return all
    .map(
      ({ href, image, alt }, i) =>
        `<div class="slide"><a href="${href}"><img${i ? '' : ' fetchpriority="high"'} alt="${escape(alt)}" src="/${image}" width="1280" height="642"></a></div>`
    )
    .join('\n')
}

function radioLists({ day, schedule }) {
  const row = ({ date, title, target, event }) =>
    `<p><span class="col">${radioDate(date)}</span><span class="col"><a href="${target ? page(target) : `${LIVE}event/${event}/`}">${escape(title)}</a></span></p>`
  const next = schedule.filter((show) => show.date >= day).reverse()
  const gone = schedule.filter((show) => show.date < day)
  const list = (name, rows) =>
    rows.length
      ? `<h3 class="clear">${name}</h3>\n<div class="events-radio">\n${rows.map(row).join('\n')}\n</div>`
      : ''
  return [list('Upcoming Schedule', next), list('Past Schedule', gone.slice(0, 40))]
    .filter(Boolean)
    .join('\n')
}

function archive({ past, alone }) {
  const years = new Map()
  for (const entry of [...past, ...alone].sort((a, b) => b.date.localeCompare(a.date))) {
    const year = entry.date.slice(0, 4)
    years.set(year, [...(years.get(year) ?? []), entry])
  }
  const row = (entry) =>
    `<li><span class="col">${listDate(entry.date)}</span> <a href="${page(entry)}">${escape(entry.title)}</a>${entry.recording ? '' : ' <span class="no-audio">no recording</span>'}</li>`
  return (
    `<p class="year-links">${[...years.keys()].map((year) => `<a href="#y${year}">${year}</a>`).join(' ')}</p>\n` +
    [...years]
      .map(
        ([year, entries]) =>
          `<h3 id="y${year}">${year}</h3>\n<ul class="archive-list">\n${entries.map(row).join('\n')}\n</ul>`
      )
      .join('\n')
  )
}

/** The marked parts of the list pages, by the name the page gives them. */
export function listParts(joined) {
  const { upcoming, past } = joined
  const parts = {
    'home-slides': slides(upcoming),
    'home-events': upcoming.length
      ? `<div class="events-carousel events-wrapper">${upcoming.map((e) => card(e, { front: true })).join('\n')}</div>`
      : NONE,
    'events-upcoming': upcoming.length ? grid(upcoming.map((e) => card(e))) : NONE,
    'events-past': grid(past.slice(0, 30).map((e) => card(e, { past: true }))),
    'events-audio': grid(
      past
        .filter((e) => e.recording)
        .slice(0, 30)
        .map((e) => card(e, { past: true }))
    ),
    'events-archive': archive(joined),
    'radio-schedule': radioLists(joined),
  }
  for (const series of ['on-life-literature', 'social-studies']) {
    const mine = upcoming.filter((event) => event.series === series)
    parts[`series-${series}`] = mine.length ? grid(mine.map((e) => card(e))) : NONE
  }
  return parts
}

const minutes = (seconds) => {
  const total = Math.round(seconds / 60)
  return total < 60 ? `${total} minutes` : `${Math.floor(total / 60)} hr ${total % 60} min`
}

const player = ({ title, audio, seconds }) =>
  `<div class="audio_player player"><audio controls preload="none" src="${escape(audio)}" aria-label="Recording: ${escape(title)}"></audio></div>\n` +
  `<div class="audio_links"><a class="download_audio" href="${escape(audio)}"><span class="fas fa-download"></span> Download</a>${seconds ? ` <span class="length">${minutes(seconds)}</span>` : ''}</div>`

const paragraphs = (text) =>
  text
    .split('\n')
    .filter(Boolean)
    .map((line) => `<p>${escape(line)}</p>`)
    .join('\n')

/** The main part of one event's or one recording's page. */
export function eventMain(event, day) {
  const upcoming = event.date >= day
  const back = upcoming
    ? '<a href="/events/">&laquo; Upcoming events</a>'
    : `<a href="${event.onlyRecording ? '/past/archive/' : '/past/'}">&laquo; Past events</a>`
  const when = event.onlyRecording
    ? `<p class="broadcast-date"><strong>Podcast:</strong> ${longDate(event.date)}</p>`
    : `<p class="date"><strong>${longDate(event.date)}${event.time ? `<br>${event.time} Pacific Time` : ''}</strong></p>`
  const body = event.body ?? (event.recording ? paragraphs(event.recording.text) : '')
  return [
    `<nav id="events-nav" aria-label="Events">${back}</nav>`,
    '<div class="post">',
    event.image
      ? `<img class="event-photo" src="/${escape(event.image)}" width="380" height="380" alt="">`
      : '',
    '<div class="event-meta">',
    `<h2 class="title">${escape(event.title)}</h2>`,
    event.subtitle ? `<div class="subtitle">${escape(event.subtitle)}</div>` : '',
    when,
    event.broadcast
      ? `<p class="broadcast-date"><strong>KQED Broadcast:</strong> ${event.broadcast.map(radioDate).join(', ')}</p>`
      : '',
    event.venue ? `<p class="venue"><strong>Venue:</strong> ${escape(event.venue)}</p>` : '',
    upcoming ? tickets(event) : event.recording ? donate(event) : '',
    event.recording ? player(event.recording) : '',
    '</div>',
    body
      ? `<div class="content">${body}</div>`
      : `<div class="content"><p><a href="${LIVE}event/${event.slug}/">Read about this event on www.cityarts.net</a></p></div>`,
    '</div>',
  ]
    .filter(Boolean)
    .join('\n')
}

export function describe(event) {
  const text = stripTags(event.body ?? event.recording?.text ?? '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return `${event.title}, City Arts & Lectures, ${longDate(event.date)}`
  return text.length <= 155 ? text : `${text.slice(0, text.lastIndexOf(' ', 155))}…`
}

/** Turns this site's own addresses into ones that work from a page `depth` folders down. */
export function relative(html, depth) {
  const up = depth ? '../'.repeat(depth) : './'
  return html.replace(/\b(href|src)="\/(?!\/)/g, `$1="${up}`)
}

/** The events feed, newest announcement first, as the live site's own feed has it. */
export function rss({ upcoming, past }, site) {
  const items = [...upcoming, ...past]
    .filter((event) => event.added)
    .sort((a, b) => b.added.localeCompare(a.added))
    .slice(0, 20)
    .map((event) => {
      const link = `${site}event/${event.slug}/`
      const intro = `<p><strong>${longDate(event.date)}${event.time ? `, ${event.time} Pacific Time` : ''}</strong>${event.venue ? `<br>${escape(event.venue)}` : ''}</p>`
      return `<item><title>${escape(event.title)}</title><link>${link}</link><guid>${link}</guid><pubDate>${new Date(`${event.added}T12:00:00Z`).toUTCString()}</pubDate><description>${escape(intro + (event.body ?? ''))}</description></item>`
    })
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>City Arts &amp; Lectures</title>
<link>${site}</link>
<atom:link href="${site}feed.xml" rel="self" type="application/rss+xml"/>
<description>Live &amp; on Public Radio</description>
<language>en-US</language>
${items.join('\n')}
</channel></rss>
`
}

/** What the search page looks through: every page, event and recording. */
export function searchEntry(event) {
  return {
    t: event.title + (event.subtitle ? ` ${event.subtitle}` : ''),
    u: `event/${event.slug}/`,
    d: listDate(event.date),
    x: stripTags(
      (event.body ?? event.recording?.text ?? '').replace(/<\/(p|li|h\d|div)>|<br\b[^>]*>/g, ' $&')
    )
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim(),
  }
}
