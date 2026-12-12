<script setup>
import { computed } from 'vue';
import { tokenize, refStyle } from '../lib/references.js';

const props = defineProps({ text: { type: String, default: '' }, interactive: Boolean });
const emit = defineEmits(['ref-click']);
const tokens = computed(() => tokenize(props.text));
</script>

<template>
  <template v-for="(t, i) in tokens" :key="i">
    <component
      :is="interactive ? 'button' : 'span'"
      v-if="t.ref"
      :type="interactive ? 'button' : undefined"
      class="mx-px rounded-md px-1 py-px font-mono text-[0.85em] ring-1 ring-inset transition"
      :class="[refStyle[t.ref], interactive && 'hover:brightness-125 cursor-pointer']"
      :title="interactive ? `Show all notes mentioning ${t.text}` : undefined"
      @click.stop="interactive && emit('ref-click', t.text)"
      >{{ t.text }}</component
    ><template v-else>{{ t.text }}</template>
  </template>
</template>
