export type ZipEntry = {name: string; data: Uint8Array}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    table[i] = c >>> 0
  }
  return table
})()

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function sanitizeEntryName(name: string): string {
  const cleaned = name.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\.\.+/g, '_')
  return cleaned || 'file'
}

export function createZip(entries: ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder()
  const prepared = entries.map(entry => {
    const nameBytes = encoder.encode(sanitizeEntryName(entry.name))
    const data = entry.data
    const crc = crc32(data)
    return {nameBytes, data, crc, offset: 0}
  })

  let localSize = 0
  for (const item of prepared) {
    item.offset = localSize
    localSize += 30 + item.nameBytes.length + item.data.length
  }

  let centralSize = 0
  for (const item of prepared) {
    centralSize += 46 + item.nameBytes.length
  }

  const totalSize = localSize + centralSize + 22
  const out = new Uint8Array(totalSize)
  const view = new DataView(out.buffer)
  const dosTime = (12 << 11) | (0 << 5) | 0
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1

  let pos = 0
  for (const item of prepared) {
    view.setUint32(pos, 0x04034b50, true); pos += 4
    view.setUint16(pos, 20, true); pos += 2
    view.setUint16(pos, 0x0800, true); pos += 2
    view.setUint16(pos, 0, true); pos += 2
    view.setUint16(pos, dosTime, true); pos += 2
    view.setUint16(pos, dosDate, true); pos += 2
    view.setUint32(pos, item.crc, true); pos += 4
    view.setUint32(pos, item.data.length, true); pos += 4
    view.setUint32(pos, item.data.length, true); pos += 4
    view.setUint16(pos, item.nameBytes.length, true); pos += 2
    view.setUint16(pos, 0, true); pos += 2
    out.set(item.nameBytes, pos); pos += item.nameBytes.length
    out.set(item.data, pos); pos += item.data.length
  }

  const centralOffset = pos
  for (const item of prepared) {
    view.setUint32(pos, 0x02014b50, true); pos += 4
    view.setUint16(pos, 20, true); pos += 2
    view.setUint16(pos, 20, true); pos += 2
    view.setUint16(pos, 0x0800, true); pos += 2
    view.setUint16(pos, 0, true); pos += 2
    view.setUint16(pos, dosTime, true); pos += 2
    view.setUint16(pos, dosDate, true); pos += 2
    view.setUint32(pos, item.crc, true); pos += 4
    view.setUint32(pos, item.data.length, true); pos += 4
    view.setUint32(pos, item.data.length, true); pos += 4
    view.setUint16(pos, item.nameBytes.length, true); pos += 2
    view.setUint16(pos, 0, true); pos += 2
    view.setUint16(pos, 0, true); pos += 2
    view.setUint16(pos, 0, true); pos += 2
    view.setUint16(pos, 0, true); pos += 2
    view.setUint32(pos, 0, true); pos += 4
    view.setUint32(pos, item.offset, true); pos += 4
    out.set(item.nameBytes, pos); pos += item.nameBytes.length
  }

  view.setUint32(pos, 0x06054b50, true); pos += 4
  view.setUint16(pos, 0, true); pos += 2
  view.setUint16(pos, 0, true); pos += 2
  view.setUint16(pos, prepared.length, true); pos += 2
  view.setUint16(pos, prepared.length, true); pos += 2
  view.setUint32(pos, centralSize, true); pos += 4
  view.setUint32(pos, centralOffset, true); pos += 4
  view.setUint16(pos, 0, true); pos += 2

  return out
}

export function pageExportFilename(baseName: string, index: number, totalPages: number, scale: number, ext: string): string {
  const pad = Math.max(2, String(totalPages).length)
  const pageNum = String(index + 1).padStart(pad, '0')
  const suffix = scale > 1 ? `@${scale}x` : ''
  return `${baseName}-page-${pageNum}${suffix}.${ext}`
}
