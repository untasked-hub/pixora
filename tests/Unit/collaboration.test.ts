import { effectScope, nextTick, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { canvasAnchor, pagePins, type DesignComment } from '../../resources/js/collaboration'
import { useComments } from '../../resources/js/useComments'

const root: DesignComment = {
  id: 'root', parent_id: null, page_index: 0, anchor_x: 0, anchor_y: 24,
  author_name: 'Reviewer', body: 'Check this', resolved_at: null, resolved_by_name: null,
}

describe('canvas feedback pins', () => {
  const bounds = { left: 100, top: 200, width: 300, height: 150 }

  it('maps the pointer from a scaled canvas to document coordinates', () => {
    expect(canvasAnchor({ clientX: 175, clientY: 275 }, bounds, 1200, 600))
      .toEqual({ anchor_x: 300, anchor_y: 300 })
  })

  it('clamps out-of-bounds coordinates and preserves zero anchors', () => {
    expect(canvasAnchor({ clientX: 99, clientY: 400 }, bounds, 1200, 600))
      .toEqual({ anchor_x: 0, anchor_y: 600 })
  })

  it('lists only pinned threads on the active page', () => {
    expect(pagePins([
      root,
      { ...root, id: 'reply', parent_id: root.id },
      { ...root, id: 'page-comment', anchor_x: null, anchor_y: null },
      { ...root, id: 'other-page', page_index: 1 },
    ], 0)).toEqual([{ comment: root, x: 0, y: 24 }])
  })
})

describe('loading design feedback', () => {
  it('counts only unresolved threads and discards responses for a previous design', async () => {
    const previous = Promise.withResolvers<{ comments: DesignComment[] }>()
    const api = vi.fn()
      .mockReturnValueOnce(previous.promise)
      .mockResolvedValueOnce({ comments: [
        { ...root, id: 'current' },
        { ...root, id: 'reply', parent_id: 'current' },
        { ...root, id: 'closed', resolved_at: '2026-11-27T00:00:00Z' },
      ] })
    const path = ref('/designs/first/comments')
    const scope = effectScope()
    const state = scope.run(() => useComments(api, path))!

    try {
      path.value = '/designs/second/comments'
      await nextTick()
      previous.resolve({ comments: [root] })
      await previous.promise
      expect(api.mock.calls.map(([url]) => url)).toEqual(['/designs/first/comments', '/designs/second/comments'])
      expect(state.comments.value.map(row => row.id)).toEqual(['current', 'reply', 'closed'])
      expect(state.openCount.value).toBe(1)

      path.value = ''
      await nextTick()
      expect(state.comments.value).toEqual([])
      expect(state.openCount.value).toBe(0)
    } finally {
      scope.stop()
    }
  })
})
