import {
  eventMain,
  join,
  listParts,
  longDate,
  relative,
  rss,
  sameName,
  slugify,
} from '../../scripts/events.mjs'

const recording = (title: string, date: string) => ({
  id: `${title} ${date}`,
  title,
  date,
  seconds: 3600,
  audio: 'https://dts.podtrac.com/redirect.mp3/dovetail.prxu.org/178/x/show.mp3',
  text: 'About <the> show',
})

type Entry = { slug: string; recording?: { date: string } }

const lists = {
  events: [
    {
      slug: 'ann',
      title: 'A conversation with Ann Patchett',
      date: '2027-03-01',
      tickets: 'https://t.example/1',
      added: '2026-11-30',
      body: '<p>Books</p>',
    },
    { slug: 'jose', title: 'José Andrés', date: '2026-05-21', image: 'assets/img/j.jpg' },
    { slug: 'marlon', title: 'Marlon James', date: '2026-12-10' },
  ],
  podcast: [recording('Jose Andres', '2026-06-21'), recording('Jose Andres', '2019-01-06')],
  radio: [
    { date: '2027-01-24', title: 'Marlon James', event: 'marlon' },
    { date: '2026-06-21', title: 'José Andrés', event: 'jose' },
  ],
}

const on = (day: string) => new Date(`${day}T20:00:00Z`)

describe('events', () => {
  it('keeps an event upcoming through its own day in San Francisco', () => {
    const during = join(lists, new Date('2027-03-02T07:30:00Z')) // 11:30 pm on March 1 there
    expect(during.upcoming.map((e: Entry) => e.slug)).toEqual(['ann'])
    const after = join(lists, new Date('2027-03-02T08:20:00Z'))
    expect(after.upcoming).toEqual([])
    expect(after.past[0].slug).toBe('ann')
    expect(listParts(after)['events-upcoming']).toContain('No upcoming events')
    expect(eventMain(after.past[0], after.day)).not.toContain('Tickets')
  })

  it('gives an event the recording that followed it, and other recordings their own page', () => {
    const { past, alone } = join(lists, on('2026-12-27'))
    expect(past.find((e: Entry) => e.slug === 'jose')?.recording?.date).toBe('2026-06-21')
    expect(past.find((e: Entry) => e.slug === 'marlon')?.recording).toBeUndefined()
    expect(alone.map((e: Entry) => e.slug)).toEqual(['jose-andres-2019-01-06'])
  })

  it('compares names without accents or lead-ins, and never on one shared word', () => {
    expect(sameName('Leïla Slimani', 'Leila Slimani')).toBe(true)
    expect(sameName('A conversation with Tara Westover', 'Tara Westover')).toBe(true)
    expect(sameName('Michael Lewis', 'Michael Pollan')).toBe(false)
    expect(sameName('Common', 'Common Sense')).toBe(false)
    expect(slugify('Mac Barnett & Jon Klassen’s')).toBe('mac-barnett-jon-klassens')
  })

  it('moves broadcasts from the upcoming to the past schedule by date', () => {
    const before = listParts(join(lists, on('2026-12-27')))['radio-schedule']
    expect(before.indexOf('Marlon James')).toBeLessThan(before.indexOf('Past Schedule'))
    const after = listParts(join(lists, on('2027-02-01')))['radio-schedule']
    expect(after).not.toContain('Upcoming Schedule')
  })

  it('treats text from the feed as text', () => {
    const { alone, day } = join(lists, on('2026-12-27'))
    expect(eventMain(alone[0], day)).toContain('About &lt;the&gt; show')
  })

  it('writes working addresses at any depth and a feed with full ones', () => {
    expect(relative('<a href="/past/"><img src="/a.jpg"><a href="https://x.example/">', 2)).toBe(
      '<a href="../../past/"><img src="../../a.jpg"><a href="https://x.example/">'
    )
    const feed = rss(join(lists, on('2026-12-27')), 'https://site.example/')
    expect(feed.match(/<item>/g)).toHaveLength(1)
    expect(feed).toContain('<link>https://site.example/event/ann/</link>')
    expect(feed).toContain('&lt;p&gt;Books&lt;/p&gt;')
    expect(longDate('2027-03-01')).toBe('Monday, March 1, 2027')
  })
})
