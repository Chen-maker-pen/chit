<script setup>
import { computed } from 'vue';
import HighlightedText from './HighlightedText.vue';
import { categoryById } from '../lib/meta.js';
import { extractReferences } from '../lib/references.js';
import { timeAgo, fullDate } from '../lib/time.js';
import { excerpt } from '../lib/excerpt.js';

const props = defineProps({ note: { type: Object, required: true } });
const emit = defineEmits(['open', 'delete', 'pin', 'ref-click']);

const cat = computed(() => categoryById[props.note.category] ?? categoryById.general);
const preview = computed(() => excerpt(props.note.content));
const refCount = computed(() => extractReferences(`${props.note.title}\n${props.note.content}`).length);
</script>

<template>
  <article
    tabindex="0"
    role="button"
    :aria-label="`Edit note: ${note.title}`"
    class="group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-900/70 p-5
      shadow-xl shadow-black/20 backdrop-blur transition duration-300
      hover:-translate-y-1 hover:border-white/15 hover:bg-ink-850 hover:shadow-2xl hover:shadow-black/40"
    @click="emit('open', note)"
    @keydown.enter.self="emit('open', note)"
  >
    <!-- category accent bar -->
    <div class="absolute inset-x-0 top-0 h-px bg-gradient-to-r to-transparent opacity-70" :class="cat.bar" />

    <header class="mb-3 flex items-center gap-2">
      <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset" :class="cat.chip">
        <span aria-hidden="true">{{ cat.icon }}</span>{{ cat.label }}
      </span>
      <span
        v-if="note.priority === 'high'"
        class="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-xs font-semibold text-rose-300"
      >
        <span class="size-1.5 animate-pulse rounded-full bg-rose-400" />High
      </span>
      <span v-else-if="note.priority === 'low'" class="text-xs text-slate-500">Low</span>

      <div class="ml-auto flex items-center gap-0.5">
        <button
          type="button"
          class="rounded-lg p-1.5 transition hover:bg-white/10"
          :class="note.pinned ? 'text-amber-300' : 'text-slate-500 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100'"
          :aria-label="note.pinned ? 'Unpin note' : 'Pin note'"
          :aria-pressed="note.pinned"
          :title="note.pinned ? 'Unpin' : 'Pin to top'"
          @click.stop="emit('pin', note)"
        >
          <svg viewBox="0 0 24 24" class="size-4" :fill="note.pinned ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 17v5M9 3h6l-1 6 4 4H6l4-4-1-6z" />
          </svg>
        </button>
        <button
          type="button"
          class="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-300 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
          aria-label="Delete note"
          title="Delete"
          @click.stop="emit('delete', note)"
        >
          <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
          </svg>
        </button>
      </div>
    </header>

    <h3 class="mb-2 line-clamp-2 text-base font-semibold leading-snug text-white">{{ note.title }}</h3>
    <p class="text-sm leading-relaxed text-slate-400">
      <HighlightedText :text="preview" interactive @ref-click="emit('ref-click', $event)" />
    </p>

    <footer class="mt-auto flex items-center gap-3 pt-4 text-xs text-slate-500">
      <time :datetime="note.updatedAt" :title="`Updated ${fullDate(note.updatedAt)}`">{{ timeAgo(note.updatedAt) }}</time>
      <span v-if="refCount" class="inline-flex items-center gap-1">
        <svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" /></svg>
        {{ refCount }} linked {{ refCount === 1 ? 'record' : 'records' }}
      </span>
    </footer>
  </article>
</template>
