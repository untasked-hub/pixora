import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createZip, crc32, pageExportFilename} from '../../resources/js/zip.ts'

test('crc32 matches standard IEEE 802.3 test vector', () => {
  const bytes = new TextEncoder().encode('123456789')
  assert.equal(crc32(bytes), 0xcbf43926)
})

test('pageExportFilename pads page numbers and appends scale suffix', () => {
  assert.equal(pageExportFilename('deck', 0, 3, 1, 'png'), 'deck-page-01.png')
  assert.equal(pageExportFilename('deck', 11, 12, 2, 'webp'), 'deck-page-12@2x.webp')
  assert.equal(pageExportFilename('deck', 0, 100, 1, 'svg'), 'deck-page-001.svg')
})

test('createZip writes valid local, central, and EOCD records for multi-page archive', () => {
  const page1 = new TextEncoder().encode('<svg id="p1"></svg>')
  const page2 = new TextEncoder().encode('<svg id="p2">slide two</svg>')
  const zip = createZip([
    {name: 'deck-page-01.svg', data: page1},
    {name: 'deck-page-02.svg', data: page2},
  ])
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)

  // First local file header signature PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50)
  const nameLen1 = view.getUint16(26, true)
  assert.equal(nameLen1, 'deck-page-01.svg'.length)
  assert.equal(view.getUint32(14, true), crc32(page1))
  assert.equal(view.getUint32(18, true), page1.byteLength)
  assert.equal(view.getUint32(22, true), page1.byteLength)

  // End of central directory signature PK\x05\x06 at the end (22 bytes, comment length 0)
  const eocdOffset = zip.byteLength - 22
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50)
  assert.equal(view.getUint16(eocdOffset + 8, true), 2)
  assert.equal(view.getUint16(eocdOffset + 10, true), 2)

  // Central directory header signature PK\x01\x02
  const cdOffset = view.getUint32(eocdOffset + 16, true)
  assert.equal(view.getUint32(cdOffset, true), 0x02014b50)
})
