<script setup>
import { ref, watch, nextTick } from 'vue';

const props = defineProps({
  open: Boolean,
  title: { type: String, required: true },
  message: { type: String, default: '' },
  confirmLabel: { type: String, default: 'Confirm' },
  busy: Boolean,
});
const emit = defineEmits(['confirm', 'cancel']);
const cancelBtn = ref(null);

// Focus "Cancel" first: the safe choice for a destructive action.
watch(() => props.open, async (open) => {
  if (open) {
    await nextTick();
    cancelBtn.value?.focus();
  }
});
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-4 backdrop-blur-sm" @click.self="emit('cancel')">
        <Transition name="pop" appear>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-desc"
            class="glass w-full max-w-sm rounded-2xl p-6 shadow-2xl shadow-black/50"
            @keydown.esc.stop="emit('cancel')"
          >
            <div class="mb-4 grid size-11 place-items-center rounded-xl bg-rose-500/15 text-rose-300">
              <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
              </svg>
            </div>
            <h2 id="confirm-title" class="text-lg font-semibold text-white">{{ title }}</h2>
            <p id="confirm-desc" class="mt-1.5 text-sm leading-relaxed text-slate-400"><slot>{{ message }}</slot></p>
            <div class="mt-6 flex justify-end gap-2">
              <button ref="cancelBtn" type="button" class="btn-ghost" @click="emit('cancel')">Cancel</button>
              <button type="button" class="btn-danger" :disabled="busy" @click="emit('confirm')">
                <span v-if="busy" class="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                {{ confirmLabel }}
              </button>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
