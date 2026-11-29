export type PdfPage = {
  jpeg: Uint8Array
  pixelWidth: number
  pixelHeight: number
  width: number
  height: number
}

export function writePdf(pages: PdfPage[]): Uint8Array<ArrayBuffer> {
  if (!pages.length) throw new Error('A PDF needs at least one page.')
  const encoder = new TextEncoder()
  const objects: (string | Uint8Array)[][] = [['<< /Type /Catalog /Pages 2 0 R >>'], []]
  const kids: string[] = []
  for (const { jpeg, pixelWidth, pixelHeight, width, height } of pages) {
    const page = objects.length + 1
    // CSS pixels are 96 per inch and PDF points are 72 per inch.
    const w = width * 0.75
    const h = height * 0.75
    const draw = `q\n${w} 0 0 ${h} 0 0 cm\n/Im0 Do\nQ\n`
    kids.push(`${page} 0 R`)
    objects.push(
      [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${page + 1} 0 R >> >> /Contents ${page + 2} 0 R >>`],
      [`<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream'],
      [`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`],
    )
  }
  objects[1] = [`<< /Type /Pages /Count ${pages.length} /Kids [${kids.join(' ')}] >>`]

  const chunks: Uint8Array[] = []
  let size = 0
  function append(content: string | Uint8Array) {
    const chunk = typeof content === 'string' ? encoder.encode(content) : content
    chunks.push(chunk)
    size += chunk.length
  }
  append('%PDF-1.4\n')
  append(new Uint8Array([37, 226, 227, 207, 211, 10]))
  const entries = ['0000000000 65535 f \n']
  objects.forEach((object, index) => {
    entries.push(`${String(size).padStart(10, '0')} 00000 n \n`)
    append(`${index + 1} 0 obj\n`)
    object.forEach(append)
    append('\nendobj\n')
  })
  const xref = size
  append(`xref\n0 ${entries.length}\n${entries.join('')}trailer\n<< /Size ${entries.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  const output = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.length
  }
  return output
}
