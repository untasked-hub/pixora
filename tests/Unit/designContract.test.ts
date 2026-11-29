import {expect, test} from 'vitest'
import {copy, fromTemplate, normalizeLayers, parseDesign, templateCatalog, templates} from '../../resources/js/design'
import manifest from '../../public/templates-manifest.json'
import validation from '../Fixtures/design-validation.json'
import migrations from '../Fixtures/document-v1-to-v2.json'
import productionTemplates from '../../resources/templates/documents.json'
import templateDocuments from '../Fixtures/template-documents.json'

test('the public manifest matches all 18 starting points and keeps their IDs stable', () => {
  const ids = manifest.map(entry => entry.id)
  expect(ids).toEqual([
    'make-room-for-wonder', 'the-next-chapter', 'slow-sunday', 'good-things-ahead',
    'gather-grow', 'ideas-in-motion', 'instagram-feed', 'instagram-story', 'x-post',
    'linkedin-post', 'facebook-post', 'youtube-thumbnail', 'pinterest-pin',
    'weekend-sale', 'launch-day', 'birthday-wishes', 'quarterly-review', 'coffee-menu',
  ])
  expect(new Set(ids).size).toBe(18)
  for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  expect(new Set(manifest.map(entry => entry.category))).toEqual(new Set([
    'Social', 'Presentation', 'Poster', 'Invitation',
  ]))
  expect(manifest).toEqual(templateCatalog)
  expect(manifest.map(({id, name, category, width, height}) => ({id, name, category, width, height})))
    .toEqual(templates.map(({id, name, category, width, height}) => ({id, name, category, width, height})))
})

test('the PHP save/reopen fixture contains the current documents for all starting points', () => {
  expect(productionTemplates).toEqual(templateDocuments)
  expect(templateDocuments.map(fixture => fixture.id)).toEqual(templates.map(template => template.id))
  for (const [index, template] of templates.entries()) {
    const generated = fromTemplate(template)
    const expected = templateDocuments[index].document
    // Every call generates fresh UUIDs. Compare the rest of the wire document exactly.
    for (const [pageIndex, page] of generated.pages.entries()) {
      page.id = expected.pages[pageIndex].id
      for (const [elementIndex, element] of page.elements.entries()) {
        element.id = expected.pages[pageIndex].elements[elementIndex].id
      }
    }
    expect(generated, template.id).toEqual(expected)
    expect(parseDesign(expected), template.id).toEqual(expected)
  }
})

test.each(validation.cases)('shared design validation contract: $name', entry => {
  const document = copy(validation.document)
  for (const [path, value] of Object.entries(entry.changes)) {
    const segments = path.split('.')
    const key = segments.pop()!
    const target = segments.reduce<Record<string, unknown>>(
      (object, segment) => object[segment] as Record<string, unknown>,
      document,
    )
    target[key] = value
  }
  if ('error' in entry) {
    expect(() => parseDesign(document)).toThrow('Invalid Pixora file')
  } else {
    const parsed = parseDesign(document)
    const expected = copy(document) as Parameters<typeof normalizeLayers>[0]
    normalizeLayers(expected)
    expect(parsed).toEqual(expected)
  }
})

test.each(migrations)('v1 migration: $name', ({legacy, canonical}) => {
  expect(parseDesign(legacy)).toEqual(canonical)
  expect(parseDesign(canonical)).toEqual(canonical)
})
