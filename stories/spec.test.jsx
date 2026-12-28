import { describe, it, expect, vi, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { readdirSync, readFileSync } from 'node:fs';
import { SPEC, PROPOSED } from './spec';
import { SCENARIOS } from './scenarios';

vi.mock('../src/lib/supabase', () => import('../.storybook/fake-supabase.js'));
const files = import.meta.glob('./*.stories.jsx', { eager: true });
const byTitle = Object.fromEntries(Object.values(files).map((m) => [m.default.title, m]));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root;
afterEach(() => { if (root) act(() => root.unmount()); root = null; });

/** The buttons one story shows (the first unless named), in English. */
async function buttonsOn(mod, name = Object.keys(mod).find((k) => k !== 'default')) {
  const story = mod[name];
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
    for (const story of new Set([undefined, ...spec.controls.map((c) => c.story)])) {
      if (root) act(() => root.unmount());
      const buttons = await buttonsOn(byTitle[spec.title], story);
      expect(buttons.filter((b) => !spec.controls.some((c) => c.match.test(b))), 'on screen, not agreed').toEqual([]);
      const expected = spec.controls.filter((c) => c.story === story);
      expect(expected.filter((c) => !buttons.some((b) => c.match.test(b))).map((c) => String(c.match)), 'agreed, not on screen').toEqual([]);
    }
  });
});

describe.each(Object.values(PROPOSED))('$title', (spec) => {
  it('has a mock-up with no button the spec does not explain', async () => {
    const buttons = await buttonsOn(byTitle[spec.title]);
    expect(buttons.filter((b) => !spec.controls.some((c) => c.match.test(b)))).toEqual([]);
  });
});

describe('scenarios', () => {
  const tests = readdirSync('tests/e2e').map((f) => readFileSync(`tests/e2e/${f}`, 'utf8')).join('\n');
  it.each(Object.entries(SCENARIOS).flatMap(([k, list]) => list.map((s) => [k, s.title])))('%s: "%s" has a browser test', (key, title) => {
    expect(SPEC[key], 'belongs to a screen').toBeTruthy();
    expect(tests).toContain(`test('${title}'`);
  });
});
