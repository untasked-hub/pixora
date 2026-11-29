import {test} from 'node:test'
import assert from 'node:assert/strict'
import {shape,text} from '../../resources/js/design.ts'
import {extractStyle,applyStyle} from '../../resources/js/style.ts'

test('a style carries the look but never content, geometry or lock state',()=>{
 const source=shape(10,20,100,80,'#ff0000','rect')
 source.opacity=.5;source.radius=12;source.shadow=true;source.shadowBlur=30;source.locked=true
 const style=extractStyle(source)
 assert.deepEqual(Object.keys(style).sort(),['fill','opacity','radius','shadow','shadowBlur','source','strokeWidth'])
 const target=shape(300,400,50,60,'#00ff00','rect')
 assert.equal(applyStyle(target,style),true)
 assert.equal(target.fill,'#ff0000')
 assert.equal(target.opacity,.5)
 assert.equal(target.radius,12)
 assert.equal(target.shadow,true)
 assert.equal(target.shadowBlur,30)
 assert.deepEqual([target.x,target.y,target.w,target.h],[300,400,50,60])
 assert.notEqual(target.locked,true)
})

test('locked layers are left untouched',()=>{
 const style=extractStyle(shape(0,0,10,10,'#ff0000','rect'))
 const target=shape(0,0,10,10,'#00ff00','ellipse')
 target.locked=true
 assert.equal(applyStyle(target,style),false)
 assert.equal(target.fill,'#00ff00')
})

test('typography only travels between text layers',()=>{
 const heading=text('Title',0,0,400,72,'#111111')
 heading.weight=800;heading.letterSpacing=4;heading.textTransform='uppercase'
 const style=extractStyle(heading)
 const body=text('Body copy',0,200,400,24,'#333333')
 body.lineHeight=1.8
 applyStyle(body,style)
 assert.equal(body.text,'Body copy')
 assert.equal(body.size,72)
 assert.equal(body.weight,800)
 assert.equal(body.letterSpacing,4)
 assert.equal(body.textTransform,'uppercase')
 assert.equal(body.lineHeight,heading.lineHeight)
 const box=shape(0,0,10,10,'#00ff00','rect')
 box.radius=6
 applyStyle(box,style)
 assert.equal(box.fill,'#111111')
 assert.equal(box.radius,6)
 assert.equal((box as any).size,undefined)
 assert.equal((box as any).weight,undefined)
})

test('shape styles recolor text without changing its typography, and stale shadow settings are cleared',()=>{
 const source=shape(0,0,10,10,'#ff0000','ellipse')
 const label=text('Label',0,0,200,30,'#333333')
 label.shadow=true;label.shadowBlur=40
 applyStyle(label,extractStyle(source))
 assert.equal(label.fill,'#ff0000')
 assert.equal(label.size,30)
 assert.equal(!!label.shadow,false)
 assert.equal(label.shadowBlur,undefined)
})
