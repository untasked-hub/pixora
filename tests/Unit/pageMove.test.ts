import {test} from 'node:test'
import assert from 'node:assert/strict'
import {movePageOrder} from '../../resources/js/pageMove.ts'

test('moves a page forward and backward', () => {
  assert.deepEqual(movePageOrder(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a'])
  assert.deepEqual(movePageOrder(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b'])
})

test('rejects out-of-range or no-op moves', () => {
  assert.equal(movePageOrder(['a', 'b'], 0, -1), null)
  assert.equal(movePageOrder(['a', 'b'], 1, 2), null)
  assert.equal(movePageOrder(['a', 'b'], 1, 1), null)
})
