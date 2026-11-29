import {test} from 'node:test'
import assert from 'node:assert/strict'
import {blank,parseDesign,shape,copy} from '../../resources/js/design.ts'

test('locked flag survives parsing and rejects non-boolean values',()=>{
 const d=blank()
 const e=shape(10,20,100,100,'#aabbcc','rect')
 e.locked=true
 d.pages[0].elements.push(e)
 const parsed=parseDesign(copy(d))
 assert.equal(parsed.pages[0].elements[0].locked,true)
 const plain=blank()
 plain.pages[0].elements.push(shape(10,20,100,100,'#aabbcc','rect'))
 assert.equal(parseDesign(copy(plain)).pages[0].elements[0].locked,undefined)
 const bad=copy(d)
 ;(bad.pages[0].elements[0] as any).locked='yes'
 assert.throws(()=>parseDesign(bad))
})
