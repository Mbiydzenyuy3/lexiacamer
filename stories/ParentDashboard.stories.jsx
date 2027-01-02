import React from 'react';
import { fn } from 'storybook/test';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import ParentDashboard from '../src/ParentDashboard';
import YourData from '../src/auth/YourData';
import SignOutCard from '../src/auth/SignOutCard';
const docs = { page: () => <><Title /><SpecTable spec={SPEC.parent} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Parent/4 Dashboard', component: ParentDashboard, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <ParentDashboard {...args} lang={globals.lang} t={i18n[globals.lang]} />;
const args = { stats: { words: 42, stars: 180 }, missedPhonemes: { TH: 6, A: 3, NG: 1 }, onResetProgress: fn(), onBack: fn() };
export const WithHardSounds = { render, args };
export const NothingYet = { render, args: { ...args, stats: { words: 0, stars: 0 }, missedPhonemes: {} } };

const signedIn = (isOffline = false) => (a, { globals: { lang } }) => (
  <ParentDashboard {...a} lang={lang} t={i18n[lang]} childName="Amina" savedOnline yourData={<>
    <YourData lang={lang} studentId="s1" childName="Amina" isOffline={isOffline} onChildDeleted={fn()} onAccountDeleted={fn()} />
    <SignOutCard lang={lang} email="parent@example.com" childName="Amina" isOffline={isOffline} onSignOut={fn()} />
  </>} />
);
const open = (name) => async ({ canvas, userEvent }) => { await userEvent.click(await canvas.findByRole('button', { name })); };
export const SignedIn = { render: signedIn(), args };
export const ConfirmReset = { render: signedIn(), args, play: open(/^(Reset progress|Réinitialiser)/) };
export const ConfirmStopSharing = { render: signedIn(), args, play: open(/^(Stop sharing|Arrêter)/) };
export const ConfirmDelete = { render: signedIn(), args, play: open(/^(Delete|Supprimer)/) };
export const ConfirmSignOut = { render: signedIn(), args, play: open(/^(Sign out|Se déconnecter)/) };
export const ConfirmSignOutOffline = { render: signedIn(true), args, play: open(/^(Sign out|Se déconnecter)/) };
