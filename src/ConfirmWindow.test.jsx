import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import ConfirmWindow from './ConfirmWindow';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });

const dialog = () => document.querySelector('[role=alertdialog]');
const [no, yes] = [0, 1].map((i) => () => dialog().querySelectorAll('button')[i]);
const show = (props) => act(() => root.render(
  <ConfirmWindow lang="en" title="Sure?" confirm="Yes" onCancel={() => {}} onConfirm={() => {}} {...props}>Text</ConfirmWindow>));

describe('ConfirmWindow', () => {
  it('starts on Cancel, and Cancel, Escape and a tap outside all do nothing but close', () => {
    const onCancel = vi.fn(); const onConfirm = vi.fn();
    show({ onCancel, onConfirm });
    expect(document.activeElement).toBe(no());
    act(() => no().click());
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    act(() => document.querySelector('.overlay').click());
    act(() => dialog().click());                         // inside: not a cancel
    expect(onCancel).toHaveBeenCalledTimes(3);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('does it once however often yes is tapped, and cannot be cancelled halfway', async () => {
    const onCancel = vi.fn();
    let finish; const onConfirm = vi.fn(() => new Promise((ok) => { finish = ok; }));
    show({ onCancel, onConfirm });
    await act(async () => { yes().click(); yes().click(); });
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    act(() => document.querySelector('.overlay').click());
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    await act(async () => finish());
  });

  it('says when it did not work, and can be tried again', async () => {
    const onConfirm = vi.fn().mockRejectedValueOnce(new Error('offline')).mockRejectedValueOnce(new Error('x')).mockResolvedValue();
    show({ onConfirm, offlineText: 'You need internet.' });
    await act(async () => yes().click());
    expect(dialog().textContent).toContain('You need internet.');
    await act(async () => yes().click());
    expect(dialog().textContent).toContain('That did not work');
    await act(async () => yes().click());
    expect(dialog().querySelector('[role=alert]')).toBeNull();
  });

  it('gives up waiting when the server never answers', async () => {
    vi.useFakeTimers();
    let stillWaiting;
    show({ onConfirm: (w) => { stillWaiting = w; return new Promise(() => {}); } });
    await act(async () => yes().click());
    expect(stillWaiting()).toBe(true);
    await act(async () => { vi.advanceTimersByTime(20_000); });
    expect(dialog().textContent).toContain('That did not work');
    expect(no().disabled).toBe(false);
    expect(stillWaiting()).toBe(false);
  });
});
