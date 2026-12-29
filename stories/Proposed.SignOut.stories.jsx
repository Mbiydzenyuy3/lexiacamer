import React from 'react';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import { SignOut } from './Proposed.SignOut';
import SpecTable from './SpecTable';
import { PROPOSED } from './spec';

const docs = { page: () => <><Title /><SpecTable spec={PROPOSED.signout} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Proposed/3 Sign out', component: SignOut, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <SignOut {...args} lang={globals.lang} />;
export const Online = { render, args: {} };
export const Offline = { render, args: { offline: true } };
