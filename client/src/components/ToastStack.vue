<script setup>
import { useToasts } from '../composables/useToasts.js';
const { toasts, dismiss } = useToasts();
const tones = {
  info: 'text-sky-300',
  success: 'text-emerald-300',
  error: 'text-rose-300',
};
const icons = { info: 'ℹ', success: '✓', error: '!' };
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4 sm:bottom-6" aria-live="polite">
    <TransitionGroup name="toast">
      <div
        v-for="t in toasts"
        :key="t.id"
        class="glass pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl px-4 py-3 text-sm shadow-2xl shadow-black/50"
        role="status"
      >
        <span class="grid size-6 shrink-0 place-items-center rounded-full bg-white/5 text-xs font-bold" :class="tones[t.tone]">{{ icons[t.tone] }}</span>
        <span class="flex-1 text-slate-200">{{ t.message }}</span>
        <button
          v-if="t.action"
          type="button"
          class="rounded-lg px-2 py-1 font-semibold text-amber-300 transition hover:bg-amber-400/10"
          @click="t.action.run(); dismiss(t.id)"
        >
          {{ t.action.label }}
        </button>
        <button type="button" class="text-slate-500 transition hover:text-slate-200" aria-label="Dismiss" @click="dismiss(t.id)">✕</button>
      </div>
    </TransitionGroup>
  </div>
</template>
