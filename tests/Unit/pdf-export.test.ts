import { describe, expect, it } from 'vitest'
import { writePdf } from '../../resources/js/pdf'

const jpeg = Uint8Array.of(0xff, 0xd8, 0xc3, 0xa9, 0xff, 0xd9)
const page = { jpeg, width: 1080, height: 720, pixelWidth: 2160, pixelHeight: 1440 }
const decode = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes)

describe('PDF export', () => {
  it('embeds JPEG bytes with correct stream length and fixed physical page dimensions', () => {
    const bytes = writePdf([page])
    const pdf = decode(bytes)
    expect(pdf.startsWith('%PDF-1.4\n')).toBe(true)
    expect(pdf.endsWith('%%EOF\n')).toBe(true)
    expect(pdf).toContain('/MediaBox [0 0 810 540]')
    expect(pdf).toContain('/Width 2160 /Height 1440')
    expect(pdf).toContain('/Filter /DCTDecode /Length 6')
    expect(pdf).toContain('810 0 0 540 0 0 cm\n/Im0 Do')
    const streamStart = pdf.indexOf('stream\n') + 7
    expect(bytes.slice(streamStart, streamStart + jpeg.length)).toEqual(jpeg)
  })

  it('writes ordered pages and byte-accurate cross references for binary streams', () => {
    const bytes = writePdf([page, { ...page, width: 320, height: 640 }])
    const pdf = decode(bytes)
    expect(pdf).toContain('/Count 2 /Kids [3 0 R 6 0 R]')
    expect(pdf).toContain('/MediaBox [0 0 240 480]')
    expect(pdf).toContain('/XObject << /Im0 7 0 R >> >> /Contents 8 0 R')
    const startxref = Number(pdf.match(/startxref\n(\d+)/)?.[1])
    const lines = decode(bytes.slice(startxref)).split('\n')
    expect(lines.slice(0, 3)).toEqual(['xref', '0 9', '0000000000 65535 f '])
    lines.slice(3, 11).forEach((entry, index) => {
      const offset = Number(entry.slice(0, 10))
      expect(decode(bytes.slice(offset, offset + 8))).toBe(`${index + 1} 0 obj\n`)
    })
    expect(pdf).toContain('<< /Size 9 /Root 1 0 R >>')
  })

  it('rejects an empty selection', () => {
    expect(() => writePdf([])).toThrow('at least one page')
  })
})
