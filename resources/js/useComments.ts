import { computed, ref, watch, type Ref } from 'vue'
import type { Api, DesignComment } from './collaboration'

export function useComments(api: Api, path: Ref<string>) {
  const comments = ref<DesignComment[]>([])
  const error = ref('')
  let request = 0

  async function refresh() {
    if (!path.value) return
    const generation = ++request
    try {
      const result = await api(path.value)
      if (generation === request) {
        comments.value = result.comments
        error.value = ''
      }
    } catch (failure) {
      if (generation === request) error.value = (failure as Error).message
    }
  }

  watch(path, () => {
    request++
    comments.value = []
    error.value = ''
    void refresh()
  }, { immediate: true })

  const openCount = computed(() => comments.value.filter(row => !row.parent_id && !row.resolved_at).length)
  return { comments, error, openCount, refresh }
}
