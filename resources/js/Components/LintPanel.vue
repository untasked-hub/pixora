<script setup lang="ts">
import type { Page } from '../design'
import type { LintIssue } from '../lint'

const props = defineProps<{ issues: LintIssue[]; pages: Page[] }>()
const emit = defineEmits<{ select: [LintIssue]; fix: [LintIssue] }>()
const layer = (issue: LintIssue) => props.pages[issue.page_index]?.elements.find(e => e.id === issue.element_id)
</script>

<template>
  <section class="lint-panel" aria-label="Design lint">
    <p v-if="!issues.length">No issues found.</p>
    <ul v-else>
      <li v-for="issue in issues" :key="`${issue.page_id}/${issue.element_id}/${issue.code}`">
        <button class="lint-target" type="button" title="Select this layer on the canvas" @click="emit('select', issue)">
          <span class="severity" :class="issue.severity">{{ issue.severity }}</span>
          <strong>{{ issue.message }}</strong>
          <small>Page {{ issue.page_index + 1 }} · {{ layer(issue)?.name || layer(issue)?.type }}</small>
        </button>
        <button type="button" class="button secondary compact" :disabled="layer(issue)?.locked"
          @click="emit('select', issue); emit('fix', issue)">
          {{ layer(issue)?.locked ? 'Layer locked' : 'Apply fix' }}
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.lint-panel { max-height: 14rem; overflow: auto; padding: .5rem .75rem; }
ul { list-style: none; margin: 0; padding: 0; }
li { display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding: .45rem 0; }
li > .button { flex-shrink: 0; }
li + li { border-top: 1px solid #cbd5e1; }
.lint-target { display: flex; align-items: baseline; flex-wrap: wrap; gap: .25rem .5rem; text-align: left; }
.lint-target small { flex-basis: 100%; }
.severity { border-radius: .3rem; padding: .1rem .35rem; font-size: .75rem; }
.error { color: #991b1b; background: #fee2e2; }
.warning { color: #854d0e; background: #fef3c7; }
</style>
