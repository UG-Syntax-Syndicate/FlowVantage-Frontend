import { describe, expect, it } from 'vitest'
import { emailDocument, hasRemoteImages } from './content'

describe('emailDocument', () => {
  it('wraps HTML mail with a no-script policy and links that open a new tab', () => {
    const doc = emailDocument({ html: '<p>Hi <a href="https://example.com">there</a></p>', text: null })
    expect(doc).toContain(`script-src 'none'`)
    expect(doc).toContain('<base target="_blank">')
    expect(doc).toContain('<p>Hi <a href="https://example.com">there</a></p>')
  })

  it('blocks remote images unless the reader asks for them', () => {
    const html = '<img src="https://tracker.example.com/open.gif">'
    expect(emailDocument({ html, text: null })).toContain('img-src data: cid: blob:')
    expect(emailDocument({ html, text: null }, { remoteImages: true })).not.toContain('img-src')
  })

  it('detects remote images, CSS backgrounds and protocol-relative sources', () => {
    expect(hasRemoteImages('<img src="https://x.test/a.png">')).toBe(true)
    expect(hasRemoteImages('<td style="background:url(//x.test/a.png)">')).toBe(true)
    expect(hasRemoteImages('<img src="cid:logo">')).toBe(false)
    expect(hasRemoteImages('<p>No images</p>')).toBe(false)
  })

  it('escapes plain-text mail instead of interpreting it as markup', () => {
    const doc = emailDocument({ html: null, text: 'a < b & <script>alert(1)</script>' })
    expect(doc).toContain('a &lt; b &amp; &lt;script&gt;alert(1)&lt;/script&gt;')
    expect(doc).not.toContain('<script>alert(1)</script>')
  })
})
