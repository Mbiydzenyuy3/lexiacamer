import React from 'react';
import { SCENARIOS, PROPOSED_SCENARIOS } from './scenarios';
import { SPEC, PROPOSED } from './spec';

/** The agreed behaviour, printed under a screen on its Docs page. */
export default function SpecTable({ spec }) {
  const cell = { textAlign: 'left', padding: '8px 12px', borderBottom: '1px solid #ddd', verticalAlign: 'top' };
  const keyIn = (all) => Object.keys(all).find((k) => all[k] === spec);
  const scenarios = SCENARIOS[keyIn(SPEC)] || PROPOSED_SCENARIOS[keyIn(PROPOSED)] || [];
  const label = (re) => re.source.replace(/[\^$()]/g, '').replace(/\|/g, ' / ');
  return (
    <div style={{ fontFamily: 'system-ui', maxWidth: 820 }}>
      <p>{spec.purpose}</p>
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead><tr>{['Control', 'What happens', 'Leads to'].map((h) => <th key={h} style={cell}>{h}</th>)}</tr></thead>
        <tbody>{spec.controls.map((c) => (
          <tr key={c.match.source}>
            <td style={cell}><strong>{c.label || label(c.match)}</strong>{c.many ? ' (each one)' : ''}</td>
            <td style={cell}>{c.does}</td><td style={cell}>{c.to || 'Stays here'}</td>
          </tr>))}
        </tbody>
      </table>
      {scenarios.length > 0 && <h3>What happens in real life</h3>}
      {scenarios.map((s) => (
        <div key={s.title} style={{ borderLeft: '4px solid #059669', padding: '4px 14px', margin: '14px 0' }}>
          <strong>{s.title}</strong>
          <div><b>Given</b> {s.given}</div><div><b>When</b> {s.when}</div><div><b>Then</b> {s.then}</div>
        </div>
      ))}
    </div>
  );
}
