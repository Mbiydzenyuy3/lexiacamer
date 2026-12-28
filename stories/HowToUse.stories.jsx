import React from 'react';
import { SPEC, PROPOSED } from './spec';

export default { title: 'How to use this/Map of the app' };

export const Map = {
  parameters: { viewport: { disable: true } },
  render: () => (
    <div style={{ fontFamily: 'system-ui', padding: 32, maxWidth: 900, margin: '0 auto' }}>
      <h1>Every screen, before it is built</h1>
      <ol>
        <li>A new screen starts under <b>Proposed</b>: a mock-up you can tap, what each button does, and scenarios for what happens in real life.</li>
        <li>You say yes, or what to change. No app code is written before that.</li>
        <li>It is built to match, and moves to its own section. A test fails if a button was added, removed or renamed without being agreed here, or if a scenario has no test.</li>
      </ol>
      {[['In the app', SPEC], ['Proposed, waiting for a yes', PROPOSED]].map(([heading, set]) => (
        <section key={heading}>
          <h2>{heading}</h2>
          {Object.values(set).map((s) => (
            <div key={s.title} style={{ border: '1px solid #ddd', borderRadius: 12, padding: '12px 16px', marginBottom: 12 }}>
              <strong>{s.title.replace('/', ' › ')}</strong><div>{s.purpose}</div>
              <div style={{ color: '#047857' }}>{[...new Set(s.controls.map((c) => c.to).filter(Boolean))].map((to) => `→ ${to}`).join('   ')}</div>
            </div>
          ))}
        </section>
      ))}
    </div>
  ),
};
