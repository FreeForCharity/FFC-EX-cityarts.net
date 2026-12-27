import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PAGE =
  '<html><body><aside id="preview-note">Preview copy.</aside><main><h1>Policy</h1></main></body></html>'

describe('mark-policy-pages', () => {
  let dir: string

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'mark-policy-'))
    for (const name of ['donation-policy', 'about']) {
      mkdirSync(join(dir, name))
      writeFileSync(join(dir, name, 'index.html'), PAGE)
    }
  })

  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('adds the note to the preview line of policy pages only, once', async () => {
    const { NOTE, markPolicyPages } = await import('../../scripts/mark-policy-pages.mjs')

    expect(markPolicyPages(dir)).toEqual(['donation-policy'])
    expect(markPolicyPages(dir)).toEqual([])

    const policy = readFileSync(join(dir, 'donation-policy', 'index.html'), 'utf8')
    expect(policy).toContain(`Preview copy.${NOTE}</aside>`)
    expect(readFileSync(join(dir, 'about', 'index.html'), 'utf8')).toBe(PAGE)
  })
})
