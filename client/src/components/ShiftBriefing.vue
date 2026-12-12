<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { briefingApi } from '../api/client.js';
import HighlightedText from './HighlightedText.vue';
import { timeAgo } from '../lib/time.js';
import { categoryById } from '../lib/meta.js';

const props = defineProps({
  /** Changes whenever notes change, so the briefing refreshes. */
  version: { type: [Number, String], default: 0 },
  /** id -> note, to label each item with its note type. */
  notesById: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['open-note']);

const VISIBLE = 3;
const briefing = ref(null);
const loading = ref(true);
const error = ref(null);
const open = ref(localStorage.getItem('chit:briefing-open') !== '0');
const showAll = ref(false);
watch(open, (v) => localStorage.setItem('chit:briefing-open', v ? '1' : '0'));

let timer;
async function load() {
  loading.value = true;
  error.value = null;
  try {
    briefing.value = await briefingApi.get();
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}
onMounted(load);
watch(() => props.version, () => {
  clearTimeout(timer);
  timer = setTimeout(load, 800);
});

const items = computed(() => briefing.value?.watchItems ?? []);
const visibleItems = computed(() => (showAll.value ? items.value : items.value.slice(0, VISIBLE)));
const urgentCount = computed(() => items.value.filter((i) => i.severity === 'high').length);
const kind = (item) => categoryById[props.notesById[item.noteIds[0]]?.category]?.label;

const sev = {
  high: { dot: 'bg-rose-400', label: 'Urgent', text: 'text-rose-300' },
  medium: { dot: 'bg-amber-400', label: 'This shift', text: 'text-amber-300' },
  info: { dot: 'bg-sky-400', label: 'FYI', text: 'text-sky-300' },
};
</script>

<template>
  <section class="glass mb-6 overflow-hidden rounded-2xl" aria-labelledby="briefing-title">
    <!-- Header: always visible. When collapsed it still shows the one-line headline. -->
    <div class="flex items-center gap-3 px-4 py-3 sm:px-5">
      <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-400/10 text-sm text-amber-300 ring-1 ring-amber-400/20" aria-hidden="true">✦</span>
      <button
        type="button"
        class="min-w-0 flex-1 text-left"
        :aria-expanded="open"
        aria-controls="briefing-body"
        @click="open = !open"
      >
        <span class="flex items-center gap-2">
          <h2 id="briefing-title" class="text-sm font-semibold text-white">Shift briefing</h2>
          <span v-if="urgentCount" class="rounded-full bg-rose-500/15 px-2 py-px text-[11px] font-semibold text-rose-300">{{ urgentCount }} urgent</span>
          <span class="hidden text-xs text-slate-500 sm:inline">
            <template v-if="briefing">· {{ briefing.source === 'ai' ? 'AI summary' : 'Auto summary' }} · {{ timeAgo(briefing.generatedAt) }}</template>
          </span>
        </span>
        <span v-if="!open && briefing" class="mt-0.5 block truncate text-xs text-slate-400">{{ briefing.headline }}</span>
      </button>
      <button type="button" class="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-white" :disabled="loading" aria-label="Refresh briefing" title="Refresh" @click="load">
        <svg viewBox="0 0 24 24" class="size-4" :class="loading && 'animate-spin'" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v6h6M20 20v-6h-6M5.6 15a7 7 0 0 0 12.3 2M18.4 9A7 7 0 0 0 6.1 7" /></svg>
      </button>
      <button type="button" class="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-white" :aria-label="open ? 'Collapse briefing' : 'Expand briefing'" @click="open = !open">
        <svg viewBox="0 0 24 24" class="size-4 transition-transform duration-200" :class="open && 'rotate-180'" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6" /></svg>
      </button>
    </div>

    <Transition name="fade">
      <div v-if="open" id="briefing-body" class="border-t border-white/5 px-4 pb-3 pt-3 sm:px-5">
        <p v-if="error" class="py-1 text-sm text-rose-300">Couldn't build the briefing: {{ error }}</p>

        <div v-else-if="loading && !briefing" class="space-y-2 py-1" aria-hidden="true">
          <div class="h-4 w-2/3 animate-pulse rounded bg-white/10" />
          <div v-for="i in 3" :key="i" class="h-9 animate-pulse rounded-lg bg-white/5" />
        </div>

        <template v-else-if="briefing">
          <p class="mb-2 text-[15px] font-medium leading-snug text-white">{{ briefing.headline }}</p>

          <ul class="divide-y divide-white/5">
            <li v-for="(item, i) in visibleItems" :key="item.title + i">
              <button
                type="button"
                class="-mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-white/[0.04] disabled:cursor-default disabled:hover:bg-transparent"
                :disabled="!item.noteIds.length"
                @click="emit('open-note', item.noteIds[0])"
              >
                <span class="mt-[7px] size-2 shrink-0 rounded-full" :class="sev[item.severity].dot" aria-hidden="true" />
                <span class="min-w-0 flex-1">
                  <span class="block text-sm font-medium text-white">
                    <HighlightedText :text="item.title" />
                  </span>
                  <span class="mt-0.5 block text-xs leading-relaxed text-slate-400 sm:truncate">
                    <span class="font-semibold" :class="sev[item.severity].text">{{ sev[item.severity].label }}</span>
                    <template v-if="kind(item)"> · {{ kind(item) }}</template>
                    <template v-if="item.detail"> · <HighlightedText :text="item.detail" /></template>
                  </span>
                </span>
                <svg v-if="item.noteIds.length" viewBox="0 0 24 24" class="mt-1 size-4 shrink-0 text-slate-600" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m9 6 6 6-6 6" /></svg>
              </button>
            </li>
          </ul>

          <p v-if="!items.length" class="py-1 text-sm text-slate-400">Nothing needs attention right now.</p>
          <div class="mt-1 flex flex-wrap items-center gap-x-3 text-xs">
            <button v-if="items.length > VISIBLE" type="button" class="font-medium text-amber-300 hover:underline" @click="showAll = !showAll">
              {{ showAll ? 'Show less' : `Show ${items.length - VISIBLE} more` }}
            </button>
            <span v-if="briefing.fallbackReason" class="text-slate-500">AI summary unavailable, showing the automatic one.</span>
          </div>
        </template>
      </div>
    </Transition>
  </section>
</template>
