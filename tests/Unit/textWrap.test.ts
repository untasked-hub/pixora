import {test} from 'node:test'
import assert from 'node:assert/strict'
import {elementSvg,fromTemplate,isTextClipped,shape,templates,text,wrapTextLines} from '../../resources/js/design.ts'

test('wrapTextLines wraps long single-line text within box width',()=>{
 const t=text('Launch your next creative campaign with clarity and speed',0,0,320,36,'#29263d',700)
 const lines=wrapTextLines(t)
 assert.ok(lines.length>=3,`expected wrapped lines, got ${JSON.stringify(lines)}`)
 assert.equal(lines.join(' '),'Launch your next creative campaign with clarity and speed')
 const rendered=elementSvg(t)
 assert.equal((rendered.match(/<tspan\b/g)||[]).length,lines.length)
})

test('wrapTextLines preserves explicit newlines and blank lines without collapsing empty tspans',()=>{
 const t=text('First line\n\nThird line',0,0,500,32,'#29263d',400)
 const lines=wrapTextLines(t)
 assert.deepEqual(lines,['First line','','Third line'])
 const rendered=elementSvg(t)
 assert.match(rendered,/<tspan x="0" dy="38\.4">&#160;<\/tspan>/)
})

test('wrapTextLines breaks overly long unbroken tokens across lines',()=>{
 const t=text('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',0,0,180,32,'#29263d',700)
 const lines=wrapTextLines(t)
 assert.ok(lines.length>=3,`expected token break, got ${JSON.stringify(lines)}`)
 assert.equal(lines.join(''),'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')
})

test('wrapTextLines applies textTransform before wrapping',()=>{
 const t={...text('word word word word',0,0,170,32,'#29263d',700),textTransform:'uppercase' as const}
 const lines=wrapTextLines(t)
 assert.ok(lines.every(l=>l===l.toUpperCase()))
 assert.ok(lines.length>=2)
})

test('isTextClipped flags overflowing wrapped text and clears when height grows or fitText is enabled',()=>{
 const t=text('Headline',0,0,340,64,'#29263d',700)
 assert.equal(isTextClipped(t),false)

 t.text='A much longer headline that wraps onto several lines inside a fixed box'
 assert.equal(isTextClipped(t),true)

 t.h=800
 assert.equal(isTextClipped(t),false)

 t.h=76.8
 t.fitText=true
 assert.equal(isTextClipped(t),false)
})

test('isTextClipped ignores non-text elements and reports no false positives on built-in templates',()=>{
 assert.equal(isTextClipped(shape(0,0,10,10,'#000000')),false)
 for(const tmpl of templates){
  const d=fromTemplate(tmpl)
  for(const el of d.pages[0].elements){
   if(el.type==='text'){
    assert.equal(isTextClipped(el),false,`template "${tmpl.name}" text "${el.text}" unexpectedly clipped`)
   }
  }
 }
})
