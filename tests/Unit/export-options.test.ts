import { expect, it } from 'vitest'
import { parseDesign, shape, uid } from '../../resources/js/design'
import { buildExportSvg } from '../../resources/js/exportFidelity'
import { exportFilename, parsePageRange, publishSpec } from '../../resources/js/exportOptions'

it('resolves options for raster, PDF and vector output', () => {
  expect(publishSpec('jpeg', 50, 3)).toMatchObject({ scale: 3, quality: 0.6, ext: 'jpg', transparent: false })
  expect(publishSpec('webp')).toMatchObject({ quality: 0.9, lossy: true, transparent: true })
  expect(publishSpec('svg', 80, 3)).toMatchObject({ scale: 1, vector: true, transparent: true })
  expect(publishSpec('pdf', 80, 2)).toMatchObject({ scale: 2, lossy: false, transparent: false })
})

it('deduplicates and orders custom pages in document order', () => {
  expect(parsePageRange('4, 1 - 2, 2', 4)).toEqual([0, 1, 3])
})

it.each(['', '0', '2-1', '1-5', '1,,2', '1.2', '1e2', '-3'])('rejects invalid range %j', range => {
  expect(() => parsePageRange(range, 4)).toThrow()
})

it('sanitizes file names and supplies a fallback', () => {
  expect(exportFilename('  Démo / New: Design! ')).toBe('demo-new-design')
  expect(exportFilename('../')).toBe('pixora-design')
  expect(exportFilename('a'.repeat(100))).toHaveLength(80)
})

it('removes the entire page fill from transparent SVGs while preserving shapes', () => {
  const design = parseDesign({ name: 'Layer', width: 320, height: 200, pages: [{
    id: uid(), bg: '#ee2211', gradient: true, bg2: '#1122ee',
    elements: [shape(2, 2, 10, 10, '#222222')],
  }] })
  expect(buildExportSvg(design, design.pages[0])).toContain('<linearGradient')
  const svg = buildExportSvg(design, design.pages[0], {}, true)
  expect(svg).not.toContain('linearGradient')
  expect(svg).not.toContain('width="100%"')
  expect(svg).toContain('#222222')
})
