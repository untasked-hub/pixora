import {test} from 'node:test'
import assert from 'node:assert/strict'
import {shape,elementSvg,outlineWidth} from '../../resources/js/design.ts'
import {extractStyle,applyStyle} from '../../resources/js/style.ts'

test('a shape without an outline renders exactly as before',()=>{
 const plain=shape(10,10,100,50,'#ff0000','rect')
 assert.equal(outlineWidth(plain),0)
 assert.ok(!elementSvg(plain).includes('stroke='))
})

test('an outlined rectangle draws its stroke inside the bounds',()=>{
 const framed=shape(10,10,100,50,'#ffffff','rect')
 framed.strokeWidth=8;framed.strokeColor='#112233'
 const svg=elementSvg(framed)
 assert.ok(svg.includes('stroke="#112233"'))
 assert.ok(svg.includes('stroke-width="8"'))
 assert.ok(svg.includes('x="14"')&&svg.includes('width="92"'))
})

test('outline width is clamped to the shape size and invalid colours fall back',()=>{
 const tiny=shape(0,0,10,10,'#ffffff','ellipse')
 tiny.strokeWidth=40
 assert.equal(outlineWidth(tiny),5)
 tiny.strokeColor='javascript:alert(1)'
 assert.ok(elementSvg(tiny).includes('stroke="#0f172a"'))
})

test('outline travels with a copied style to other shapes but not to text',()=>{
 const source=shape(0,0,10,10,'#ff0000','rect')
 source.strokeWidth=4;source.strokeColor='#00ff00'
 const style=extractStyle(source)
 const target=shape(0,0,20,20,'#ffffff','ellipse')
 applyStyle(target,style)
 assert.equal(target.strokeWidth,4)
 assert.equal(target.strokeColor,'#00ff00')
 const plain=shape(0,0,20,20,'#ffffff','rect')
 applyStyle(plain,extractStyle(shape(0,0,10,10,'#000000','rect')))
 assert.equal(plain.strokeWidth,undefined)
})
