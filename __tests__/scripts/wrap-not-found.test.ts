import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const HOME =
  '<html><head><title>Home</title><link rel="stylesheet" href="assets/css/site.css"></head><body>' +
  '<header><a href="./">Home</a><a href="events/">Events</a><a href="https://example.org/">Out</a></header>' +
  '<main id="main"><p>Home text</p></main></body></html>'
const MISSING =
  '<html><head><title>Page Not Found</title></head><body><main class="x"><h1 class="y">Missing</h1></main></body></html>'

describe('wrap-not-found', () => {
  let dir: string

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'wrap-404-'))
    writeFileSync(join(dir, 'index.html'), HOME)
    writeFileSync(join(dir, '404.html'), MISSING)
  })

  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('puts the not-found text in the home page shell with links that work at any depth', async () => {
    const { wrapNotFound } = await import('../../scripts/wrap-not-found.mjs')

    expect(wrapNotFound(dir, '/base')).toEqual(['404.html'])
    const html = readFileSync(join(dir, '404.html'), 'utf8')

    expect(html).toContain('<title>Page Not Found</title>')
    expect(html).toContain('<h1>Missing</h1>')
    expect(html).not.toContain('Home text')
    expect(html).toContain('href="/base/assets/css/site.css"')
    expect(html).toContain('href="/base/"')
    expect(html).toContain('href="/base/events/"')
    expect(html).toContain('href="https://example.org/"')
  })

  it('leaves a page alone the second time', async () => {
    const { wrapNotFound } = await import('../../scripts/wrap-not-found.mjs')

    wrapNotFound(dir)
    expect(wrapNotFound(dir)).toEqual([])
  })
})
