import {describe,expect,it} from 'vitest'
import {applyBrandKit} from '../../resources/js/editor/brandKit'
import type {Design} from '../../resources/js/design'
import fixture from '../Fixtures/brand-kit-parity.json'

const document = fixture.document as Design

describe('applyBrandKit',()=>{
 it('matches the same document fixture used by the PHP applier',()=>{
  const before = structuredClone(document)
  expect(applyBrandKit(document,fixture.kit,fixture.page_id)).toEqual(fixture.expected)
  expect(document).toEqual(before)
 })

 it('applies readable palette text to every page when page is omitted',()=>{
  const kit = {...fixture.kit,colors:[
   {name:'White',hex:'#ffffff'},{name:'Accent',hex:'#88dd99'},{name:'Text',hex:'#334455'},
  ]}
  const styled = applyBrandKit(document,kit)
  expect(styled.pages.map(page=>page.bg)).toEqual(['#ffffff','#ffffff'])
  expect(styled.pages[0].elements[0]).toMatchObject({font:'Lora',fill:'#334455'})
  expect(styled.pages[0].elements[2].fill).toBe('#88dd99')
  expect(styled.pages[0].elements[3]).toEqual(document.pages[0].elements[3])
  expect(styled.pages[0].elements[4]).toEqual(document.pages[0].elements[4])
 })

 it('preserves page colors for a font-only kit and ignores an unknown page',()=>{
  const fonts = {...fixture.kit,colors:[]}
  const styled = applyBrandKit(document,fonts)
  expect(styled.pages[0]).toMatchObject({bg:'#eeeeee',gradient:true,pattern:'grid'})
  expect(styled.pages[0].elements[1]).toMatchObject({font:'DM Sans',fill:'#334455'})
  expect(applyBrandKit(document,fonts,'missing')).toEqual(document)
 })
})
