export const roleLabels = {
  view: 'View only',
  comment: 'Can comment',
  remix: 'Can remix',
}

export type ShareRole = keyof typeof roleLabels
export type Api = (path: string, method?: string, body?: unknown) => Promise<any>

export interface ShareMetadata {
  id: string | null
  token: string
  role: ShareRole
  label: string | null
  expires_at: string | null
  can_comment: boolean
  can_remix: boolean
}

export interface ShareLink extends Omit<ShareMetadata, 'can_comment' | 'can_remix'> {
  id: string
  revoked_at: string | null
  access_count: number
}

export interface Anchor { anchor_x: number; anchor_y: number }

export interface DesignComment {
  id: string
  parent_id: string | null
  page_index: number
  anchor_x: number | null
  anchor_y: number | null
  author_name: string
  body: string
  resolved_at: string | null
  resolved_by_name: string | null
}

export function canvasAnchor(
  point: Pick<MouseEvent, 'clientX' | 'clientY'>,
  bounds: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  width: number,
  height: number,
): Anchor {
  const fraction = (value: number, size: number) => Math.max(0, Math.min(1, value / size))
  return {
    anchor_x: fraction(point.clientX - bounds.left, bounds.width) * width,
    anchor_y: fraction(point.clientY - bounds.top, bounds.height) * height,
  }
}

export function pagePins(comments: DesignComment[], pageIndex: number) {
  return comments.flatMap(comment =>
    comment.parent_id === null && comment.page_index === pageIndex &&
    comment.anchor_x !== null && comment.anchor_y !== null
      ? [{ comment, x: comment.anchor_x, y: comment.anchor_y }]
      : [],
  )
}
