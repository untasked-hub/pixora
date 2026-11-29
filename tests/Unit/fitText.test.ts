import {test} from 'node:test'
import assert from 'node:assert/strict'
import {blank,elementSvg,fitTextSize,parseDesign,text} from '../../resources/js/design.ts'

const base=(over:Record<string,unknown>={})=>({...text('Hello',10,10,400,48,'#29263d'),...over}) as ReturnType<typeof text>

test('fit text is off by default and keeps the original font size',()=>{
 const e=base({size:48})
 assert.equal(fitTextSize(e),48)
 assert.match(elementSvg(e),/font-size="48"/)
})

test('fit text shrinks a long headline so the estimated width stays in the box',()=>{
 const e=base({size:96,w:300,h:200,text:'A very long headline for a template',fitText:true})
 const fs=fitTextSize(e)
 assert.ok(fs<96&&fs>=8,`expected a smaller size, got ${fs}`)
 const longest=Math.max(...e.text!.split('\n').map(l=>l.length))
 assert.ok(longest*fs*0.6<=e.w,'estimated width fits')
 assert.match(elementSvg(e),new RegExp(`font-size="${fs}"`))
})

test('fit text never grows a text element past its chosen size',()=>{
 const e=base({size:24,w:900,h:300,text:'Hi',fitText:true})
 assert.equal(fitTextSize(e),24)
})

test('fit text respects multiple lines and line height in the box height',()=>{
 const e=base({size:120,w:800,h:150,text:'One\nTwo\nThree',lineHeight:1.2,fitText:true})
 const fs=fitTextSize(e)
 assert.ok(fs*1.2*2+fs<=150,`stacked lines fit height at ${fs}`)
 assert.match(elementSvg(e),new RegExp(`dy="${fs*1.2}"`))
})

test('fit text uses the text case transform before measuring',()=>{
 const plain=base({size:80,w:260,h:100,text:'word word',fitText:true})
 const upper=base({size:80,w:260,h:100,text:'word word',fitText:true,textTransform:'uppercase'})
 assert.ok(fitTextSize(upper)<=fitTextSize(plain))
})

test('fit text is stored and validated as a boolean in designs',()=>{
 const d=blank();const p=d.pages[0]
 const t={...base({fitText:true}),id:'11111111-1111-4111-8111-111111111111'}
 p.elements.push(t as any)
 const parsed=parseDesign(JSON.parse(JSON.stringify(d)))
 assert.equal(parsed.pages[0].elements[0].fitText,true)
 const bad=JSON.parse(JSON.stringify(d));bad.pages[0].elements[0].fitText='yes'
 assert.throws(()=>parseDesign(bad),/Invalid Pixora file/)
})
