import React, { useState } from 'react';
import { Volume2, Star, Sun, ArrowRight } from 'lucide-react';
import speechEngine from '../src/speech';

/**
 * MOCK-UPS, not app code. They click and make sound so a screen can be judged
 * on a phone before it is built. Nothing is saved and nothing in src/ uses them.
 */
const center = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.25rem', padding: '1.5rem', textAlign: 'center' };
const Hear = ({ onClick }) => <button type="button" className="btn btn-outline" onClick={onClick}><Volume2 size={18} /> Hear it</button>;
const Tiles = ({ list, onPick, lit }) => (
  <div className="blend-tiles">
    {list.map((l) => <button type="button" key={l} className={`blend-tile${lit === l ? ' is-lit' : ''}`} onClick={() => onPick(l)}>{l}</button>)}
  </div>
);

export function Today({ hard = ['TH', 'A', 'NG'], start = 'intro' }) {
  const [step, setStep] = useState(start === 'done' ? hard.length : start === 'intro' ? -1 : 0);
  const [lit, setLit] = useState(null);
  const target = hard[step];
  const say = (l) => speechEngine.speakLetter(l, 'en');
  if (step === -1) return (
    <div className="screen"><div style={center}>
      <Sun size={56} style={{ color: 'var(--amber-500)' }} />
      <h2>Today&apos;s 5 minutes</h2>
      <p className="text-muted">Three sounds, picked for Amina</p>
      <button type="button" className="btn btn-primary" onClick={() => { setStep(0); say(hard[0]); }}>Start</button>
    </div></div>
  );
  if (step >= hard.length) return (
    <div className="screen"><div style={center}>
      <Star size={56} style={{ color: 'var(--amber-500)' }} />
      <h2>That&apos;s today done!</h2>
      <p className="text-muted">Come back tomorrow for three more.</p>
      <button type="button" className="btn btn-primary">Done</button>
    </div></div>
  );
  return (
    <div className="screen"><div style={center}>
      <p className="blend-progress">Sound {step + 1} of {hard.length}</p>
      <h2>Which letters make this sound?</h2>
      <Hear onClick={() => say(target)} />
      <Tiles list={[...new Set(['S', target, 'M'])]} lit={lit} onPick={(l) => {
        if (l !== target) { say(target); return; }
        setLit(l); setTimeout(() => { setLit(null); setStep(step + 1); if (hard[step + 1]) say(hard[step + 1]); }, 700);
      }} />
    </div></div>
  );
}

export function WordFlip({ rest = ['a', 't'], firsts = ['c', 'b', 'h', 'r'] }) {
  const [first, setFirst] = useState(firsts[0]);
  const sounds = [first, ...rest];
  return (
    <div className="screen"><div style={center}>
      <h2>Word Flip</h2>
      <p className="text-muted">Change one letter. Read the new word.</p>
      <div className="blend-tiles" aria-live="polite">
        {sounds.map((l, i) => <span key={i} className={`blend-tile${i === 0 ? ' is-lit' : ''}`} style={{ display: 'grid', placeItems: 'center' }}>{l.toUpperCase()}</span>)}
      </div>
      <div className="blend-tiles">
        {firsts.filter((f) => f !== first).map((f) => (
          <button type="button" key={f} className="blend-tile" aria-label={`Change to ${f.toUpperCase()}`} onClick={() => setFirst(f)}>{f.toUpperCase()}</button>
        ))}
      </div>
      <button type="button" className="btn btn-outline" onClick={() => speechEngine.speakSounds(sounds, 'standard', { lang: 'en' })}>
        <Volume2 size={18} /> Say it fast
      </button>
    </div></div>
  );
}

const QUESTIONS = [['m', ['m', 's', 't']], ['sh', ['s', 'sh', 'ch']], ['sun', ['sun', 'sit', 'run']], ['ship', ['chip', 'ship', 'shop']], ['frog', ['fog', 'frog', 'flag']], ['drum', ['drum', 'dust', 'rum']]];
export function WhereToStart({ at = 0 }) {
  const [i, setI] = useState(at);
  if (i >= QUESTIONS.length) return (
    <div className="screen"><div style={center}><h2>Ready!</h2><p className="text-muted">We found the right place for you to start.</p><ArrowRight size={40} /></div></div>
  );
  const [ask, answers] = QUESTIONS[i];
  return (
    <div className="screen"><div style={center}>
      <p className="blend-progress">{i + 1} of {QUESTIONS.length}</p>
      <h2>Tap what you hear</h2>
      <Hear onClick={() => (ask.length <= 2 ? speechEngine.speakLetter(ask, 'en') : speechEngine.speakWord(ask, 'en'))} />
      <div style={{ display: 'grid', gap: '0.75rem', width: '100%', maxWidth: 320 }}>
        {answers.map((a) => <button type="button" key={a} className="btn btn-outline" style={{ fontSize: '1.5rem' }} onClick={() => setI(i + 1)}>{a}</button>)}
      </div>
      <button type="button" className="btn btn-ghost" onClick={() => setI(QUESTIONS.length)}>Skip</button>
    </div></div>
  );
}
