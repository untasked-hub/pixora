// Unit tests for one-click color theme swaps
import {describe, it, expect} from 'vitest'
import {COLOR_THEMES, themeById, applyThemeToPage, applyThemeToDesign} from '../../resources/js/themes'
import {fromTemplate, templates, blank, shape, text, sticker} from '../../resources/js/design'
import {contrastRatio} from '../../resources/js/contrast'

describe('COLOR_THEMES', () => {
  it('provides curated palettes with valid 6-digit hex colors and readable ink', () => {
    expect(COLOR_THEMES.length).toBeGreaterThanOrEqual(6)
    for (const t of COLOR_THEMES) {
      for (const hex of [t.bg, t.surface, t.accent, t.accentAlt, t.ink, t.muted]) {
        expect(hex).toMatch(/^#[0-9a-f]{6}$/i)
      }
      expect(contrastRatio(t.ink, t.bg)!).toBeGreaterThanOrEqual(4.5)
      expect(themeById(t.id)).toEqual(t)
    }
    expect(themeById('missing')).toBeUndefined()
  })
})

describe('applyThemeToPage', () => {
  it('recolors every built-in template cleanly while maintaining readable text contrast', () => {
    const midnight = themeById('midnight-slate')!
    const cream = themeById('editorial-cream')!
    for (const tmpl of templates) {
      const d = fromTemplate(tmpl)
      applyThemeToPage(d.pages[0], midnight, d.width, d.height)
      expect(d.pages[0].bg).toBe(midnight.bg)
      for (const el of d.pages[0].elements) {
        if (el.type === 'text') {
          expect(contrastRatio(el.fill, d.pages[0].bg)!).toBeGreaterThanOrEqual(3)
        }
      }
      // Re-applying a light theme afterwards also keeps text readable
      applyThemeToPage(d.pages[0], cream, d.width, d.height)
      expect(d.pages[0].bg).toBe(cream.bg)
      for (const el of d.pages[0].elements) {
        if (el.type === 'text') {
          expect(contrastRatio(el.fill, d.pages[0].bg)!).toBeGreaterThanOrEqual(3)
        }
      }
    }
  })

  it('preserves cutout shapes matching old bg, ignores images and locked layers, and updates patterns', () => {
    const d = blank()
    const p = d.pages[0]
    p.bg = '#f6eddb'
    p.gradient = true
    p.bg2 = '#ffffff'
    p.pattern = 'dots'
    p.patternColor = '#1e293b'
    const card = {...shape(50, 50, 800, 800, '#c2beef'), strokeWidth: 4, strokeColor: '#302950'}
    const cutout = shape(120, 120, 200, 200, '#f6eddb', 'ellipse')
    const lockedRect = {...shape(10, 10, 80, 80, '#ff0000'), locked: true}
    const img = {id: 'img-1', type: 'image' as const, x: 0, y: 0, w: 100, h: 100, rotation: 0, fill: '#000000', opacity: 1, fileId: 'f1'}
    const badge = sticker(300, 300, 64, '#302950', 'star')
    const body = text('Hello world', 80, 200, 600, 18, '#302950', 400)
    p.elements = [card, cutout, lockedRect, img, badge, body]

    const forest = themeById('forest-canopy')!
    applyThemeToPage(p, forest, d.width, d.height)

    expect(p.bg).toBe(forest.bg)
    expect(p.gradient).toBe(false)
    expect(p.bg2).toBeUndefined()
    expect(p.patternColor).toBe(forest.muted)
    // Cutout tracks the new background
    expect(cutout.fill).toBe(forest.bg)
    // Large card gets surface color and updated outline
    expect(card.fill).toBe(forest.surface)
    expect(card.strokeColor).toBe(forest.ink)
    // Locked and image layers stay untouched
    expect(lockedRect.fill).toBe('#ff0000')
    expect(img.fill).toBe('#000000')
    // Sticker and text recolor
    expect(badge.fill).toBe(forest.accent)
    expect(contrastRatio(body.fill, forest.surface)!).toBeGreaterThanOrEqual(4.5)
  })
})

describe('applyThemeToDesign', () => {
  it('applies a theme across all pages of a multi-page design', () => {
    const d = fromTemplate(templates[0])
    d.pages.push({...blank().pages[0], bg: '#ffffff', elements: [text('Slide 2', 100, 100, 500, 64, '#111111')]})
    const plum = themeById('studio-plum')!
    applyThemeToDesign(d, plum)
    expect(d.pages[0].bg).toBe(plum.bg)
    expect(d.pages[1].bg).toBe(plum.bg)
    expect(d.pages[1].elements[0].fill).toBe(plum.ink)
  })
})
