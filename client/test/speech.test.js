import { describe, it, expect } from 'vitest';
import { defineComponent, h } from 'vue';
import { mount } from '@vue/test-utils';
import { useSpeech, appendPhrase } from '../src/composables/useSpeech.js';

describe('appendPhrase', () => {
  it('capitalises and joins phrases into sentences', () => {
    expect(appendPhrase('', 'forklift seven is down')).toBe('Forklift seven is down');
    expect(appendPhrase('Forklift seven is down', 'use bay four')).toBe('Forklift seven is down. Use bay four');
    expect(appendPhrase('Done.', 'next')).toBe('Done. Next');
    expect(appendPhrase('Line\n', 'next')).toBe('Line\nNext');
  });
});

class FakeRecognition {
  static last;
  constructor() { FakeRecognition.last = this; }
  start() { this.started = true; }
  stop() { this.onend?.(); }
  abort() {}
}

const withSpeech = (win, onFinal) => {
  let api;
  const C = defineComponent({ setup() { api = useSpeech({ onFinal, getWindow: () => win }); return () => h('div'); } });
  const wrapper = mount(C);
  return { api, wrapper };
};

describe('useSpeech', () => {
  it('reports unsupported browsers', () => {
    const { api } = withSpeech({});
    expect(api.supported).toBe(false);
  });

  it('streams interim words and hands over final phrases', () => {
    const finals = [];
    const { api } = withSpeech({ webkitSpeechRecognition: FakeRecognition }, (t) => finals.push(t));
    api.start('my-MM');
    const rec = FakeRecognition.last;
    expect(rec.lang).toBe('my-MM');
    expect(api.listening.value).toBe(true);
    rec.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'bin A ' }], { isFinal: false })] });
    expect(api.interim.value).toBe('bin A ');
    rec.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: ' bin A blocked ' }], { isFinal: true })] });
    expect(finals).toEqual(['bin A blocked']);
    api.stop();
    expect(api.listening.value).toBe(false);
  });

  it('explains a blocked microphone', () => {
    const { api } = withSpeech({ SpeechRecognition: FakeRecognition });
    api.start();
    FakeRecognition.last.onerror({ error: 'not-allowed' });
    expect(api.error.value).toMatch(/Microphone access was blocked/);
  });
});
