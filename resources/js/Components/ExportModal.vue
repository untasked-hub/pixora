<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ClipboardCopy, Download, FileJson, FolderArchive, X } from 'lucide-vue-next'
import type { Design, ExportScale } from '../design'
import { exportFilename, formatHints, parsePageRange, publishSpec, type PublishFormat } from '../exportOptions'
import { publishExport, renderExportPage } from '../publishExport'

const props = defineProps<{ design: Design; pageIndex: number; images: Record<string, string> }>()
const emit = defineEmits<{ close: []; backup: [] }>()
const format = defineModel<PublishFormat>('format', { required: true })
const scale = defineModel<ExportScale>('scale', { required: true })
const quality = defineModel<number>('quality', { required: true })
const dialog = ref<HTMLDialogElement>()
const scope = ref<'current' | 'all' | 'custom'>('current')
const range = ref('')
const filename = ref(exportFilename(props.design.name))
const renamed = ref(false)
const transparent = ref(false)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const spec = computed(() => publishSpec(format.value, quality.value, scale.value))
const allPages = computed(() => props.design.pages.map((_, index) => index))
const selection = computed(() => {
  if (scope.value === 'current') return { pages: [props.pageIndex], error: '' }
  if (scope.value === 'all') return { pages: allPages.value, error: '' }
  try { return { pages: parsePageRange(range.value, allPages.value.length), error: '' } }
  catch (failure) { return { pages: [], error: (failure as Error).message } }
})
const archive = computed(() => format.value !== 'pdf' && (scope.value === 'all' || selection.value.pages.length > 1))
const dimensions = computed(() => `${Math.round(props.design.width * spec.value.scale)} × ${Math.round(props.design.height * spec.value.scale)} px`)

onMounted(() => {
  dialog.value?.showModal()
  dialog.value?.querySelector('select')?.focus()
})

async function run(work: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  notice.value = ''
  try { await work() }
  catch (failure) { error.value = (failure as Error).message }
  finally { busy.value = false }
}

function outputName(pages: number[], zip: boolean) {
  if (renamed.value || format.value === 'pdf' || scope.value === 'custom') return exportFilename(filename.value)
  // Preserve the Studio's existing quick-export names when the filename field is untouched.
  const base = props.design.name.replace(/[^a-z0-9_-]+/gi, '-').slice(0, 80) || 'pixora-design'
  const suffix = spec.value.scale > 1 ? `${spec.value.scale}x` : ''
  return zip ? `${base}-${spec.value.ext}${suffix ? '-' + suffix : ''}`
    : `${base}-page-${pages[0] + 1}${suffix ? '@' + suffix : ''}`
}

const outputFile = computed(() => selection.value.pages.length
  ? outputName(selection.value.pages, archive.value) + '.' + (archive.value ? 'zip' : spec.value.ext)
  : '')

function download(all = false) {
  return run(async () => {
    const pages = all ? allPages.value : selection.value.pages
    if (!pages.length) return
    const zip = format.value !== 'pdf' && (all || archive.value)
    await publishExport(props.design, props.images, pages, format.value, scale.value, quality.value, transparent.value, outputName(pages, zip), zip)
    emit('close')
  })
}

function copyPng() {
  return run(async () => {
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      notice.value = 'Image clipboard is unavailable. Select PNG to download a copy.'
      return
    }
    const png = renderExportPage(props.design, props.design.pages[props.pageIndex], props.images, 'png', 100, scale.value, transparent.value)
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
    notice.value = 'PNG copied to clipboard.'
  })
}
</script>

<template>
  <dialog ref="dialog" id="studio-export-options" class="collaboration-dialog publish-dialog" aria-label="Export options"
    data-testid="export-menu" @cancel.prevent="emit('close')" @click.self="emit('close')">
    <section class="collaboration-dialog-inner">
      <header class="collaboration-heading">
        <h2>Export design</h2>
        <button class="icon-button" aria-label="Close export menu" @click="emit('close')"><X :size="18" /></button>
      </header>
      <div class="publish-fields">
        <label class="export-field">Format
          <select v-model="format" aria-label="Export format">
            <option v-for="(hint, value) in formatHints" :key="value" :value="value">{{ publishSpec(value).label }} — {{ hint }}</option>
          </select>
        </label>
        <label v-if="!spec.vector" class="export-field">Scale
          <select v-model.number="scale" aria-label="Export scale">
            <option v-for="value in [1, 2, 3]" :key="value" :value="value">{{ value }}×</option>
          </select>
        </label>
        <label v-if="spec.lossy" class="export-field">Quality ({{ quality }}%)
          <input v-model.number="quality" type="range" min="60" max="100" aria-label="Export quality">
        </label>
        <label v-if="spec.transparent" class="publish-checkbox"><input v-model="transparent" type="checkbox"> Transparent background</label>
        <label class="export-field">Pages
          <select v-model="scope" aria-label="Page scope">
            <option value="current">Current page</option>
            <option value="all">All pages</option>
            <option value="custom">Custom range</option>
          </select>
        </label>
        <label v-if="scope === 'custom'" class="export-field">Page range
          <input v-model="range" placeholder="1-2,4" :aria-invalid="!!selection.error" :aria-describedby="selection.error ? 'export-range-error' : undefined">
        </label>
        <label class="export-field publish-wide">Filename
          <input v-model="filename" maxlength="120" @input="renamed = true">
        </label>
      </div>
      <p v-if="selection.error" id="export-range-error" role="alert">{{ selection.error }}</p>
      <p class="publish-summary" aria-live="polite">{{ archive ? `ZIP · ${spec.label}` : spec.label }} · {{ dimensions }} · {{ selection.pages.length }} {{ selection.pages.length === 1 ? 'page' : 'pages' }}<span v-if="outputFile" class="publish-output">{{ outputFile }}</span></p>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-if="notice" role="status">{{ notice }}</p>
      <div class="export-menu-actions">
        <button class="button primary" data-testid="export-download-btn" :disabled="busy || !selection.pages.length" @click="download()">
          <Download :size="16" />{{ busy ? 'Exporting…' : `Download ${archive ? 'ZIP' : spec.label}` }}
        </button>
        <button v-if="design.pages.length > 1 && format !== 'pdf' && scope === 'current'" class="button secondary"
          data-testid="export-all-zip-btn" :disabled="busy" @click="download(true)">
          <FolderArchive :size="16" />Export all {{ design.pages.length }} pages (ZIP)
        </button>
        <div class="export-menu-secondary">
          <button class="button secondary compact" :disabled="busy" aria-label="Copy PNG" @click="copyPng"><ClipboardCopy :size="15" />Copy PNG to Clipboard</button>
          <button class="button secondary compact" :disabled="busy" @click="emit('backup'); emit('close')"><FileJson :size="15" />JSON backup</button>
        </div>
      </div>
    </section>
  </dialog>
</template>

<style scoped>
.publish-dialog { width: min(480px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); }
.publish-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 12px; }
.publish-fields input, .publish-fields select { width: 100%; }
.publish-fields input[type=checkbox] { width: auto; accent-color: var(--studio-accent); }
.publish-wide { grid-column: 1 / -1; }
.publish-checkbox { align-self: end; display: flex; align-items: center; gap: 8px; min-height: 36px; font-size: 12px; }
.publish-summary { margin: 14px 0; color: var(--studio-secondary); font-size: 13px; }
.publish-output { display: block; overflow-wrap: anywhere; }
</style>
