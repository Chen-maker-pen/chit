<script setup>
import { ref, onMounted, watch } from 'vue';
import { briefingApi } from '../api/client.js';
import HighlightedText from './HighlightedText.vue';
import { timeAgo } from '../lib/time.js';

const props = defineProps({
  /** Changes whenever notes change, so the briefing refreshes. */
  version: { type: [Number, String], default: 0 },
});
const emit = defineEmits(['open-note', 'ref-click']);

const briefing = ref(null);
const loading = ref(true);
const error = ref(null);
const open = ref(localStorage.getItem('chit:briefing-open') !== '0');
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
// Notes changed: refresh after a short pause so quick edits trigger one request.
watch(() => props.version, () => {
  clearTimeout(timer);
  timer = setTimeout(load, 800);
});

const sev = {
  high: { dot: 'bg-rose-400', ring: 'ring-rose-400/20 bg-rose-500/[0.06]', label: 'Urgent', text: 'text-rose-300' },
  medium: { dot: 'bg-amber-400', ring: 'ring-amber-400/20 bg-amber-400/[0.05]', label: 'This shift', text: 'text-amber-300' },
  info: { dot: 'bg-sky-400', ring: 'ring-white/10 bg-white/[0.02]', label: 'FYI', text: 'text-sky-300' },
};
</script>

<template>
  <section class="relative mb-6 overflow-hidden rounded-3xl border border-white/[0.07] bg-gradient-to-br from-ink-850/90 via-ink-900/80 to-ink-900/60 shadow-xl shadow-black/20" aria-labelledby="briefing-title">
    <div class="pointer-events-none absolute -right-24 -top-24 size-64 rounded-full bg-amber-400/10 blur-3xl" />

    <header class="relative flex flex-wrap items-center gap-3 px-5 py-4 sm:px-6">
      <span class="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-amber-300/20 to-violet-400/20 text-amber-200 ring-1 ring-white/10">✦</span>
      <div class="mr-auto">
        <h2 id="briefing-title" class="text-sm font-semibold text-white">Shift briefing</h2>
        <p class="text-xs text-slate-500">
          <template v-if="loading && !briefing">Reading the floor log…</template>
          <template v-else-if="briefing">
            <span v-if="briefing.source === 'ai'" class="text-violet-300">AI summary · Claude</span>
            <span v-else>Rule-based summary</span>
            · {{ briefing.basedOn }} {{ briefing.basedOn === 1 ? 'note' : 'notes' }} · {{ timeAgo(briefing.generatedAt) }}
          </template>
        </p>
      </div>
      <button type="button" class="btn-ghost !px-2.5 !py-1.5 text-xs" :disabled="loading" title="Refresh briefing" @click="load">
        <svg viewBox="0 0 24 24" class="size-4" :class="loading && 'animate-spin'" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v6h6M20 20v-6h-6M5.6 15a7 7 0 0 0 12.3 2M18.4 9A7 7 0 0 0 6.1 7" /></svg>
        <span class="hidden sm:inline">Refresh</span>
      </button>
      <button type="button" class="btn-ghost !px-2.5 !py-1.5 text-xs" :aria-expanded="open" aria-controls="briefing-body" @click="open = !open">
        {{ open ? 'Hide' : 'Show' }}
      </button>
    </header>

    <Transition name="fade">
      <div v-if="open" id="briefing-body" class="relative px-5 pb-5 sm:px-6">
        <p v-if="error" class="text-sm text-rose-300">Couldn't build the briefing: {{ error }}</p>

        <div v-else-if="loading && !briefing" class="space-y-2" aria-hidden="true">
          <div class="h-4 w-2/3 animate-pulse rounded bg-white/10" />
          <div class="grid gap-2 sm:grid-cols-2"><div v-for="i in 2" :key="i" class="h-16 animate-pulse rounded-xl bg-white/5" /></div>
        </div>

        <template v-else-if="briefing">
          <p class="mb-4 text-base font-medium leading-snug text-slate-100 sm:text-lg">
            <HighlightedText :text="briefing.headline" />
          </p>
          <TransitionGroup tag="ul" name="list" class="relative grid gap-2.5 sm:grid-cols-2">
            <li v-for="(item, i) in briefing.watchItems" :key="item.title + i">
              <button
                type="button"
                class="group flex h-full w-full items-start gap-3 rounded-xl p-3 text-left ring-1 ring-inset transition hover:brightness-125 disabled:cursor-default disabled:hover:brightness-100"
                :class="sev[item.severity].ring"
                :disabled="!item.noteIds.length"
                @click="emit('open-note', item.noteIds[0])"
              >
                <span class="mt-1.5 size-2 shrink-0 rounded-full" :class="[sev[item.severity].dot, item.severity === 'high' && 'animate-pulse']" />
                <span class="min-w-0">
                  <span class="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider" :class="sev[item.severity].text">{{ sev[item.severity].label }}</span>
                  <span class="block text-sm font-medium text-white"><HighlightedText :text="item.title" /></span>
                  <span class="mt-0.5 block text-xs leading-relaxed text-slate-400"><HighlightedText :text="item.detail" /></span>
                </span>
              </button>
            </li>
          </TransitionGroup>
          <p v-if="!briefing.watchItems.length" class="text-sm text-slate-400">Nothing needs attention right now.</p>
          <p v-if="briefing.fallbackReason" class="mt-3 text-xs text-slate-500">The AI summary wasn't available, so this one was built from rules.</p>
        </template>
      </div>
    </Transition>
  </section>
</template>
