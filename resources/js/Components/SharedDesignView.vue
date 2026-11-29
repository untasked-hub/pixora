<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { parseDesign, svg, type Design } from '../design'
import { roleLabels, type Anchor, type Api, type DesignComment, type ShareMetadata } from '../collaboration'
import { exportFilename, type PublishFormat } from '../exportOptions'
import { publishExport } from '../publishExport'
import CommentsPanel from './CommentsPanel.vue'
import CommentPins from './CommentPins.vue'

const props = defineProps<{ token: string; api: Api; userName?: string }>()
const emit = defineEmits<{ remix: [result: { id: string; revision: number; document: Design }] }>()
const root = '/shared/' + encodeURIComponent(props.token)
const design = ref<Design>()
const link = ref<ShareMetadata>()
const assets = ref<Record<string, string>>({})
const error = ref('')
const actionError = ref('')
const remixing = ref(false)
const pageIndex = ref(0)
const authorName = ref(props.userName || '')
const panel = ref(false)
const pinMode = ref(false)
const anchor = ref<Anchor | null>(null)
const selected = ref('')
const comments = ref<DesignComment[]>([])
const commentsError = ref('')
const openCount = computed(() => comments.value.filter(row => !row.parent_id && !row.resolved_at).length)
const commentsPath = root + '/comments'
const drawing = computed(() => design.value && svg(design.value, design.value.pages[pageIndex.value], assets.value))

async function refreshComments() {
  try {
    comments.value = (await props.api(commentsPath)).comments
    commentsError.value = ''
  }
  catch (failure) { commentsError.value = (failure as Error).message }
}

function select(comment: DesignComment) {
  selected.value = comment.id
  if (design.value && comment.page_index < design.value.pages.length) pageIndex.value = comment.page_index
  panel.value = true
}

watch(pageIndex, () => { anchor.value = null; pinMode.value = false })
watch(panel, open => {
  if (open) void refreshComments()
  else { anchor.value = null; pinMode.value = false }
})

onMounted(async () => {
  try {
    const result = await props.api(root)
    design.value = parseDesign(result.document)
    const imageUrls: Record<string, string> = { ...result.assets }
    for (const page of design.value.pages) {
      for (const element of page.elements) {
        if (element.type === 'image' && element.fileId && !imageUrls[element.fileId]) {
          imageUrls[element.fileId] = '/studio-api/images/' + encodeURIComponent(element.fileId)
        }
      }
    }
    assets.value = imageUrls
    link.value = result.share_link
    comments.value = result.comments
  } catch (failure) {
    error.value = (failure as Error).message
  }
})

const downloading = ref(false)
const downloadMenu = ref<HTMLDetailsElement>()
async function download(format: PublishFormat) {
  if (!design.value || downloading.value) return
  downloading.value = true
  actionError.value = ''
  try {
    await publishExport(design.value, assets.value, [pageIndex.value], format, 1, 90, false, exportFilename(design.value.name))
    if (downloadMenu.value) downloadMenu.value.open = false
  } catch (failure) {
    actionError.value = (failure as Error).message
  } finally {
    downloading.value = false
  }
}

async function remix() {
  remixing.value = true
  actionError.value = ''
  try { emit('remix', await props.api(root + '/remix', 'POST')) }
  catch (failure) { actionError.value = (failure as Error).message }
  finally { remixing.value = false }
}
</script>

<template>
  <main v-if="error" class="share-unavailable">
    <h1>Shared design unavailable</h1>
    <p>{{ error }}</p>
    <a href="/" class="button primary">Go to Pixora</a>
  </main>
  <main v-else-if="design && link" class="shared-studio">
    <header class="shared-banner">
      <a href="/" class="brand">pixora<span class="brand-dot">.</span></a>
      <h1>{{ design.name }}</h1>
      <span class="collaboration-badge">{{ roleLabels[link.role] }}</span>
      <label v-if="link.can_comment">Reviewer name <input v-model.trim="authorName" maxlength="80" placeholder="Guest"></label>
      <button class="button secondary" aria-label="Comments" :aria-expanded="panel" @click="panel = !panel">Comments <span class="collaboration-badge">{{ openCount }}</span></button>
      <details ref="downloadMenu" class="shared-download">
        <summary class="button secondary compact">Download</summary>
        <div class="shared-download-options">
          <button class="button ghost compact" :disabled="downloading" @click="download('png')">PNG</button>
          <button class="button ghost compact" :disabled="downloading" @click="download('svg')">SVG</button>
          <button class="button ghost compact" :disabled="downloading" @click="download('pdf')">PDF</button>
        </div>
      </details>
      <button v-if="link.can_remix" class="button primary" :disabled="remixing" @click="remix">Remix a copy</button>
    </header>
    <p v-if="actionError" role="alert">{{ actionError }}</p>
    <div class="shared-layout">
      <section class="shared-preview" aria-label="Shared design canvas">
        <div class="shared-art" :style="{ '--art-width': design.width + 'px', '--art-ratio': design.width / design.height }">
          <div class="shared-drawing" v-html="drawing"></div>
          <CommentPins :comments="comments" :page-index="pageIndex" :width="design.width" :height="design.height"
            :selected="selected" :pin-mode="pinMode" :anchor="anchor" @select="select" @place="anchor = $event; pinMode = false" />
        </div>
        <nav v-if="design.pages.length > 1" class="shared-pages" aria-label="Design pages">
          <button v-for="(page, index) in design.pages" :key="page.id" class="button compact" :class="index === pageIndex ? 'primary' : 'secondary'"
            :aria-current="index === pageIndex ? 'page' : undefined" @click="pageIndex = index">Page {{ index + 1 }}</button>
        </nav>
      </section>
      <CommentsPanel v-if="panel" :comments="comments" :page-index="pageIndex" :selected="selected" :anchor="anchor"
        :pin-mode="pinMode" :can-comment="link.can_comment" :author-name="authorName" :path="commentsPath" :api="api" :load-error="commentsError"
        @close="panel = false" @refresh="refreshComments" @select="select" @pin="pinMode = !pinMode; anchor = null" @clear-anchor="anchor = null; pinMode = false" />
    </div>
  </main>
  <p v-else class="share-unavailable" role="status">Loading shared design…</p>
</template>

<style scoped>
.shared-download { position: relative; }
.shared-download summary { cursor: pointer; list-style: none; }
.shared-download-options { position: absolute; z-index: 5; right: 0; display: grid; min-width: 100%; padding: 4px; border: 1px solid var(--studio-line); border-radius: 8px; background: var(--studio-panel, white); }
</style>
