import { describe, expect, it } from 'vitest'
import { parseDesign } from '../../resources/js/design'
import { buildExportSvg, collectDesignFonts } from '../../resources/js/exportFidelity'
import { lintDesign } from '../../resources/js/lint'
import lintFixture from '../Fixtures/design-lint.json'
import renderFixture from '../Fixtures/render-parity.json'

describe('shared Sprint 3 fixtures', () => {
  it('matches the lint fixture for the full design and a selected page', () => {
    const design = parseDesign(lintFixture.document)
    expect(lintDesign(design)).toEqual(lintFixture.expected)
    expect(lintDesign(design, 1)).toEqual(lintFixture.expected.filter(issue => issue.page_index === 1))
  })

  it('exports a deterministic visible page with matching SVG structure', () => {
    const design = parseDesign(renderFixture.document)
    const page = design.pages[0]
    const svg = buildExportSvg(design, page)
    expect(buildExportSvg(design, page)).toBe(svg)
    expect(svg).toContain(`viewBox="${renderFixture.expected.viewBox}"`)
    for (const marker of renderFixture.expected.includes) expect(svg).toContain(marker)
    for (const marker of renderFixture.expected.excludes) expect(svg).not.toContain(marker)
    expect(collectDesignFonts(page)).toEqual(['Playfair Display'])
    expect(buildExportSvg(design, design.pages[1])).toContain('Second page')
  })
})
