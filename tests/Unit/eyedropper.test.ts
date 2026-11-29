import {describe, it, expect} from 'vitest'
import {toHexColor, pixelToHex, designPoint, applyEyedropperColor, eyedropperTargetFor} from '../../resources/js/eyedropper'
import {blank, type Element} from '../../resources/js/design'

const design = blank()
const rect = (): Element => ({id: 'r1', type: 'rect', x: 10, y: 10, width: 100, height: 80, fill: '#112233', opacity: 1})
const text = (): Element => ({id: 't1', type: 'text', x: 10, y: 10, width: 200, height: 40, fill: '#112233', opacity: 1, text: 'Hi'})
const image = (): Element => ({id: 'i1', type: 'image', x: 10, y: 10, width: 100, height: 80, fill: '#112233', opacity: 1, src: 'x'})

describe('toHexColor', () => {
  it('normalises short and long hex', () => {
    expect(toHexColor('#ABC')).toBe('#aabbcc')
    expect(toHexColor('#AABBCC')).toBe('#aabbcc')
    expect(toHexColor('#FF000080')).toBe('#ff0000')
  })
  it('reads rgb() and rgba()', () => {
    expect(toHexColor('rgb(255, 0, 128)')).toBe('#ff0080')
    expect(toHexColor('rgba(0, 0, 0, 0.5)')).toBe('#000000')
  })
  it('rejects unreadable values', () => {
    expect(toHexColor('notacolor')).toBeNull()
    expect(toHexColor('rgb(300, 0, 0)')).toBeNull()
    expect(toHexColor('')).toBeNull()
    expect(toHexColor(null)).toBeNull()
  })
})

describe('pixelToHex', () => {
  it('builds hex from raster data', () => {
    const data = new Uint8ClampedArray([255, 128, 0, 255])
    expect(pixelToHex(data, 0)).toBe('#ff8000')
    expect(pixelToHex(data, 4)).toBeNull()
  })
})

describe('designPoint', () => {
  it('maps client coords into design coords and rejects outside points', () => {
    const box = {left: 100, top: 50, width: 540, height: 540}
    expect(designPoint(190, 140, box, design.width, design.height)).toEqual({x: 180, y: 180})
    expect(designPoint(640, 140, box, design.width, design.height)).toBeNull()
    expect(designPoint(190, 590, box, design.width, design.height)).toBeNull()
    expect(designPoint(50, 140, box, design.width, design.height)).toBeNull()
    expect(designPoint(100, 140, {left: 100, top: 50, width: 0, height: 540}, design.width, design.height)).toBeNull()
  })
})

describe('applyEyedropperColor', () => {
  it('applies to shapes and text', () => {
    const r = rect()
    expect(applyEyedropperColor(r, '#FF0080')).toBe(true)
    expect(r.fill).toBe('#ff0080')
    const t = text()
    expect(applyEyedropperColor(t, 'rgb(0, 128, 255)')).toBe(true)
    expect(t.fill).toBe('#0080ff')
  })
  it('never recolours images or locked layers', () => {
    const im = image()
    expect(applyEyedropperColor(im, '#ffffff')).toBe(false)
    expect(im.fill).toBe('#112233')
    const locked = {...rect(), locked: true}
    expect(applyEyedropperColor(locked, '#ffffff')).toBe(false)
    expect(applyEyedropperColor(rect(), 'bogus')).toBe(false)
  })
  it('reports which layers can be recoloured', () => {
    expect(eyedropperTargetFor(rect())).toBe('fill')
    expect(eyedropperTargetFor(text())).toBe('fill')
    expect(eyedropperTargetFor(image())).toBeNull()
    expect(eyedropperTargetFor({...rect(), locked: true})).toBeNull()
  })
})
