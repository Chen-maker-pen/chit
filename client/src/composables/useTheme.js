import { ref, watch } from 'vue';

const ORDER = ['system', 'light', 'dark'];
const pref = ref(localStorage.getItem('chit:theme') || 'system');
const media = window.matchMedia?.('(prefers-color-scheme: light)');

function apply() {
  const light = pref.value === 'light' || (pref.value === 'system' && Boolean(media?.matches));
  document.documentElement.classList.toggle('light', light);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f4f5f8' : '#0b0f17');
}
watch(pref, (v) => {
  localStorage.setItem('chit:theme', v);
  apply();
});
media?.addEventListener?.('change', apply);
apply();

/** Theme preference: follows the operating system until the user picks one. */
export function useTheme() {
  const cycle = () => (pref.value = ORDER[(ORDER.indexOf(pref.value) + 1) % ORDER.length]);
  return { pref, cycle };
}
