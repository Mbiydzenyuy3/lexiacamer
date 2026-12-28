import { describe, it, expect, vi, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { SPEC, PROPOSED } from './spec';

vi.mock('../src/lib/supabase', () => import('../.storybook/fake-supabase.js'));
const files = import.meta.glob('./*.stories.jsx', { eager: true });
const byTitle = Object.fromEntries(Object.values(files).map((m) => [m.default.title, m]));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root;
afterEach(() => act(() => root.unmount()));

/** The screen as its first story shows it, in English. */
async function buttonsOn(mod) {
  const story = Object.entries(mod).find(([name]) => name !== 'default')[1];
  const Component = mod.default.component;
  const el = document.createElement('div');
  root = createRoot(el);
  await act(async () => {
    root.render(story.render ? story.render(story.args, { globals: { lang: 'en' } }) : <Component {...story.args} />);
  });
  return [...el.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || b.textContent).trim());
}

describe.each(Object.values(SPEC))('$title', (spec) => {
  it('has a story, and every button is in the agreed spec', async () => {
    expect(byTitle[spec.title], 'add a story with this title').toBeTruthy();
    const buttons = await buttonsOn(byTitle[spec.title]);
    expect(buttons.filter((b) => !spec.controls.some((c) => c.match.test(b))), 'on screen, not agreed').toEqual([]);
    expect(spec.controls.filter((c) => !buttons.some((b) => c.match.test(b))).map((c) => String(c.match)), 'agreed, not on screen').toEqual([]);
  });
});

describe.each(Object.values(PROPOSED))('$title', (spec) => {
  it('has a mock-up with no button the spec does not explain', async () => {
    const buttons = await buttonsOn(byTitle[spec.title]);
    expect(buttons.filter((b) => !spec.controls.some((c) => c.match.test(b)))).toEqual([]);
  });
});
