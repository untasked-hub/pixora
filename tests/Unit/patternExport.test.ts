import {test} from 'node:test'
import assert from 'node:assert/strict'
import {blank,parseDesign,svg,copy} from '../../resources/js/design.ts'

test('background pattern shows in the editor but is left out of exports by default',()=>{
 const d=blank();const p=d.pages[0];p.pattern='dots';p.patternColor='#112233';p.patternOpacity=0.2;p.patternScale=24
 const editor=svg(d,p)
 const exported=svg(d,p,{},{export:true})
 assert.match(editor,/#112233/)
 assert.doesNotMatch(exported,/#112233/)
})

test('pattern is exported when the page opts in with patternExport',()=>{
 const d=blank();const p=d.pages[0];p.pattern='dots';p.patternColor='#112233';p.patternExport=true
 assert.match(svg(d,p,{},{export:true}),/#112233/)
})

test('patternExport survives import and rejects non-boolean values',()=>{
 const d=blank();d.pages[0].pattern='grid';d.pages[0].patternExport=true
 assert.equal(parseDesign(copy(d)).pages[0].patternExport,true)
 const bad:any=copy(d);bad.pages[0].patternExport='yes'
 assert.throws(()=>parseDesign(bad))
})
