import React, { useState } from 'react';
import { Star, School, Trash2, RotateCcw } from 'lucide-react';
import { copyFor } from '../src/consentCopy';
import i18n from '../src/i18n';
import ConfirmWindow from './Proposed.ConfirmWindow';

/** MOCK-UPS, not app code: the four other actions that must ask first. */
const N = 'Amina';
const COPY = {
  en: {
    resetAsk: `Reset everything ${N} has done?`, resetWhat: `${N}'s name, stars, words and stickers are removed from this phone, and from our server. It cannot be undone.`, resetYes: 'Yes, reset',
    resetDone: 'Everything is reset. The app starts again from "What is your name?"',
    stopAsk: `Stop sharing with ${N}'s school?`, stopWhat: `The school stops seeing ${N}'s progress at once, including in past classes. You cannot turn sharing back on in the app.`, stopYes: 'Yes, stop',
    delAsk: `Delete ${N}'s data?`, delYes: 'Yes, delete', delDone: `Deleted. ${N}'s stars are still on this phone.`, accDone: 'Deleted, with your account. You are signed out.',
    unlockAsk: (n) => `Use ${n} stars for this sticker?`, unlockWhat: (a, b) => `You have ${a} stars. You will have ${b} left.`, unlockYes: 'Yes, unlock', unlockDone: 'Unlocked! It is yours to keep.',
    parent: 'Parent area', stickers: 'Sticker Book', offline: 'No internet: nothing was changed.', no: 'Not now',
  },
  fr: {
    resetAsk: `Effacer tout ce qu'${N} a fait ?`, resetWhat: `Le nom, les étoiles, les mots et les autocollants d'${N} sont supprimés de ce téléphone et de notre serveur. C'est définitif.`, resetYes: 'Oui, effacer',
    resetDone: "Tout est effacé. L'application recommence à la question du prénom.",
    stopAsk: `Arrêter le partage avec l'école d'${N} ?`, stopWhat: `L'école ne voit plus les progrès d'${N}, tout de suite, y compris dans ses anciennes classes. Vous ne pourrez pas réactiver le partage dans l'application.`, stopYes: 'Oui, arrêter',
    delAsk: `Supprimer les données d'${N} ?`, delYes: 'Oui, supprimer', delDone: `Supprimé. Les étoiles d'${N} restent sur ce téléphone.`, accDone: 'Supprimé, avec votre compte. Vous êtes déconnecté.',
    unlockAsk: (n) => `Utiliser ${n} étoiles pour cet autocollant ?`, unlockWhat: (a, b) => `Tu as ${a} étoiles. Il t'en restera ${b}.`, unlockYes: 'Oui, débloquer', unlockDone: 'Débloqué ! Il est à toi.',
    parent: 'Espace parent', stickers: "Album d'Autocollants", offline: "Pas d'internet : rien n'a changé.", no: 'Pas maintenant',
  },
};
const STARS = 30, COST = 25;

export function ConfirmParent({ lang = 'en', offline = false }) {
  const [asking, setAsking] = useState(null);
  const [account, setAccount] = useState(false);
  const [said, setSaid] = useState('');
  const c = COPY[lang], d = copyFor(lang), t = i18n[lang];
  const ask = (what) => { setSaid(''); setAccount(false); setAsking(what); };
  const finish = (message) => { setAsking(null); setSaid(offline ? c.offline : message); };
  const close = () => setAsking(null);
  return (
    <div className="screen"><div className="screen-body">
      <h2>{c.parent}</h2>
      <div className="card" style={{ marginTop: '1rem' }}>
        <button type="button" className="btn btn-ghost your-data-btn your-data-danger" onClick={() => ask('reset')}><RotateCcw size={18} /> {t.parentReset}</button>
        <button type="button" className="btn btn-ghost your-data-btn" onClick={() => ask('stop')}><School size={18} /> {d.stopSchool(N)}</button>
        <button type="button" className="btn btn-ghost your-data-btn your-data-danger" onClick={() => ask('del')}><Trash2 size={18} /> {d.delete(N)}</button>
      </div>
      {said && <p role="status" style={{ marginTop: '1rem' }}>{said}</p>}
      {asking === 'reset' && <ConfirmWindow danger title={c.resetAsk} cancel={d.cancel} confirm={c.resetYes} onCancel={close} onConfirm={() => finish(c.resetDone)}>{c.resetWhat}</ConfirmWindow>}
      {asking === 'stop' && <ConfirmWindow danger title={c.stopAsk} cancel={d.cancel} confirm={c.stopYes} onCancel={close} onConfirm={() => finish(d.stopSchoolDone)}>{c.stopWhat}</ConfirmWindow>}
      {asking === 'del' && (
        <ConfirmWindow danger title={c.delAsk} cancel={d.cancel} confirm={c.delYes} onCancel={close} onConfirm={() => finish(account ? c.accDone : c.delDone)}>
          <p>{d.deleteConfirm(N)}</p>
          <label className="consent-check" style={{ textAlign: 'left' }}>
            <input type="checkbox" checked={account} onChange={(e) => setAccount(e.target.checked)} /><span>{d.deleteAccountToo}</span>
          </label>
        </ConfirmWindow>
      )}
    </div></div>
  );
}

export function ConfirmSticker({ lang = 'en' }) {
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState(false);
  const c = COPY[lang], t = i18n[lang];
  return (
    <div className="screen"><div className="screen-body" style={{ textAlign: 'center' }}>
      <h2>{c.stickers}</h2>
      <p aria-live="polite"><Star size={16} /> {done ? STARS - COST : STARS}</p>
      <div className="card" style={{ margin: '1rem auto', maxWidth: 220 }}>
        <div aria-hidden="true" style={{ fontSize: '2.5rem' }}>{done ? '🦜' : '?'}</div>
        {done ? <p role="status">{c.unlockDone}</p>
          : <button type="button" className="btn btn-secondary" onClick={() => setAsking(true)}><Star size={14} /> {t.stickerUnlock} · {COST}</button>}
      </div>
      {asking && <ConfirmWindow title={c.unlockAsk(COST)} cancel={c.no} confirm={c.unlockYes} onCancel={() => setAsking(false)} onConfirm={() => { setAsking(false); setDone(true); }}>{c.unlockWhat(STARS, STARS - COST)}</ConfirmWindow>}
    </div></div>
  );
}
