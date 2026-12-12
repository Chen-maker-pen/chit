import { ref, reactive, watch, computed } from 'vue';
import { notesApi } from '../api/client.js';
import { aggregateReferences } from '../lib/references.js';

/**
 * All note state and CRUD in one place. Filters live on the server
 * (search, category, sort), so the list always reflects the database.
 */
export function useNotes() {
  const notes = ref([]);
  const total = ref(0);
  const stats = ref({ total: 0, byCategory: {}, highPriority: 0 });
  const loading = ref(true);
  const error = ref(null);
  const filters = reactive({ q: '', category: '', sort: 'updated' });

  let controller;
  let debounce;

  async function load() {
    controller?.abort();
    controller = new AbortController();
    error.value = null;
    try {
      const [list, s] = await Promise.all([
        notesApi.list({ ...filters }, controller.signal),
        notesApi.stats(),
      ]);
      notes.value = list.data;
      total.value = list.total;
      stats.value = s;
    } catch (err) {
      if (err.name !== 'AbortError') error.value = err;
    } finally {
      loading.value = false;
    }
  }

  // Search is debounced; category and sort reload immediately.
  watch(() => filters.q, () => {
    clearTimeout(debounce);
    debounce = setTimeout(load, 250);
  });
  watch(() => [filters.category, filters.sort], load);

  const refreshStats = async () => {
    stats.value = await notesApi.stats().catch(() => stats.value);
  };

  async function create(input) {
    const note = await notesApi.create(input);
    await load();
    return note;
  }

  async function update(id, input) {
    const note = await notesApi.update(id, input);
    await load();
    return note;
  }

  /** Optimistic pin toggle: flip immediately, roll back on failure. */
  async function togglePin(note) {
    const target = notes.value.find((n) => n.id === note.id);
    const next = !note.pinned;
    if (target) target.pinned = next;
    try {
      await notesApi.patch(note.id, { pinned: next });
      await load();
    } catch (err) {
      if (target) target.pinned = !next;
      throw err;
    }
  }

  /** Delete and return the removed note so the caller can offer Undo. */
  async function remove(note) {
    await notesApi.remove(note.id);
    notes.value = notes.value.filter((n) => n.id !== note.id);
    total.value -= 1;
    refreshStats();
    return note;
  }

  async function restore(note) {
    const { title, content, category, priority, pinned } = note;
    return create({ title, content, category, priority, pinned });
  }

  const references = computed(() => aggregateReferences(notes.value));

  return { notes, total, stats, loading, error, filters, references, load, create, update, togglePin, remove, restore };
}
