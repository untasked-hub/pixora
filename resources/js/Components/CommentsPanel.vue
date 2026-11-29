<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { Anchor, Api, DesignComment } from '../collaboration'

const props = defineProps<{
  comments: DesignComment[]; pageIndex: number; selected: string; anchor: Anchor | null;
  pinMode: boolean; canComment: boolean; owner?: boolean; authorName?: string;
  path: string; api: Api; loadError?: string;
}>()
const emit = defineEmits<{
  close: []; refresh: []; pin: []; clearAnchor: []; select: [comment: DesignComment];
}>()
const filter = ref<'open' | 'resolved' | 'all'>('open')
const allPages = ref(false)
const body = ref('')
const replyTo = ref('')
const error = ref('')
const busy = ref(false)
const composer = ref<HTMLTextAreaElement>()
const threads = computed(() => props.comments.filter(row =>
  !row.parent_id && (allPages.value || row.page_index === props.pageIndex) &&
  (filter.value === 'all' || Boolean(row.resolved_at) === (filter.value === 'resolved')),
))
const replies = computed(() => {
  const byParent = new Map<string, DesignComment[]>()
  for (const row of props.comments) {
    if (!row.parent_id) continue
    const children = byParent.get(row.parent_id) ?? []
    children.push(row)
    byParent.set(row.parent_id, children)
  }
  return byParent
})

function reply(comment: DesignComment) {
  replyTo.value = comment.id
  emit('clearAnchor')
  emit('select', comment)
  void nextTick(() => composer.value?.focus())
}

watch(() => props.anchor, anchor => {
  if (anchor) {
    replyTo.value = ''
    void nextTick(() => composer.value?.focus())
  }
}, { immediate: true })

watch(() => props.selected, async id => {
  const selected = props.comments.find(row => row.id === id)
  if (!selected) return
  if (filter.value !== 'all') filter.value = selected.resolved_at ? 'resolved' : 'open'
  await nextTick()
  document.getElementById('comment-' + id)?.scrollIntoView({ block: 'nearest' })
}, { immediate: true })

async function run(action: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await action()
    emit('refresh')
  } catch (failure) {
    error.value = (failure as Error).message
  } finally {
    busy.value = false
  }
}

async function post() {
  if (!body.value.trim()) return
  await run(async () => {
    await props.api(props.path, 'POST', {
      body: body.value, page_index: props.pageIndex, parent_id: replyTo.value || null,
      author_name: props.authorName || null, ...props.anchor,
    })
    if (!replyTo.value && filter.value === 'resolved') filter.value = 'open'
    body.value = ''
    replyTo.value = ''
    emit('clearAnchor')
  })
}

function resolve(comment: DesignComment) {
  return run(() => props.api(props.path + '/' + comment.id, 'PATCH', {
    resolved: !comment.resolved_at, author_name: props.authorName || null,
  }))
}

function remove(comment: DesignComment) {
  return run(() => props.api(props.path + '/' + comment.id, 'DELETE'))
}
</script>

<template>
  <aside class="comments-panel" aria-label="Comments">
    <header class="collaboration-heading">
      <h2>Comments</h2>
      <button class="button secondary compact" @click="emit('close')">Close</button>
    </header>
    <div class="collaboration-actions" aria-label="Comment status">
      <button v-for="item in (['open', 'resolved', 'all'] as const)" :key="item"
        class="button compact" :class="filter === item ? 'primary' : 'secondary'" :aria-pressed="filter === item" @click="filter = item">
        {{ item[0].toUpperCase() + item.slice(1) }}
      </button>
    </div>
    <label class="collaboration-actions"><input v-model="allPages" type="checkbox"> All pages</label>
    <p v-if="error || loadError" role="alert">{{ error || loadError }}</p>
    <div class="comment-threads">
      <p v-if="!threads.length">No comments match this filter.</p>
      <article v-for="comment in threads" :id="'comment-' + comment.id" :key="comment.id" class="collaboration-card" :class="{ 'comment-selected': selected === comment.id }">
        <button class="comment-body" @click="emit('select', comment)">
          <strong>{{ comment.author_name }} · Page {{ comment.page_index + 1 }}</strong>
          <span>{{ comment.body }}</span>
        </button>
        <p v-if="comment.resolved_at">Resolved by {{ comment.resolved_by_name }}</p>
        <div class="collaboration-actions">
          <button v-if="canComment" class="button secondary compact" @click="reply(comment)">Reply</button>
          <button v-if="canComment" class="button secondary compact" :disabled="busy" @click="resolve(comment)">{{ comment.resolved_at ? 'Reopen' : 'Resolve' }}</button>
          <button v-if="owner" class="button ghost compact" :disabled="busy" @click="remove(comment)">Delete</button>
        </div>
        <div v-for="child in replies.get(comment.id)" :key="child.id" class="comment-reply">
          <strong>{{ child.author_name }}</strong>
          <p>{{ child.body }}</p>
          <button v-if="owner" class="button ghost compact" :disabled="busy" @click="remove(child)">Delete reply</button>
        </div>
      </article>
    </div>
    <form v-if="canComment" class="collaboration-form comment-composer" @submit.prevent="post">
      <div class="collaboration-actions">
        <button type="button" class="button secondary compact" :aria-pressed="pinMode" @click="replyTo = ''; emit('pin')">Pin on canvas</button>
        <button v-if="anchor || replyTo" type="button" class="button ghost compact" @click="replyTo = ''; emit('clearAnchor')">Cancel {{ replyTo ? 'reply' : 'pin' }}</button>
      </div>
      <p v-if="pinMode" role="status">Click the canvas to place your pin.</p>
      <label>{{ replyTo ? 'Reply' : anchor ? 'Pinned comment' : 'Page comment' }}
        <textarea ref="composer" v-model="body" maxlength="10000" rows="3" required />
      </label>
      <button class="button primary" :disabled="busy || !body.trim()">{{ replyTo ? 'Post reply' : 'Post comment' }}</button>
    </form>
  </aside>
</template>
