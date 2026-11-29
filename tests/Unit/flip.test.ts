import {test} from 'node:test'
import assert from 'node:assert/strict'
import {shape,text,elementSvg,parseDesign} from '../../resources/js/design.ts'

function wrap(e:any){return {name:'Flip test',width:400,height:300,pages:[{id:'00000000-0000-4000-8000-000000000001',bg:'#ffffff',elements:[e]}]}}

test('an unflipped element renders with no scale term',()=>{
 const plain=shape(10,10,100,50,'#ff0000','rect')
 assert.ok(!elementSvg(plain).includes('scale('))
})

test('flipX mirrors around the element centre and keeps the box in place',()=>{
 const e=shape(10,10,100,50,'#ff0000','rect')
 e.flipX=true
 const svg=elementSvg(e)
 // centre (60,35): scale(-1 1) translate(-120 -70)
 assert.ok(svg.includes('scale(-1 1) translate(-120 -70)'), svg)
 assert.ok(svg.includes('x="10"'), 'geometry unchanged')
})

test('flipY mirrors around the centre vertically',()=>{
 const e=shape(10,10,100,50,'#ff0000','rect')
 e.flipY=true
 assert.ok(elementSvg(e).includes('scale(1 -1) translate(-120 -70)'))
})

test('flip composes with rotation and sits after the rotate term',()=>{
 const e=shape(0,0,20,20,'#ff0000','rect')
 e.rotation=30;e.flipX=true;e.flipY=true
 const svg=elementSvg(e)
 const rot=svg.indexOf('rotate(30 10 10)')
 const scl=svg.indexOf('scale(-1 -1)')
 assert.ok(rot>=0&&scl>rot, svg)
})

test('flipped state survives a strict import round-trip',()=>{
 const e:any=shape(10,10,100,50,'#ff0000','rect')
 e.flipX=true;e.flipY=true
 const parsed=parseDesign(wrap(e))
 assert.deepEqual({flipX:parsed.pages[0].elements[0].flipX,flipY:parsed.pages[0].elements[0].flipY},{flipX:true,flipY:true})
 assert.ok(elementSvg(parsed.pages[0].elements[0]).includes('scale(-1 -1)'))
 const plain:any=shape(10,10,100,50,'#ff0000','rect')
 const parsed2=parseDesign(wrap(plain))
 assert.equal(parsed2.pages[0].elements[0].flipX,undefined)
})

test('non-boolean flip values are rejected on import',()=>{
 const e:any=shape(10,10,100,50,'#ff0000','rect')
 e.flipX='yes'
 assert.throws(()=>parseDesign(wrap(e)))
})

test('text flips too and keeps its content',()=>{
 const t:any=text('Hello',5,5,120,40,'#111111')
 t.flipX=true
 const svg=elementSvg(t)
 assert.ok(svg.includes('scale(-1 1)'))
 assert.ok(svg.includes('Hello'))
})
