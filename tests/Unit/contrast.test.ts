import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseHexColor,contrastRatio,isLargeText,classify,readableTextColor,contrastReport} from '../../resources/js/contrast.ts'

test('parses 3 and 6 digit hex colours', () => {
  assert.deepEqual(parseHexColor('#fff'), [255,255,255])
  assert.deepEqual(parseHexColor('#0A0A0A'), [10,10,10])
  assert.equal(parseHexColor('red'), null)
})

test('black on white is 21:1 and identical colours are 1:1', () => {
  assert.equal(contrastRatio('#000000','#ffffff'), 21)
  assert.equal(contrastRatio('#777777','#777777'), 1)
  assert.equal(contrastRatio('nope','#ffffff'), null)
})

test('large text thresholds follow WCAG', () => {
  assert.equal(isLargeText(24), true)
  assert.equal(isLargeText(19,700), true)
  assert.equal(isLargeText(19,400), false)
  assert.equal(isLargeText(16,700), false)
})

test('classify applies 4.5 and 3 thresholds', () => {
  assert.equal(classify(4.6,false),'pass-aa')
  assert.equal(classify(4.2,false),'fail')
  assert.equal(classify(3.1,true),'pass-aa-large')
  assert.equal(classify(2.9,true),'fail')
})

test('readable text colour picks the stronger contrast', () => {
  assert.equal(readableTextColor('#101010'),'#ffffff')
  assert.equal(readableTextColor('#f5f5f5'),'#000000')
  assert.equal(readableTextColor('nope'),null)
})

test('contrast report flags approximate gradient and pattern backgrounds and suggests a fix', () => {
  const r = contrastReport('#cccccc','#ffffff',{size:14,gradient:true})
  assert.equal(r.level,'fail')
  assert.equal(r.approximate,true)
  assert.equal(r.suggestion,'#000000')
  const ok = contrastReport('#000000','#ffffff',{size:14})
  assert.equal(ok.level,'pass-aa')
  assert.equal(ok.approximate,false)
  assert.equal(ok.suggestion,null)
})
