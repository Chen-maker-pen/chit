<script setup>
import { reactive, ref, computed, watch, nextTick } from 'vue';
import { CATEGORIES, PRIORITIES, LIMITS } from '../lib/meta.js';
import { extractReferences, refStyle } from '../lib/references.js';
import { fullDate } from '../lib/time.js';
import { useSpeech, appendPhrase, SPEECH_LANGS } from '../composables/useSpeech.js';

const props = defineProps({
  open: Boolean,
  note: { type: Object, default: null }, // null = creating a new note
  saving: Boolean,
  serverErrors: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['save', 'close', 'delete']);

const blank = () => ({ title: '', content: '', category: 'handover', priority: 'normal', pinned: false });
const form = reactive(blank());
const initial = ref(JSON.stringify(form));
const touched = reactive({ title: false, content: false });
const submitted = ref(false);
const titleInput = ref(null);

// ---- Voice dictation (browser speech recognition, free, no server) ----
const speechLang = ref(localStorage.getItem('chit:speech-lang') || 'en-US');
watch(speechLang, (v) => localStorage.setItem('chit:speech-lang', v));
const speech = useSpeech({
  onFinal(text) {
    form.content = appendPhrase(form.content, text);
    // A brand-new note dictated hands-free gets a title from its first words.
    if (!form.title.trim()) form.title = text.split(/\s+/).slice(0, 8).join(' ').replace(/^./, (c) => c.toUpperCase());
  },
});
function toggleVoice() {
  if (speech.listening.value) speech.stop();
  else speech.start(speechLang.value);
}

watch(
  () => props.open,
  async (open) => {
    if (!open) {
      speech.stop();
      return;
    }
    const { title, content, category, priority, pinned } = props.note ?? blank();
    Object.assign(form, { title, content, category, priority, pinned });
    initial.value = JSON.stringify(form);
    touched.title = touched.content = submitted.value = false;
    await nextTick();
    titleInput.value?.focus();
  },
);

const isEdit = computed(() => Boolean(props.note));
const dirty = computed(() => JSON.stringify(form) !== initial.value);

// Client-side rules mirror the API's zod schema; the server stays the source of truth.
const clientErrors = computed(() => {
  const e = {};
  if (!form.title.trim()) e.title = 'Give the note a title';
  else if (form.title.trim().length > LIMITS.title) e.title = `Keep the title under ${LIMITS.title} characters`;
  if (!form.content.trim()) e.content = 'Write something in the note';
  else if (form.content.length > LIMITS.content) e.content = `Content is limited to ${LIMITS.content.toLocaleString()} characters`;
  return e;
});
const errorFor = (field) =>
  (touched[field] || submitted.value) && (clientErrors.value[field] || props.serverErrors[field]);

const refs = computed(() => extractReferences(`${form.title}\n${form.content}`));

function submit() {
  speech.stop();
  submitted.value = true;
  if (Object.keys(clientErrors.value).length) {
    (clientErrors.value.title ? titleInput : null)?.value?.focus();
    return;
  }
  emit('save', { ...form, title: form.title.trim(), content: form.content.trim() });
}

function onKeydown(e) {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault();
    submit();
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-6"
        @click.self="emit('close', dirty)"
      >
        <Transition name="pop" appear>
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="editor-title"
            novalidate
            class="glass flex max-h-[94dvh] w-full max-w-2xl flex-col rounded-t-3xl shadow-2xl shadow-black/60 sm:rounded-3xl"
            @submit.prevent="submit"
            @keydown="onKeydown"
            @keydown.esc.stop="emit('close', dirty)"
          >
            <header class="flex items-center gap-3 border-b border-white/5 px-5 py-4 sm:px-6">
              <h2 id="editor-title" class="text-sm font-semibold uppercase tracking-wider text-slate-400">
                {{ isEdit ? 'Edit note' : 'New note' }}
              </h2>
              <span v-if="isEdit && dirty" class="rounded-full bg-amber-400/10 px-2 py-0.5 text-xs text-amber-300">Unsaved</span>
              <button type="button" class="ml-auto rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white" aria-label="Close" @click="emit('close', dirty)">
                <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </header>

            <div class="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
              <!-- Title -->
              <div>
                <div class="mb-1.5 flex items-baseline justify-between">
                  <label for="note-title" class="text-sm font-medium text-slate-300">Title</label>
                  <span class="text-xs tabular-nums" :class="form.title.length > LIMITS.title ? 'text-rose-400' : 'text-slate-500'">
                    {{ form.title.length }}/{{ LIMITS.title }}
                  </span>
                </div>
                <input
                  id="note-title"
                  ref="titleInput"
                  v-model="form.title"
                  class="field text-base font-medium"
                  :class="errorFor('title') && 'field-error'"
                  placeholder="e.g. Night shift handover: Zone A"
                  autocomplete="off"
                  :aria-invalid="Boolean(errorFor('title'))"
                  aria-describedby="title-error"
                  @blur="touched.title ||= form.title.length > 0"
                />
                <Transition name="fade">
                  <p v-if="errorFor('title')" id="title-error" class="mt-1.5 text-xs text-rose-400">{{ errorFor('title') }}</p>
                </Transition>
              </div>

              <!-- Category -->
              <fieldset>
                <legend class="mb-1.5 text-sm font-medium text-slate-300">Type</legend>
                <div class="flex flex-wrap gap-2">
                  <label
                    v-for="c in CATEGORIES"
                    :key="c.id"
                    class="cursor-pointer select-none rounded-xl px-3 py-1.5 text-sm ring-1 ring-inset transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-amber-400"
                    :class="form.category === c.id ? c.chip + ' ring-2' : 'text-slate-400 ring-white/10 hover:bg-white/5 hover:text-slate-200'"
                  >
                    <input v-model="form.category" type="radio" name="category" :value="c.id" class="sr-only" />
                    <span aria-hidden="true" class="mr-1">{{ c.icon }}</span>{{ c.label }}
                  </label>
                </div>
              </fieldset>

              <!-- Content -->
              <div>
                <div class="mb-1.5 flex flex-wrap items-center gap-2">
                  <label for="note-content" class="mr-auto text-sm font-medium text-slate-300">Content</label>
                  <template v-if="speech.supported">
                    <select v-model="speechLang" class="rounded-lg border border-white/10 bg-ink-900 px-2 py-1 text-xs text-slate-300 focus:border-amber-400/60 focus:outline-none" aria-label="Dictation language" :disabled="speech.listening.value">
                      <option v-for="l in SPEECH_LANGS" :key="l.id" :value="l.id">{{ l.label }}</option>
                    </select>
                    <button
                      type="button"
                      class="relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition"
                      :class="speech.listening.value ? 'bg-rose-500/20 text-rose-200 ring-rose-400/40' : 'text-slate-300 ring-white/10 hover:bg-white/5 hover:text-white'"
                      :aria-pressed="speech.listening.value"
                      @click="toggleVoice"
                    >
                      <span v-if="speech.listening.value" class="absolute -left-0.5 -top-0.5 size-2 animate-ping rounded-full bg-rose-400" />
                      <svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="3" width="6" height="11" rx="3" /><path stroke-linecap="round" d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
                      {{ speech.listening.value ? 'Stop' : 'Dictate' }}
                    </button>
                  </template>
                  <span v-else class="text-xs text-slate-500" title="Voice input uses the browser's built-in speech recognition">Voice input: use Chrome, Edge or Safari</span>
                  <span class="text-xs tabular-nums" :class="form.content.length > LIMITS.content ? 'text-rose-400' : 'text-slate-500'">
                    {{ form.content.length.toLocaleString() }}/{{ LIMITS.content.toLocaleString() }}
                  </span>
                </div>
                <textarea
                  id="note-content"
                  v-model="form.content"
                  rows="8"
                  class="field min-h-44 resize-y leading-relaxed"
                  :class="errorFor('content') && 'field-error'"
                  placeholder="What happened, what's pending, what the next shift needs to know. Mention orders (SO-10293), SKUs (SKU-PAL-4410) or bins (A-03-2) and Chit links them automatically."
                  :aria-invalid="Boolean(errorFor('content'))"
                  aria-describedby="content-error"
                  @blur="touched.content ||= form.content.length > 0"
                />
                <Transition name="fade">
                  <p v-if="speech.listening.value" class="mt-1.5 flex items-center gap-2 text-xs text-rose-200" aria-live="polite">
                    <span class="flex h-3 items-end gap-0.5" aria-hidden="true">
                      <span v-for="i in 4" :key="i" class="w-0.5 animate-pulse rounded-full bg-rose-300" :style="{ height: `${4 + ((i * 5) % 9)}px`, animationDelay: `${i * 120}ms` }" />
                    </span>
                    <span class="truncate">{{ speech.interim.value || 'Listening… speak your note' }}</span>
                  </p>
                </Transition>
                <p v-if="speech.error.value" class="mt-1.5 text-xs text-amber-300">{{ speech.error.value }}</p>
                <Transition name="fade">
                  <p v-if="errorFor('content')" id="content-error" class="mt-1.5 text-xs text-rose-400">{{ errorFor('content') }}</p>
                </Transition>
              </div>

              <!-- Detected references -->
              <Transition name="fade">
                <div v-if="refs.length" class="rounded-xl border border-white/5 bg-white/[0.02] p-3">
                  <p class="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
                    <span class="text-amber-300">✦</span> Linked records detected
                  </p>
                  <TransitionGroup tag="div" name="list" class="relative flex flex-wrap gap-1.5">
                    <span v-for="r in refs" :key="r.value" class="rounded-md px-2 py-0.5 font-mono text-xs ring-1 ring-inset" :class="refStyle[r.type]">{{ r.value }}</span>
                  </TransitionGroup>
                </div>
              </Transition>

              <!-- Priority + pin -->
              <div class="flex flex-wrap items-center gap-4">
                <fieldset class="flex items-center gap-2">
                  <legend class="sr-only">Priority</legend>
                  <span class="text-sm font-medium text-slate-300">Priority</span>
                  <div class="flex rounded-xl bg-ink-950/60 p-1 ring-1 ring-white/10">
                    <label
                      v-for="p in PRIORITIES"
                      :key="p.id"
                      class="cursor-pointer rounded-lg px-3 py-1 text-sm transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-amber-400"
                      :class="form.priority === p.id ? (p.id === 'high' ? 'bg-rose-500/20 text-rose-200' : 'bg-white/10 text-white') : 'text-slate-400 hover:text-slate-200'"
                    >
                      <input v-model="form.priority" type="radio" name="priority" :value="p.id" class="sr-only" />{{ p.label }}
                    </label>
                  </div>
                </fieldset>
                <label class="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
                  <input v-model="form.pinned" type="checkbox" class="peer sr-only" />
                  <span class="relative h-5 w-9 rounded-full bg-white/10 transition peer-checked:bg-amber-400 peer-focus-visible:outline-2 peer-focus-visible:outline-amber-400
                    after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-[#fff] after:transition peer-checked:after:translate-x-4" />
                  Pin to top
                </label>
              </div>

              <p v-if="serverErrors._form" class="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{{ serverErrors._form }}</p>
            </div>

            <footer class="flex flex-wrap items-center gap-3 border-t border-white/5 px-5 py-4 sm:px-6">
              <button v-if="isEdit" type="button" class="btn-ghost -ml-2 text-rose-300 hover:bg-rose-500/10 hover:text-rose-200" @click="emit('delete', note)">
                Delete
              </button>
              <span v-if="isEdit" class="hidden text-xs text-slate-500 md:inline">Created {{ fullDate(note.createdAt) }}</span>
              <span class="ml-auto hidden items-center gap-1 text-xs text-slate-500 sm:flex"><kbd class="kbd">Ctrl</kbd>+<kbd class="kbd">Enter</kbd> to save</span>
              <button type="button" class="btn-ghost" @click="emit('close', dirty)">Cancel</button>
              <button type="submit" class="btn-primary min-w-28" :disabled="saving">
                <span v-if="saving" class="size-4 animate-spin rounded-full border-2 border-onaccent/30 border-t-onaccent" />
                {{ saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create note' }}
              </button>
            </footer>
          </form>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
