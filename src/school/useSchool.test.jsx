import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

const rpc = vi.fn();
vi.mock('../lib/supabase', () => ({ supabase: { rpc: (...a) => rpc(...a) } }));
const { useSchoolContext } = await import('./useSchool');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let seen, root;
function Probe({ session }) { seen = useSchoolContext(session); return null; }
const show = async (session) => {
  root = createRoot(document.createElement('div'));
  await act(async () => { root.render(<Probe session={session} />); });
};
beforeEach(() => { localStorage.clear(); rpc.mockReset(); });
afterEach(() => act(() => root.unmount()));

const director = { user: { id: 'd1' } };
const online = () => rpc.mockImplementation(async (fn) => ({ data: fn === 'my_schools' ? [{ school_id: 's' }] : [] }));
const down = () => rpc.mockResolvedValue({ data: null, error: { message: 'timeout' } });

describe('useSchoolContext on a bad connection', () => {
  it('still knows a director is a director', async () => {
    online(); await show(director);
    act(() => root.unmount());
    down(); await show(director);
    expect(seen.isSchoolUser).toBe(true);
  });
  it('does not give one adult another adult\'s school on a shared computer', async () => {
    online(); await show(director);
    act(() => root.unmount());
    down(); await show({ user: { id: 'parent' } });
    expect(seen.isSchoolUser).toBe(false);
    expect(seen.loading).toBe(false);
  });
});
