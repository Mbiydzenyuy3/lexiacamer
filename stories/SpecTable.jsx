import React from 'react';

/** The agreed behaviour, printed under a screen on its Docs page. */
export default function SpecTable({ spec }) {
  const cell = { textAlign: 'left', padding: '8px 12px', borderBottom: '1px solid #ddd', verticalAlign: 'top' };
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
    </div>
  );
}
