import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, Star, Sun } from 'lucide-react';
import speechEngine from './speech';
import { lettersFor } from './todayPlan';

/**
 * Today's 5 minutes: three sounds this child finds hard, chosen for them.
 *
 * A wrong tap plays the sound again and says nothing else. The agreed
 * behaviour is in stories/spec.js and stories/scenarios.js.
 */
export default function Today({ t, name, sounds, onAttempt, onFinish, onHome, startAt = -1, rng = Math.random }) {
  // Fixed when the screen opens: the answers given here change what is
  // "hardest", and that must not swap the sounds half way through.
  const [plan] = useState(sounds);
  const [step, setStep] = useState(startAt);
  const [lit, setLit] = useState(null);
  const missed = useRef(new Set());
  const timer = useRef(null);
  const target = plan[step];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const letters = useMemo(() => (target ? lettersFor(target, rng) : []), [target]);

  useEffect(() => () => { clearTimeout(timer.current); speechEngine.stop(); }, []);

  const goTo = (next) => {
    setLit(null);
    setStep(next);
    if (plan[next]) speechEngine.speakLetter(plan[next]);
    else onFinish(plan.filter((l) => !missed.current.has(l)));
  };

  const pick = (letter) => {
    if (lit) return;                       // already right, moving on
    const right = letter === target;
    onAttempt(target, right);
    if (!right) {
      missed.current.add(target);
      speechEngine.speakLetter(target);
      return;
    }
    setLit(letter);
    timer.current = setTimeout(() => goTo(step + 1), 700);
  };

  if (step < 0) {
    return (
      <div className="screen">
        <div className="today">
          <Sun size={56} aria-hidden="true" />
          <h2>{t.todayTitle}</h2>
          <p className="text-muted">{t.todayPicked.replace('{name}', () => name)}</p>
          <button type="button" className="btn btn-primary" onClick={() => goTo(0)}>{t.todayStart}</button>
        </div>
      </div>
    );
  }

  if (!target) {
    return (
      <div className="screen">
        <div className="today">
          <Star size={56} aria-hidden="true" />
          <h2>{t.todayDoneTitle}</h2>
          <p className="text-muted">{t.todayDoneSub}</p>
          <button type="button" className="btn btn-primary" onClick={onHome}>{t.todayDone}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <div className="today">
        <p className="blend-progress">
          {t.todayProgress.replace('{i}', String(step + 1)).replace('{n}', String(plan.length))}
        </p>
        <h2>{t.todayQuestion}</h2>
        <button type="button" className="btn btn-outline" onClick={() => speechEngine.speakLetter(target)}>
          <Volume2 size={18} /> {t.todayHear}
        </button>
        <div className="blend-tiles">
          {letters.map((l) => (
            <button key={l} type="button" className={`blend-tile${lit === l ? ' is-lit' : ''}`} onClick={() => pick(l)}>{l}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
