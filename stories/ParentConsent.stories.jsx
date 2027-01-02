import React from 'react';
import { fn } from 'storybook/test';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import ParentConsent from '../src/auth/ParentConsent';
import SignOutCard from '../src/auth/SignOutCard';
const docs = { page: () => <><Title /><SpecTable spec={SPEC.consent} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Parent/2 Consent', component: ParentConsent, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <ParentConsent {...args} lang={globals.lang} t={i18n[globals.lang]}
  signOut={<SignOutCard lang={globals.lang} email="adult@example.com" childName="Amina" onSignOut={fn()} />} />;
const args = { childName: 'Amina', onAgree: fn(), onBack: fn() };
export const AskParent = { render, args };
export const AskChild = { render, args, play: async ({ canvas, userEvent }) => {
  await userEvent.click(canvas.getByRole('checkbox'));
  await userEvent.click(canvas.getAllByRole('button').at(-1));
} };
export const ChildSaidNo = { render, args: { ...args, childDeclined: true } };
