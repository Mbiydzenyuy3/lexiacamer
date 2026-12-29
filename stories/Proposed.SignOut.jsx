import React, { useState } from 'react';
import ParentDashboard from '../src/ParentDashboard';
import i18n from '../src/i18n';

/** MOCK-UP, not app code: the real dashboard with the proposed Sign out card. */
const COPY = {
  en: { as: 'Signed in as', out: 'Sign out', ask: 'Sign out on this phone?', keep: "Amina's games and stars stay here. To open this area again you will need a new email code.",
    offline: 'You are offline. You can still sign out, but signing in again needs internet.', yes: 'Yes, sign out',
    done: 'You are signed out.', home: 'Home screen', area: 'Parent area', sign: 'Sign in', email: 'Your email', send: 'Send my code', again: 'Start the mock-up again' },
  fr: { as: 'Connecté avec', out: 'Se déconnecter', ask: 'Se déconnecter sur ce téléphone ?', keep: "Les jeux et les étoiles d'Amina restent ici. Pour rouvrir cet espace, il faudra un nouveau code par e-mail.",
    offline: 'Vous êtes hors ligne. Vous pouvez vous déconnecter, mais il faudra internet pour vous reconnecter.', yes: 'Oui, me déconnecter',
    done: 'Vous êtes déconnecté.', home: "Écran d'accueil", area: 'Espace parent', sign: 'Se connecter', email: 'Votre e-mail', send: 'Envoyer mon code', again: 'Recommencer la maquette' },
};
const center = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', padding: '1.5rem', textAlign: 'center' };

export function SignOut({ lang = 'en', offline = false }) {
  const [at, setAt] = useState('dashboard');
  const [asking, setAsking] = useState(false);
  const c = COPY[lang];
  const t = i18n[lang];

  if (at === 'home') return (
    <div className="screen"><div style={center}>
      <p role="status">{c.done}</p><h2>{c.home}</h2>
      <button type="button" className="btn btn-outline" onClick={() => setAt('signin')}>{c.area}</button>
    </div></div>
  );
  if (at === 'signin') return (
    <div className="screen"><div style={center}>
      <h2>{c.sign}</h2>
      <input type="email" aria-label={c.email} placeholder={c.email} style={{ padding: '0.75rem', width: '100%', maxWidth: 280 }} />
      <button type="button" className="btn btn-primary">{c.send}</button>
      <button type="button" className="btn btn-ghost" onClick={() => { setAt('dashboard'); setAsking(false); }}>{c.again}</button>
    </div></div>
  );

  const card = (
    <>
      <div className="card" style={{ margin: '0 1.25rem 1.5rem', textAlign: 'center' }}>
        <p className="text-sm text-muted">{c.as} parent@example.com</p>
        <button type="button" className="btn btn-outline w-full" onClick={() => setAsking(true)}>{c.out}</button>
      </div>
      {asking && (
        <div onClick={(e) => { if (e.target === e.currentTarget) setAsking(false); }} onKeyDown={(e) => { if (e.key === 'Escape') setAsking(false); }}
          style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.5)', display: 'grid', placeItems: 'center', padding: '1.25rem' }}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="signout-ask" className="card" style={{ width: '100%', maxWidth: 320, textAlign: 'center' }}>
            <p id="signout-ask"><strong>{c.ask}</strong></p>
            <p className="text-sm">{c.keep}</p>
            {offline && <p className="text-sm" role="status">{c.offline}</p>}
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
              <button type="button" autoFocus className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setAsking(false)}>{t.parentCancel}</button>
              <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => setAt('home')}>{c.yes}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
  return <ParentDashboard t={t} stats={{ words: 42, stars: 180 }} missedPhonemes={{ TH: 6, A: 3 }} onBack={() => setAt('home')} onResetProgress={() => {}} yourData={card} />;
}
