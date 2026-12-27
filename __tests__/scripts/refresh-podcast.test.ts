import { merge, parseFeed, plainText, seconds } from '../../scripts/refresh-podcast.mjs'

const item = (body: string) =>
  `<rss><channel><title>Show</title><item>${body}</item></channel></rss>`

describe('refresh-podcast', () => {
  it('reads one show, as plain text, with its date in San Francisco', () => {
    const [show] = parseFeed(
      item(
        '<title>Zoe &amp; Florence</title><guid isPermaLink="false">prx_1</guid><pubDate>Mon, 21 Dec 2026 05:00:00 -0000</pubDate>' +
          '<itunes:duration>1:15:58</itunes:duration><itunes:image href="https://f.example/p.jpg"/>' +
          '<enclosure url="http://dts.podtrac.com/redirect.mp3/a.mp3?x=1&amp;y=2" type="audio/mpeg"/>' +
          '<description><![CDATA[<p>One <em>two</em></p><script>alert(1)</script><p>Three&nbsp;four</p>]]></description>'
      )
    )
    expect(show).toMatchObject({
      id: 'prx_1',
      title: 'Zoe & Florence',
      date: '2026-12-20',
      seconds: 4558,
      audio: 'https://dts.podtrac.com/redirect.mp3/a.mp3?x=1&y=2',
      image: 'https://f.example/p.jpg',
    })
    expect(show.text).not.toContain('<')
    expect(show.text.startsWith('One two\n')).toBe(true)
  })

  it('leaves out an entry with no audio or no date', () => {
    expect(parseFeed(item('<title>Notice</title><pubDate>nonsense</pubDate>'))).toEqual([])
  })

  it('keeps saved shows the feed no longer lists', () => {
    const old = { id: 'a', title: 'Old', date: '2018-02-08' }
    const list = merge(
      [old, { id: 'b', title: 'Typo', date: '2026-01-01' }],
      [{ id: 'b', title: 'Fixed', date: '2026-01-01' }]
    )
    expect(list.map((show) => show.title)).toEqual(['Fixed', 'Old'])
  })

  it('reads lengths and paragraphs', () => {
    expect([seconds('4558'), seconds('59:01'), seconds('n/a')]).toEqual([4558, 3541, 0])
    expect(plainText('A<br/>B</p>\n\n<p>C')).toBe('A\nB\nC')
  })
})
