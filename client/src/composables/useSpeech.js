import { ref, onBeforeUnmount } from 'vue';

/** Languages offered for dictation (Chrome/Edge/Safari speech recognition). */
export const SPEECH_LANGS = [
  { id: 'en-US', label: 'English' },
  { id: 'ms-MY', label: 'Bahasa Melayu' },
  { id: 'zh-CN', label: '中文' },
  { id: 'my-MM', label: 'မြန်မာ' },
];

/**
 * Thin wrapper around the browser's free Web Speech API.
 * onFinal(text) receives each finished phrase; `interim` holds the live, unfinished words.
 */
export function useSpeech({ onFinal, getWindow = () => window } = {}) {
  const w = getWindow();
  const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
  const supported = Boolean(Recognition);
  const listening = ref(false);
  const interim = ref('');
  const error = ref('');
  let rec = null;

  function start(lang = 'en-US') {
    if (!supported || listening.value) return;
    error.value = '';
    rec = new Recognition();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (event) => {
      let live = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript;
        if (result.isFinal) onFinal?.(text.trim());
        else live += text;
      }
      interim.value = live;
    };
    rec.onerror = (event) => {
      error.value =
        event.error === 'not-allowed' || event.error === 'service-not-allowed'
          ? 'Microphone access was blocked. Allow it in the browser address bar and try again.'
          : event.error === 'no-speech'
            ? "Didn't catch anything. Try speaking a little closer to the mic."
            : event.error === 'language-not-supported'
              ? 'This browser cannot transcribe that language. Try English.'
              : `Voice input stopped (${event.error}).`;
    };
    rec.onend = () => {
      listening.value = false;
      interim.value = '';
    };
    rec.start();
    listening.value = true;
  }

  function stop() {
    rec?.stop();
  }

  onBeforeUnmount(() => rec?.abort());
  return { supported, listening, interim, error, start, stop };
}

/** Joins dictated phrases into readable text: capitalised, with a full stop between phrases. */
export function appendPhrase(existing, phrase) {
  if (!phrase) return existing;
  const sentence = phrase.charAt(0).toUpperCase() + phrase.slice(1);
  const base = existing.replace(/[ \t]+$/, '');
  if (!base) return sentence;
  const sep = /[.!?:]$/.test(base) ? ' ' : base.endsWith('\n') ? '' : '. ';
  return base + sep + sentence;
}
