import React, { useState } from 'react';
import ConfirmWindow from '../ConfirmWindow';
import { confirmCopy } from '../confirmCopy';

/** Who is signed in on this phone, and the way out. Rendered only with a session. */
export default function SignOutCard({ lang, email, childName, isOffline, isSchool = false, onSignOut }) {
  const c = confirmCopy(lang);
  const [asking, setAsking] = useState(false);
  return (
    <div className="card sign-out-card">
      <p className="text-sm text-muted">{c.signedInAs} {email}</p>
      <button type="button" className="btn btn-outline w-full" onClick={() => setAsking(true)}>{c.signOut}</button>
      {asking && (
        <ConfirmWindow lang={lang} title={c.signOutAsk} confirm={c.signOutYes} onCancel={() => setAsking(false)} onConfirm={onSignOut}>
          <p>{isSchool ? c.signOutSchool : c.signOutWhat(childName || c.someone)}</p>
          {isOffline && <p>{c.signOutOffline}</p>}
        </ConfirmWindow>
      )}
    </div>
  );
}
