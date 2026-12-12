<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue';
import NoteCard from './components/NoteCard.vue';
import NoteEditor from './components/NoteEditor.vue';
import ConfirmDialog from './components/ConfirmDialog.vue';
import ToastStack from './components/ToastStack.vue';
import SkeletonCard from './components/SkeletonCard.vue';
import ShiftBriefing from './components/ShiftBriefing.vue';
import { useNotes } from './composables/useNotes.js';
import { useToasts } from './composables/useToasts.js';
import { useTheme } from './composables/useTheme.js';
import { CATEGORIES, SORTS, categoryById } from './lib/meta.js';
import { refStyle } from './lib/references.js';
import { notesApi } from './api/client.js';

const { notes, total, stats, loading, error, filters, references, load, create, update, togglePin, remove, restore } = useNotes();
const { push } = useToasts();
const { pref: themePref, cycle: cycleTheme } = useTheme();
const themeLabel = { system: 'Theme: follow system', light: 'Theme: light', dark: 'Theme: dark' };

const searchInput = ref(null);
// Bumped after every create / update / delete / pin so the briefing refreshes.
const notesVersion = ref(0);
const bump = () => notesVersion.value++;

async function openNoteById(id) {
  const note = notes.value.find((n) => n.id === id);
  if (note) return openEditor(note);
  try {
    openEditor(await notesApi.get(id));
  } catch {
    push({ message: 'That note no longer exists.', tone: 'error' });
  }
}

// ---- Editor state ----
const editor = reactive({ open: false, note: null, saving: false, errors: {} });
const openEditor = (note = null) => Object.assign(editor, { open: true, note, saving: false, errors: {} });
const closeEditor = () => (editor.open = false);

async function save(input) {
  editor.saving = true;
  editor.errors = {};
  try {
    if (editor.note) {
      await update(editor.note.id, input);
      push({ message: 'Changes saved', tone: 'success' });
      bump();
    } else {
      await create(input);
      push({ message: 'Note created', tone: 'success' });
      bump();
    }
    closeEditor();
  } catch (err) {
    if (err.status === 404) {
      closeEditor();
      push({ message: 'This note was deleted elsewhere.', tone: 'error' });
      load();
    } else {
      editor.errors = Object.keys(err.details ?? {}).length ? err.details : { _form: err.message };
    }
  } finally {
    editor.saving = false;
  }
}

// ---- Discard unsaved changes ----
const discardOpen = ref(false);
function requestCloseEditor(dirty) {
  if (dirty) discardOpen.value = true;
  else closeEditor();
}
function discard() {
  discardOpen.value = false;
  closeEditor();
}

// ---- Delete with confirmation + undo ----
const confirm = reactive({ open: false, note: null, busy: false });
const askDelete = (note) => Object.assign(confirm, { open: true, note, busy: false });

async function confirmDelete() {
  confirm.busy = true;
  try {
    const removed = await remove(confirm.note);
    bump();
    if (editor.note?.id === removed.id) closeEditor();
    push({
      message: `Deleted “${removed.title}”`,
      tone: 'info',
      timeout: 7000,
      action: {
        label: 'Undo',
        run: async () => {
          try {
            await restore(removed);
            bump();
            push({ message: 'Note restored', tone: 'success' });
          } catch (err) {
            push({ message: err.message, tone: 'error' });
          }
        },
      },
    });
  } catch (err) {
    push({ message: err.status === 404 ? 'That note was already deleted.' : err.message, tone: 'error' });
    load();
  } finally {
    confirm.open = false;
    confirm.busy = false;
  }
}

async function pin(note) {
  try {
    await togglePin(note);
    bump();
  } catch (err) {
    push({ message: err.message, tone: 'error' });
  }
}

const notesById = computed(() => Object.fromEntries(notes.value.map((n) => [n.id, n])));

// ---- Filters ----
const hasFilters = computed(() => Boolean(filters.q || filters.category));
const clearFilters = () => Object.assign(filters, { q: '', category: '' });
const searchRef = (value) => {
  filters.q = value;
  filters.category = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
const greeting = computed(() => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
});

// ---- Keyboard shortcuts: "/" search, "n" new note ----
function onKey(e) {
  const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  if (typing || editor.open || confirm.open || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/') {
    e.preventDefault();
    searchInput.value?.focus();
  } else if (e.key.toLowerCase() === 'n') {
    e.preventDefault();
    openEditor();
  }
}
onMounted(() => {
  load();
  window.addEventListener('keydown', onKey);
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <div class="min-h-full">
    <!-- Header -->
    <header class="sticky top-0 z-40 border-b border-white/5 bg-ink-950/75 backdrop-blur-xl">
      <div class="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-4 sm:px-6">
        <a href="/" class="flex shrink-0 items-center gap-2.5" aria-label="Chit home">
          <span class="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 shadow-lg shadow-amber-500/25">
            <svg viewBox="0 0 24 24" class="size-5 text-onaccent" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M7 4h7l4 4v11a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM9 12h6M9 16h4" /></svg>
          </span>
          <span class="hidden leading-tight sm:block">
            <span class="block text-base font-bold tracking-tight text-white">Chit</span>
            <span class="block text-[11px] text-slate-500">Floor notes &amp; shift handover</span>
          </span>
        </a>

        <div class="relative mx-auto w-full max-w-lg">
          <svg viewBox="0 0 24 24" class="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-500" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7" /><path stroke-linecap="round" d="m20 20-3.5-3.5" /></svg>
          <input
            ref="searchInput"
            v-model="filters.q"
            type="search"
            class="field rounded-full !py-2 pl-10 pr-12"
            placeholder="Search notes, orders, SKUs, bins…"
            aria-label="Search notes"
            @keydown.esc="filters.q = ''; $event.target.blur()"
          />
          <kbd class="kbd pointer-events-none absolute right-3.5 top-1/2 hidden -translate-y-1/2 sm:block">/</kbd>
        </div>

        <button
          type="button"
          class="grid size-9 shrink-0 place-items-center rounded-xl text-slate-400 ring-1 ring-white/10 transition hover:bg-white/5 hover:text-white"
          :title="themeLabel[themePref] + ' (click to change)'"
          :aria-label="themeLabel[themePref]"
          @click="cycleTheme"
        >
          <svg v-if="themePref === 'light'" viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4" /><path stroke-linecap="round" d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
          <svg v-else-if="themePref === 'dark'" viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linejoin="round" d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>
          <svg v-else viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="12" rx="2" /><path stroke-linecap="round" d="M8 20h8M12 16v4" /></svg>
        </button>

        <button type="button" class="btn-primary hidden shrink-0 sm:inline-flex" @click="openEditor()">
          <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" d="M12 5v14M5 12h14" /></svg>
          New note
          <kbd class="rounded bg-onaccent/15 px-1.5 font-mono text-[10px]">N</kbd>
        </button>
      </div>
    </header>

    <div class="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[250px_1fr] lg:gap-8 lg:py-8">
      <!-- Sidebar -->
      <aside class="min-w-0 space-y-6 lg:sticky lg:top-24 lg:self-start">
        <div class="grid grid-cols-2 gap-3">
          <div class="glass rounded-2xl p-4">
            <p class="text-xs text-slate-500">Total notes</p>
            <p class="mt-1 text-2xl font-bold tabular-nums text-white">{{ stats.total }}</p>
          </div>
          <div class="glass rounded-2xl p-4">
            <p class="text-xs text-slate-500">High priority</p>
            <p class="mt-1 text-2xl font-bold tabular-nums" :class="stats.highPriority ? 'text-rose-300' : 'text-white'">{{ stats.highPriority }}</p>
          </div>
        </div>

        <nav aria-label="Filter by type">
          <p class="mb-2 hidden px-3 text-xs font-semibold uppercase tracking-wider text-slate-500 lg:block">Types</p>
          <ul class="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:px-0">
            <li>
              <button
                type="button"
                class="flex w-full items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm transition max-lg:ring-1 max-lg:ring-white/10"
                :class="!filters.category ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'"
                :aria-pressed="!filters.category"
                @click="filters.category = ''"
              >
                <span class="size-2 rounded-full bg-gradient-to-br from-amber-300 to-sky-400" />All notes
                <span class="ml-auto pl-2 text-xs tabular-nums text-slate-500">{{ stats.total }}</span>
              </button>
            </li>
            <li v-for="c in CATEGORIES" :key="c.id">
              <button
                type="button"
                class="flex w-full items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm transition max-lg:ring-1 max-lg:ring-white/10"
                :class="filters.category === c.id ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'"
                :aria-pressed="filters.category === c.id"
                @click="filters.category = filters.category === c.id ? '' : c.id"
              >
                <span class="size-2 rounded-full" :class="c.dot" />{{ c.label }}
                <span class="ml-auto pl-2 text-xs tabular-nums text-slate-500">{{ stats.byCategory[c.id] ?? 0 }}</span>
              </button>
            </li>
          </ul>
        </nav>

        <section v-if="references.length" class="hidden lg:block">
          <p class="mb-1 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Linked records</p>
          <p class="mb-3 px-3 text-xs text-slate-600">Detected in the notes you're viewing</p>
          <TransitionGroup tag="div" name="list" class="relative flex flex-wrap gap-1.5 px-3">
            <button
              v-for="r in references"
              :key="r.value"
              type="button"
              class="rounded-md px-2 py-0.5 font-mono text-xs ring-1 ring-inset transition hover:brightness-125"
              :class="refStyle[r.type]"
              :title="`${r.count} note${r.count > 1 ? 's' : ''} mention ${r.value}`"
              @click="searchRef(r.value)"
            >
              {{ r.value }}<span v-if="r.count > 1" class="ml-1 opacity-60">×{{ r.count }}</span>
            </button>
          </TransitionGroup>
        </section>
      </aside>

      <!-- Main -->
      <main class="min-w-0">
        <div class="mb-5 flex flex-wrap items-end gap-3">
          <div class="mr-auto">
            <h1 class="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {{ filters.category ? categoryById[filters.category].label : greeting }}
            </h1>
            <p class="mt-1 text-sm text-slate-400" aria-live="polite">
              <template v-if="loading">Loading notes…</template>
              <template v-else-if="hasFilters">
                {{ total }} {{ total === 1 ? 'note matches' : 'notes match' }}
                <template v-if="filters.q"> “<span class="text-slate-200">{{ filters.q }}</span>”</template>
                <button type="button" class="ml-2 text-amber-300 underline-offset-4 hover:underline" @click="clearFilters">Clear filters</button>
              </template>
              <template v-else>{{ total }} {{ total === 1 ? 'note' : 'notes' }} on the floor log</template>
            </p>
          </div>
          <label class="flex items-center gap-2 text-sm text-slate-400">
            <span class="hidden sm:inline">Sort</span>
            <select v-model="filters.sort" class="field !w-auto !py-1.5 pr-8" aria-label="Sort notes">
              <option v-for="s in SORTS" :key="s.id" :value="s.id">{{ s.label }}</option>
            </select>
          </label>
        </div>

        <ShiftBriefing v-if="!hasFilters" :version="notesVersion" :notes-by-id="notesById" @open-note="openNoteById" />

        <!-- Error -->
        <div v-if="error" class="glass rounded-2xl p-10 text-center">
          <p class="text-lg font-semibold text-white">Couldn't load notes</p>
          <p class="mt-1 text-sm text-slate-400">{{ error.message }}</p>
          <button type="button" class="btn-primary mt-5" @click="load">Try again</button>
        </div>

        <!-- Loading -->
        <div v-else-if="loading" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <SkeletonCard v-for="i in 6" :key="i" />
        </div>

        <!-- Empty -->
        <div v-else-if="!notes.length" class="glass animate-rise rounded-3xl px-6 py-16 text-center">
          <div class="mx-auto mb-5 grid size-16 place-items-center rounded-2xl bg-amber-400/10 text-3xl">{{ hasFilters ? '🔍' : '📋' }}</div>
          <template v-if="hasFilters">
            <p class="text-lg font-semibold text-white">No notes match</p>
            <p class="mt-1 text-sm text-slate-400">Try another search term or clear the filters.</p>
            <button type="button" class="btn-ghost mt-5 ring-1 ring-white/10" @click="clearFilters">Clear filters</button>
          </template>
          <template v-else>
            <p class="text-lg font-semibold text-white">The floor log is empty</p>
            <p class="mx-auto mt-1 max-w-sm text-sm text-slate-400">Write the first handover, incident or stock note so the next shift knows what's going on.</p>
            <button type="button" class="btn-primary mt-5" @click="openEditor()">Write the first note</button>
          </template>
        </div>

        <!-- Notes -->
        <TransitionGroup v-else tag="div" name="list" class="relative grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <NoteCard
            v-for="note in notes"
            :key="note.id"
            :note="note"
            @open="openEditor"
            @delete="askDelete"
            @pin="pin"
            @ref-click="searchRef"
          />
        </TransitionGroup>
      </main>
    </div>

    <!-- Mobile floating action button -->
    <button
      type="button"
      class="btn-primary fixed bottom-5 right-5 z-30 size-14 rounded-2xl !p-0 shadow-2xl sm:hidden"
      aria-label="New note"
      @click="openEditor()"
    >
      <svg viewBox="0 0 24 24" class="size-6" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" d="M12 5v14M5 12h14" /></svg>
    </button>

    <footer class="mx-auto max-w-7xl px-6 pb-10 pt-4 text-center text-xs text-slate-600">
      Built with Vue 3, Express and SQLite. <span class="hidden sm:inline">Press <kbd class="kbd">N</kbd> for a new note, <kbd class="kbd">/</kbd> to search.</span>
    </footer>

    <NoteEditor
      :open="editor.open"
      :note="editor.note"
      :saving="editor.saving"
      :server-errors="editor.errors"
      @save="save"
      @close="requestCloseEditor"
      @delete="askDelete"
    />

    <ConfirmDialog
      :open="confirm.open"
      title="Delete this note?"
      confirm-label="Delete note"
      :busy="confirm.busy"
      @confirm="confirmDelete"
      @cancel="confirm.open = false"
    >
      “<span class="text-slate-200">{{ confirm.note?.title }}</span>” will be removed from the floor log. You can undo right after.
    </ConfirmDialog>

    <ConfirmDialog
      :open="discardOpen"
      title="Discard unsaved changes?"
      message="Your edits to this note haven't been saved."
      confirm-label="Discard"
      @confirm="discard"
      @cancel="discardOpen = false"
    />

    <ToastStack />
  </div>
</template>
