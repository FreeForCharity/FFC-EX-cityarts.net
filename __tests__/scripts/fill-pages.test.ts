import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const SCRIPT = pathToFileURL(join(process.cwd(), 'scripts', 'fill-pages.mjs')).href

/** Runs an expression against the script's own exports, as Node will run it. */
function run(expression: string): string {
  const code = `import(${JSON.stringify(SCRIPT)}).then((m) => { try { process.stdout.write(String(${expression})) } catch (e) { process.stdout.write('ERROR ' + e.message) } })`
  return execFileSync(process.execPath, ['-e', code], { encoding: 'utf8' })
}

describe('fill-pages', () => {
  const page = '<p>a</p><!-- fill:zeffy-donate -->sample<!-- /fill --><p>b</p>'

  it('keeps the sample while there is no Zeffy address', () => {
    expect(run(`m.zeffyForm('', 'Form') === ''`)).toBe('true')
    expect(run(`m.fill(${JSON.stringify(page)}, { 'zeffy-donate': '' })`)).toBe(page)
  })

  it('puts the form in place of the sample once an address is set', () => {
    const html = run(
      `m.fill(${JSON.stringify(page)}, { 'zeffy-donate': m.zeffyForm('https://www.zeffy.com/en-US/donation-form/city-arts', 'Form') })`
    )
    expect(html).toContain('src="https://www.zeffy.com/en-US/embed/donation-form/city-arts"')
    expect(html).toContain('href="https://www.zeffy.com/en-US/donation-form/city-arts"')
    expect(html).not.toContain('sample')
    expect(html.startsWith('<p>a</p>') && html.endsWith('<p>b</p>')).toBe(true)
  })

  it('stops on an address that is not a form on Zeffy', () => {
    for (const address of [
      'https://zeffy.example.com/embed/donation-form/x',
      'http://www.zeffy.com/donation-form/x',
      'https://www.zeffy.com/donation-form/x"onload="y',
    ]) {
      expect(run(`m.zeffyForm(${JSON.stringify(address)}, 'Form')`)).toMatch(
        /^ERROR .*giving\.json/
      )
    }
  })

  it('takes only a Microsoft form for the contact page', () => {
    expect(run(`m.contactForm('') === ''`)).toBe('true')
    expect(run(`m.contactForm('https://forms.office.com/r/abc123')`)).toContain(
      'src="https://forms.office.com/r/abc123?embed=true"'
    )
    expect(run(`m.contactForm('https://forms.example.com/r/abc')`)).toMatch(/^ERROR /)
  })
})
