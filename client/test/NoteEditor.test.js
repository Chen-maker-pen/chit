import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import NoteEditor from '../src/components/NoteEditor.vue';

const mountEditor = async (props = {}) => {
  const wrapper = mount(NoteEditor, { props: { open: false, ...props }, attachTo: document.body });
  await wrapper.setProps({ open: true });
  await new Promise((r) => setTimeout(r));
  return wrapper;
};
const form = () => document.querySelector('form');

describe('NoteEditor', () => {
  it('blocks saving an empty note and shows field errors', async () => {
    const wrapper = await mountEditor();
    form().dispatchEvent(new Event('submit'));
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted('save')).toBeUndefined();
    expect(document.body.textContent).toContain('Give the note a title');
    expect(document.body.textContent).toContain('Write something in the note');
    wrapper.unmount();
  });

  it('emits trimmed values on save', async () => {
    const wrapper = await mountEditor();
    const title = document.querySelector('#note-title');
    const content = document.querySelector('#note-content');
    title.value = '  Dock 3  ';
    title.dispatchEvent(new Event('input'));
    content.value = ' Bent plate ';
    content.dispatchEvent(new Event('input'));
    form().dispatchEvent(new Event('submit'));
    expect(wrapper.emitted('save')[0][0]).toEqual({
      title: 'Dock 3',
      content: 'Bent plate',
      category: 'handover',
      priority: 'normal',
      pinned: false,
    });
    wrapper.unmount();
  });

  it('reports unsaved changes when closing an edited note', async () => {
    const note = { id: 1, title: 'A', content: 'B', category: 'sop', priority: 'low', pinned: false, createdAt: new Date().toISOString() };
    const wrapper = await mountEditor({ note });
    expect(document.querySelector('#note-title').value).toBe('A');
    const title = document.querySelector('#note-title');
    title.value = 'A2';
    title.dispatchEvent(new Event('input'));
    await wrapper.vm.$nextTick();
    document.querySelector('[aria-label="Close"]').click();
    expect(wrapper.emitted('close')[0]).toEqual([true]);
    wrapper.unmount();
  });
});
