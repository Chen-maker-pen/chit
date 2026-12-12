import { reactive } from 'vue';

const toasts = reactive([]);
let seq = 0;

export function useToasts() {
  function dismiss(id) {
    const i = toasts.findIndex((t) => t.id === id);
    if (i !== -1) toasts.splice(i, 1);
  }
  function push({ message, tone = 'info', action, timeout = 4500 }) {
    const id = ++seq;
    toasts.push({ id, message, tone, action });
    if (timeout) setTimeout(() => dismiss(id), timeout);
    return id;
  }
  return { toasts, push, dismiss };
}
